import ModbusRTU from 'modbus-serial';
import type { DriverReadResult, StudioTag } from '../../shared/types';
import { BaseDriver } from './driver';

export class ModbusDriver extends BaseDriver {
  private client = new ModbusRTU();

  async connect(): Promise<void> {
    try {
      if (this.connection.type === 'modbus-tcp') {
        await this.client.connectTCP(String(this.connection.settings.host ?? '127.0.0.1'), {
          port: Number(this.connection.settings.port ?? 502)
        });
      } else {
        await this.client.connectRTUBuffered(String(this.connection.settings.path ?? 'COM1'), {
          baudRate: Number(this.connection.settings.baudRate ?? 9600),
          dataBits: Number(this.connection.settings.dataBits ?? 8),
          stopBits: Number(this.connection.settings.stopBits ?? 1),
          parity: String(this.connection.settings.parity ?? 'none') as 'none' | 'even' | 'odd'
        });
      }
      this.client.setID(Number(this.connection.settings.unitId ?? 1));
      this.client.setTimeout(Number(this.connection.settings.timeoutMs ?? 1500));
      this.driverStatus = 'running';
      this.lastError = undefined;
      this.log('running', `${this.connection.type} connected.`);
    } catch (error) {
      this.driverStatus = 'error';
      this.lastError = error instanceof Error ? error.message : String(error);
      this.log('error', this.lastError);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    try {
      this.client.close(() => undefined);
    } finally {
      this.driverStatus = 'stopped';
      this.log('stopped', `${this.connection.type} disconnected.`);
    }
  }

  async read(tag: StudioTag): Promise<DriverReadResult> {
    const startedAt = Date.now();
    try {
      await this.ensureConnected();
      const address = parseModbusAddress(tag.address);
      const response = address.area === 'coil'
        ? await this.client.readCoils(address.offset, 1)
        : await this.client.readHoldingRegisters(address.offset, 1);
      const raw = address.area === 'coil' ? Number(response.data[0]) : Number(response.data[0]);
      this.markReadSuccess(tag.name, startedAt);
      return { tagName: tag.name, value: tag.type === 'boolean' ? Number(Boolean(raw)) : raw, quality: 'good', timestamp: this.lastScanAt! };
    } catch (error) {
      const diagnostic = this.markReadFailure(tag.name, startedAt, error);
      this.log('error', `Read ${tag.name} failed: ${diagnostic}`);
      this.client.close(() => undefined);
      return { tagName: tag.name, value: tag.value, quality: 'bad', timestamp: Date.now(), diagnostic };
    }
  }

  async write(tag: StudioTag, value: number | string): Promise<DriverReadResult> {
    const startedAt = Date.now();
    try {
      await this.ensureConnected();
      const address = parseModbusAddress(tag.address);
      if (address.area === 'coil') await this.client.writeCoil(address.offset, Boolean(value));
      else await this.client.writeRegister(address.offset, Number(value));
      this.markReadSuccess(tag.name, startedAt);
      return { tagName: tag.name, value, quality: 'good', timestamp: this.lastScanAt! };
    } catch (error) {
      const diagnostic = this.markReadFailure(tag.name, startedAt, error);
      this.log('error', `Write ${tag.name} failed: ${diagnostic}`);
      this.client.close(() => undefined);
      return { tagName: tag.name, value: tag.value, quality: 'bad', timestamp: Date.now(), diagnostic };
    }
  }

  private async ensureConnected(): Promise<void> {
    if (this.driverStatus === 'running') return;
    this.reconnectCount += 1;
    const delayMs = Math.min(5000, 250 * this.reconnectCount);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    await this.connect();
  }
}

export function parseModbusAddress(address: string): { area: 'coil' | 'holding'; offset: number } {
  const normalized = address.trim().toUpperCase();
  const match = normalized.match(/^(COIL|HR|4X|%M|%MW)?\s*([0-9]+)$/);
  if (!match) throw new Error(`Unsupported Modbus address: ${address}`);
  const prefix = match[1] ?? 'HR';
  const number = Number(match[2]);
  const offset = prefix === '4X' && number >= 40001 ? number - 40001 : number;
  return prefix === 'COIL' || prefix === '%M' ? { area: 'coil', offset } : { area: 'holding', offset };
}
