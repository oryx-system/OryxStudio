import net from 'node:net';
import type { DriverReadResult, StudioTag, TagDataFormat, TagType, WordOrder } from '../../shared/types';
import { defaultDataFormat, nextXgtWordVariable, toXgtDirectVariable } from '../../shared/address';
import { BaseDriver } from './driver';

type XgtDataType = 'bit' | 'word' | 'double-word' | 'real';

export class XgtTcpDriver extends BaseDriver {
  private socket?: net.Socket;
  private invokeId = 1;
  private queue = Promise.resolve<unknown>(undefined);

  async connect(): Promise<void> {
    if (this.socket && !this.socket.destroyed) return;
    const host = String(this.connection.settings.host ?? '127.0.0.1');
    const port = Number(this.connection.settings.port ?? 2004);
    const timeoutMs = Number(this.connection.settings.timeoutMs ?? 1500);
    this.socket = await new Promise<net.Socket>((resolve, reject) => {
      const socket = net.createConnection({ host, port, timeout: timeoutMs });
      socket.setNoDelay(true);
      socket.once('connect', () => resolve(socket));
      socket.once('timeout', () => {
        socket.destroy();
        reject(new Error(`XGT TCP connection timed out: ${host}:${port}`));
      });
      socket.once('error', reject);
    });
    this.socket.on('error', (error) => {
      this.driverStatus = 'error';
      this.lastError = error.message;
      this.log('error', error.message);
    });
    this.driverStatus = 'running';
    this.lastError = undefined;
    this.log('running', `XGT TCP connected to ${host}:${port}.`);
  }

  async disconnect(): Promise<void> {
    this.socket?.destroy();
    this.socket = undefined;
    this.driverStatus = 'stopped';
    this.log('stopped', 'XGT TCP disconnected.');
  }

  async read(tag: StudioTag): Promise<DriverReadResult> {
    const startedAt = Date.now();
    try {
      const dataFormat = tag.dataFormat ?? defaultDataFormat(tag.type);
      const variable = toXgtDirectVariable(tag.address, tag.type, dataFormat);
      const value = variable.dataType === 'real' || variable.dataType === 'double-word'
        ? await this.readDoubleWord(variable.direct, tag.type, dataFormat, tag.wordOrder)
        : decodeValue(await this.readSingle(variable.direct, variable.dataType), variable.dataType, tag.type, dataFormat);
      this.markReadSuccess(tag.name, startedAt);
      return { tagName: tag.name, value, quality: 'good', timestamp: this.lastScanAt! };
    } catch (error) {
      const diagnostic = this.markReadFailure(tag.name, startedAt, error);
      this.socket?.destroy();
      this.socket = undefined;
      this.log('error', `Read ${tag.name} failed: ${diagnostic}`);
      return { tagName: tag.name, value: tag.value, quality: 'bad', timestamp: Date.now(), diagnostic };
    }
  }

  async write(tag: StudioTag, value: number | string): Promise<DriverReadResult> {
    const startedAt = Date.now();
    try {
      const dataFormat = tag.dataFormat ?? defaultDataFormat(tag.type);
      const variable = toXgtDirectVariable(tag.address, tag.type, dataFormat);
      if (variable.dataType === 'real' || variable.dataType === 'double-word') {
        await this.writeDoubleWord(variable.direct, value, dataFormat, tag.wordOrder);
      } else {
        await this.writeSingle(variable.direct, variable.dataType, value);
      }
      this.markReadSuccess(tag.name, startedAt);
      return { tagName: tag.name, value, quality: 'good', timestamp: this.lastScanAt! };
    } catch (error) {
      const diagnostic = this.markReadFailure(tag.name, startedAt, error);
      this.socket?.destroy();
      this.socket = undefined;
      this.log('error', `Write ${tag.name} failed: ${diagnostic}`);
      return { tagName: tag.name, value: tag.value, quality: 'bad', timestamp: Date.now(), diagnostic };
    }
  }

  private async transaction(frame: Buffer): Promise<Buffer> {
    const next = this.queue.then(() => this.runTransaction(frame), () => this.runTransaction(frame));
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async readSingle(address: string, dataType: XgtDataType): Promise<Buffer> {
    const app = buildReadInstruction(address, dataType === 'bit' ? 'bit' : 'word');
    const response = await this.transaction(buildFrame(app, this.nextInvokeId(), this.connection.settings));
    return parseXgtResponse(response, 0x0055).data;
  }

  private async writeSingle(address: string, dataType: XgtDataType, value: number | string): Promise<void> {
    const app = buildWriteInstruction(address, dataType === 'bit' ? 'bit' : 'word', value);
    const response = await this.transaction(buildFrame(app, this.nextInvokeId(), this.connection.settings));
    parseXgtResponse(response, 0x0059);
  }

  private async readDoubleWord(address: string, tagType: TagType, dataFormat: TagDataFormat, wordOrder: WordOrder = 'low-high'): Promise<number | string> {
    const first = await this.readSingle(address, 'word');
    const second = await this.readSingle(nextXgtWordVariable(address), 'word');
    const bytes = wordOrder === 'high-low' ? Buffer.concat([second, first]) : Buffer.concat([first, second]);
    return decodeValue(bytes, dataFormat === 'real32' ? 'real' : 'double-word', tagType, dataFormat);
  }

  private async writeDoubleWord(address: string, value: number | string, dataFormat: TagDataFormat, wordOrder: WordOrder = 'low-high'): Promise<void> {
    const bytes = encodeDoubleWord(dataFormat, value);
    const first = wordOrder === 'high-low' ? bytes.subarray(2, 4) : bytes.subarray(0, 2);
    const second = wordOrder === 'high-low' ? bytes.subarray(0, 2) : bytes.subarray(2, 4);
    await this.writeSingle(address, 'word', first.readUInt16LE(0));
    await this.writeSingle(nextXgtWordVariable(address), 'word', second.readUInt16LE(0));
  }

  private async runTransaction(frame: Buffer): Promise<Buffer> {
    if (!this.socket || this.socket.destroyed) {
      if (this.driverStatus === 'error') {
        this.reconnectCount += 1;
        await new Promise((resolve) => setTimeout(resolve, Math.min(5000, this.reconnectCount * 250)));
      }
      await this.connect();
    }
    const socket = this.socket!;
    const timeoutMs = Number(this.connection.settings.timeoutMs ?? 1500);
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      const cleanup = () => {
        clearTimeout(timer);
        socket.off('data', onData);
        socket.off('error', onError);
      };
      const onError = (error: Error) => {
        cleanup();
        reject(error);
      };
      const onData = (chunk: Buffer) => {
        chunks.push(chunk);
        const all = Buffer.concat(chunks);
        if (all.length < 20) return;
        const expectedLength = 20 + all.readUInt16LE(16);
        if (all.length >= expectedLength) {
          cleanup();
          resolve(all.subarray(0, expectedLength));
        }
      };
      const timer = setTimeout(() => {
        cleanup();
        socket.destroy();
        reject(new Error('XGT TCP response timeout.'));
      }, timeoutMs);
      socket.on('data', onData);
      socket.once('error', onError);
      socket.write(frame);
    });
  }

  private nextInvokeId(): number {
    const id = this.invokeId;
    this.invokeId = this.invokeId >= 0xffff ? 1 : this.invokeId + 1;
    return id;
  }
}

function buildReadInstruction(address: string, dataType: XgtDataType): Buffer {
  const addressBytes = Buffer.from(address, 'ascii');
  const app = Buffer.alloc(10 + addressBytes.length);
  let offset = 0;
  app.writeUInt16LE(0x0054, offset); offset += 2;
  app.writeUInt16LE(dataTypeCode(dataType), offset); offset += 2;
  app.writeUInt16LE(0, offset); offset += 2;
  app.writeUInt16LE(1, offset); offset += 2;
  app.writeUInt16LE(addressBytes.length, offset); offset += 2;
  addressBytes.copy(app, offset);
  return app;
}

function buildWriteInstruction(address: string, dataType: XgtDataType, value: number | string): Buffer {
  const addressBytes = Buffer.from(address, 'ascii');
  const data = encodeValue(dataType, value);
  const app = Buffer.alloc(12 + addressBytes.length + data.length);
  let offset = 0;
  app.writeUInt16LE(0x0058, offset); offset += 2;
  app.writeUInt16LE(dataTypeCode(dataType), offset); offset += 2;
  app.writeUInt16LE(0, offset); offset += 2;
  app.writeUInt16LE(1, offset); offset += 2;
  app.writeUInt16LE(addressBytes.length, offset); offset += 2;
  addressBytes.copy(app, offset); offset += addressBytes.length;
  app.writeUInt16LE(data.length, offset); offset += 2;
  data.copy(app, offset);
  return app;
}

function buildFrame(app: Buffer, invokeId: number, settings: Record<string, string | number | boolean>): Buffer {
  const header = Buffer.alloc(20);
  Buffer.from('LSIS-XGT\0\0', 'binary').copy(header, 0);
  header.writeUInt16LE(0, 10);
  header.writeUInt16LE(Number(settings.invokeId ?? invokeId) & 0xffff, 12);
  header[14] = 0x33;
  header[15] = Number(settings.cpuInfo ?? 0xa0);
  header.writeUInt16LE(app.length, 16);
  header[18] = Number(settings.position ?? 0);
  header[19] = settings.bccMode === 'checksum' ? checksum(header.subarray(0, 19)) : 0;
  return Buffer.concat([header, app]);
}

function parseXgtResponse(response: Buffer, expectedCommand: number): { data: Buffer } {
  if (response.length < 30) throw new Error('XGT response was too short.');
  const app = response.subarray(20);
  const command = app.readUInt16LE(0);
  if (command !== expectedCommand) throw new Error(`Unexpected XGT response command: 0x${command.toString(16)}`);
  const error = app.readUInt16LE(6);
  if (error !== 0) throw new Error(`XGT server returned error 0x${error.toString(16).padStart(4, '0')}`);
  if (expectedCommand === 0x0059) return { data: Buffer.alloc(0) };
  if (app.length < 12) throw new Error('XGT read response has no data count.');
  const byteCount = app.readUInt16LE(10);
  return { data: app.subarray(12, 12 + byteCount) };
}

function dataTypeCode(type: XgtDataType): number {
  return type === 'bit' ? 0x0000 : 0x0002;
}

function encodeValue(type: XgtDataType, value: number | string): Buffer {
  if (type === 'bit') return Buffer.from([Number(Boolean(Number(value)))]);
  const data = Buffer.alloc(2);
  data.writeUInt16LE(Number(value) & 0xffff, 0);
  return data;
}

function encodeDoubleWord(dataFormat: TagDataFormat, value: number | string): Buffer {
  const data = Buffer.alloc(4);
  const numeric = Number(value);
  if (dataFormat === 'real32') data.writeFloatLE(Number.isFinite(numeric) ? numeric : 0, 0);
  else if (dataFormat === 'int32') data.writeInt32LE(Number.isFinite(numeric) ? numeric : 0, 0);
  else data.writeUInt32LE(Number.isFinite(numeric) ? numeric >>> 0 : 0, 0);
  return data;
}

function decodeValue(data: Buffer, type: XgtDataType, tagType: TagType, dataFormat: TagDataFormat): number | string {
  if (tagType === 'string') return data.toString('ascii').replace(/\0+$/, '');
  if (type === 'bit') return Number(Boolean(data[0]));
  if (type === 'real') return data.length >= 4 ? Number(data.readFloatLE(0).toPrecision(8)) : 0;
  if (type === 'double-word') {
    if (data.length < 4) return 0;
    return dataFormat === 'int32' ? data.readInt32LE(0) : data.readUInt32LE(0);
  }
  if (data.length < 2) return 0;
  return dataFormat === 'int16' ? data.readInt16LE(0) : data.readUInt16LE(0);
}

function checksum(bytes: Buffer): number {
  return bytes.reduce((sum, byte) => (sum + byte) & 0xff, 0);
}
