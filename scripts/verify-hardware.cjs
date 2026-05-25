const fs = require('node:fs/promises');
const net = require('node:net');
const path = require('node:path');
const ModbusRTU = require('modbus-serial');

const configPath = path.join(process.cwd(), 'config', 'ls-xgk.test.json');
const artifactDir = path.join(process.cwd(), 'artifacts', 'hardware');

async function main() {
  await fs.mkdir(artifactDir, { recursive: true });
  const exists = await fileExists(configPath);
  if (!exists) {
    const summary = {
      generatedAt: new Date().toISOString(),
      status: 'skipped',
      profilePath: configPath,
      message: 'config/ls-xgk.test.json was not found. Hardware smoke tests were skipped.'
    };
    await writeSummary(summary);
    console.log(summary.message);
    return;
  }

  const profile = JSON.parse(await fs.readFile(configPath, 'utf8'));
  if (profile.hardwareAvailable === false || profile.skip === true) {
    const summary = {
      generatedAt: new Date().toISOString(),
      status: 'skipped',
      profilePath: configPath,
      message: profile.skipReason ?? 'Hardware profile is present, but the PLC/network is marked unavailable.'
    };
    await writeSummary(summary);
    console.log(summary.message);
    return;
  }

  const allEntries = Object.entries(profile.connections ?? {}).filter(([, value]) => value && value.enabled);
  const skippedResults = allEntries
    .filter(([, value]) => value.skip === true || value.expectedOnline === false)
    .map(([connectionId, value]) => ({
      connectionId,
      protocol: value.protocol ?? (value.settings?.path ? 'modbus-rtu' : 'modbus-tcp'),
      status: 'skipped',
      skippedReason: value.skipReason ?? 'Connection is enabled but marked expectedOnline=false.'
    }));
  const entries = allEntries.filter(([, value]) => value.skip !== true && value.expectedOnline !== false);
  if (entries.length === 0) {
    const summary = {
      generatedAt: new Date().toISOString(),
      status: 'skipped',
      profilePath: configPath,
      message: allEntries.length === 0
        ? 'No enabled hardware connections were found in config/ls-xgk.test.json.'
        : 'All enabled hardware connections were marked skipped or expectedOnline=false.',
      results: skippedResults
    };
    await writeSummary(summary);
    console.log(summary.message);
    return;
  }

  const results = [...skippedResults];
  for (const [connectionId, config] of entries) {
    results.push(await testConnection(connectionId, config));
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    status: results.some((item) => item.status === 'failed') ? 'failed' : results.some((item) => item.status === 'passed') ? 'passed' : 'skipped',
    profilePath: configPath,
    results
  };
  await writeSummary(summary);
  if (summary.status === 'failed') {
    console.error('Hardware verification failed. See artifacts/hardware/hardware-summary.json.');
    process.exit(1);
  }
  console.log('Hardware verification passed.');
}

async function testConnection(connectionId, config) {
  if (config.protocol === 'xgt-tcp' || Number(config.settings?.port) === 2004) {
    return testXgtConnection(connectionId, config);
  }
  return testModbusConnection(connectionId, config);
}

async function testXgtConnection(connectionId, config) {
  const startedAt = Date.now();
  const settings = config.settings ?? {};
  try {
    const host = String(settings.host ?? '127.0.0.1');
    const port = Number(settings.port ?? 2004);
    const timeoutMs = Number(settings.timeoutMs ?? 1500);
    const dataFormat = config.readDataFormat ?? 'uint16';
    const wordOrder = config.wordOrder ?? 'low-high';
    const read = await readXgtValue(host, port, timeoutMs, config.readAddress ?? 'D00000', dataFormat, wordOrder);
    let writeResult = { status: 'skipped', skippedReason: 'XGT write smoke test is read-only unless safeWriteAddress and allowWrite=true are configured.' };
    const safeWriteAddress = config.safeWriteAddress ?? (config.allowWrite === true ? config.writeAddress : undefined);
    if (safeWriteAddress !== undefined && config.allowWrite === true) {
      const writeValue = config.safeWriteValue ?? config.writeValue ?? read.value;
      await writeXgtValue(host, port, timeoutMs, safeWriteAddress, writeValue, config.safeWriteDataFormat ?? dataFormat, wordOrder);
      writeResult = { status: 'passed', address: safeWriteAddress, value: writeValue };
    }
    return {
      connectionId,
      protocol: 'xgt-tcp',
      status: 'passed',
      read,
      write: writeResult,
      durationMs: Date.now() - startedAt
    };
  } catch (error) {
    return {
      connectionId,
      protocol: 'xgt-tcp',
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      durationMs: Date.now() - startedAt
    };
  }
}

async function testModbusConnection(connectionId, config) {
  const startedAt = Date.now();
  const settings = config.settings ?? {};
  const client = new ModbusRTU();
  try {
    if (connectionId.includes('rtu') || settings.path) {
      await client.connectRTUBuffered(String(settings.path ?? 'COM1'), {
        baudRate: Number(settings.baudRate ?? 9600),
        dataBits: Number(settings.dataBits ?? 8),
        stopBits: Number(settings.stopBits ?? 1),
        parity: String(settings.parity ?? 'none')
      });
    } else {
      await client.connectTCP(String(settings.host ?? '127.0.0.1'), {
        port: Number(settings.port ?? 502)
      });
    }
    client.setID(Number(settings.unitId ?? 1));
    client.setTimeout(Number(settings.timeoutMs ?? 1500));

    const readAddress = parseModbusAddress(config.readAddress ?? 'HR 0');
    const read = readAddress.area === 'coil'
      ? await client.readCoils(readAddress.offset, 1)
      : await client.readHoldingRegisters(readAddress.offset, 1);
    const readValue = Array.isArray(read.data) ? read.data[0] : undefined;

    let writeResult = { status: 'skipped', skippedReason: 'Modbus write smoke test is read-only unless safeWriteAddress and allowWrite=true are configured.' };
    const safeWriteAddress = config.safeWriteAddress ?? (config.allowWrite === true ? config.writeAddress : undefined);
    if (safeWriteAddress !== undefined && config.allowWrite === true) {
      const writeValue = config.safeWriteValue ?? config.writeValue ?? readValue;
      const writeAddress = parseModbusAddress(safeWriteAddress);
      if (writeAddress.area === 'coil') await client.writeCoil(writeAddress.offset, Boolean(writeValue));
      else await client.writeRegister(writeAddress.offset, Number(writeValue));
      writeResult = { status: 'passed', address: safeWriteAddress, value: writeValue };
    }

    return {
      connectionId,
      protocol: connectionId.includes('rtu') || settings.path ? 'modbus-rtu' : 'modbus-tcp',
      status: 'passed',
      read: { address: config.readAddress ?? 'HR 0', value: readValue },
      write: writeResult,
      durationMs: Date.now() - startedAt
    };
  } catch (error) {
    return {
      connectionId,
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      durationMs: Date.now() - startedAt
    };
  } finally {
    try {
      client.close(() => undefined);
    } catch {
      // Closing an unopened Modbus client is harmless during smoke tests.
    }
  }
}

async function readXgtValue(host, port, timeoutMs, address, dataFormat, wordOrder) {
  const direct = xgkToDirectVariable(address);
  const first = await readXgtWord(host, port, timeoutMs, direct);
  if (dataFormat === 'real32' || dataFormat === 'uint32' || dataFormat === 'int32') {
    const second = await readXgtWord(host, port, timeoutMs, nextXgtWordVariable(direct));
    const bytes = wordOrder === 'high-low' ? Buffer.concat([second.raw, first.raw]) : Buffer.concat([first.raw, second.raw]);
    const value = dataFormat === 'real32'
      ? Number(bytes.readFloatLE(0).toPrecision(8))
      : dataFormat === 'int32'
        ? bytes.readInt32LE(0)
        : bytes.readUInt32LE(0);
    return { address, directAddress: direct, dataFormat, wordOrder, value, rawHex: bytes.toString('hex') };
  }
  const value = dataFormat === 'int16' ? first.raw.readInt16LE(0) : first.raw.readUInt16LE(0);
  return { address, directAddress: direct, dataFormat, value, rawHex: first.raw.toString('hex') };
}

async function writeXgtValue(host, port, timeoutMs, address, value, dataFormat, wordOrder) {
  const direct = xgkToDirectVariable(address);
  if (dataFormat === 'real32' || dataFormat === 'uint32' || dataFormat === 'int32') {
    const bytes = Buffer.alloc(4);
    const numeric = Number(value);
    if (dataFormat === 'real32') bytes.writeFloatLE(Number.isFinite(numeric) ? numeric : 0, 0);
    else if (dataFormat === 'int32') bytes.writeInt32LE(Number.isFinite(numeric) ? numeric : 0, 0);
    else bytes.writeUInt32LE(Number.isFinite(numeric) ? numeric >>> 0 : 0, 0);
    const first = wordOrder === 'high-low' ? bytes.subarray(2, 4) : bytes.subarray(0, 2);
    const second = wordOrder === 'high-low' ? bytes.subarray(0, 2) : bytes.subarray(2, 4);
    await writeXgtWord(host, port, timeoutMs, direct, first.readUInt16LE(0));
    await writeXgtWord(host, port, timeoutMs, nextXgtWordVariable(direct), second.readUInt16LE(0));
    return;
  }
  await writeXgtWord(host, port, timeoutMs, direct, Number(value));
}

function readXgtWord(host, port, timeoutMs, directAddress) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port, timeout: timeoutMs });
    const chunks = [];
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`XGT read timeout: ${directAddress}`));
    }, timeoutMs);
    socket.on('connect', () => socket.write(buildXgtReadFrame(directAddress)));
    socket.on('data', (chunk) => {
      chunks.push(chunk);
      const response = Buffer.concat(chunks);
      if (response.length < 20) return;
      const expected = 20 + response.readUInt16LE(16);
      if (response.length < expected) return;
      clearTimeout(timer);
      socket.end();
      const parsed = parseXgtReadResponse(response.subarray(0, expected));
      resolve({ address: directAddress, raw: parsed.raw });
    });
    socket.on('timeout', () => {
      clearTimeout(timer);
      socket.destroy();
      reject(new Error(`XGT socket timeout: ${directAddress}`));
    });
    socket.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function writeXgtWord(host, port, timeoutMs, directAddress, value) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port, timeout: timeoutMs });
    const chunks = [];
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`XGT write timeout: ${directAddress}`));
    }, timeoutMs);
    socket.on('connect', () => socket.write(buildXgtWriteFrame(directAddress, Number(value) & 0xffff)));
    socket.on('data', (chunk) => {
      chunks.push(chunk);
      const response = Buffer.concat(chunks);
      if (response.length < 20) return;
      const expected = 20 + response.readUInt16LE(16);
      if (response.length < expected) return;
      clearTimeout(timer);
      socket.end();
      parseXgtWriteResponse(response.subarray(0, expected));
      resolve();
    });
    socket.on('timeout', () => {
      clearTimeout(timer);
      socket.destroy();
      reject(new Error(`XGT socket timeout: ${directAddress}`));
    });
    socket.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function buildXgtReadFrame(directAddress) {
  const name = Buffer.from(directAddress, 'ascii');
  const app = Buffer.alloc(10 + name.length);
  let offset = 0;
  app.writeUInt16LE(0x0054, offset); offset += 2;
  app.writeUInt16LE(0x0002, offset); offset += 2;
  app.writeUInt16LE(0, offset); offset += 2;
  app.writeUInt16LE(1, offset); offset += 2;
  app.writeUInt16LE(name.length, offset); offset += 2;
  name.copy(app, offset);

  const header = Buffer.alloc(20);
  Buffer.from('LSIS-XGT\0\0', 'ascii').copy(header, 0);
  header[14] = 0x33;
  header[15] = 0xa0;
  header.writeUInt16LE(app.length, 16);
  return Buffer.concat([header, app]);
}

function buildXgtWriteFrame(directAddress, value) {
  const name = Buffer.from(directAddress, 'ascii');
  const app = Buffer.alloc(12 + name.length + 2);
  let offset = 0;
  app.writeUInt16LE(0x0058, offset); offset += 2;
  app.writeUInt16LE(0x0002, offset); offset += 2;
  app.writeUInt16LE(0, offset); offset += 2;
  app.writeUInt16LE(1, offset); offset += 2;
  app.writeUInt16LE(name.length, offset); offset += 2;
  name.copy(app, offset); offset += name.length;
  app.writeUInt16LE(2, offset); offset += 2;
  app.writeUInt16LE(value, offset);

  const header = Buffer.alloc(20);
  Buffer.from('LSIS-XGT\0\0', 'ascii').copy(header, 0);
  header[14] = 0x33;
  header[15] = 0xa0;
  header.writeUInt16LE(app.length, 16);
  return Buffer.concat([header, app]);
}

function parseXgtReadResponse(response) {
  const app = response.subarray(20);
  const command = app.readUInt16LE(0);
  if (command !== 0x0055) throw new Error(`Unexpected XGT response command: 0x${command.toString(16)}`);
  const error = app.readUInt16LE(6);
  if (error !== 0) throw new Error(`XGT server returned error 0x${error.toString(16).padStart(4, '0')}`);
  const byteLength = app.readUInt16LE(10);
  return { raw: app.subarray(12, 12 + byteLength) };
}

function parseXgtWriteResponse(response) {
  const app = response.subarray(20);
  const command = app.readUInt16LE(0);
  if (command !== 0x0059) throw new Error(`Unexpected XGT write response command: 0x${command.toString(16)}`);
  const error = app.readUInt16LE(6);
  if (error !== 0) throw new Error(`XGT server returned error 0x${error.toString(16).padStart(4, '0')}`);
}

function xgkToDirectVariable(address) {
  const raw = String(address).trim().toUpperCase();
  if (raw.startsWith('%')) return raw;
  const cleaned = raw.replace(/^(REAL|FLOAT|FLOAT32)\s*[: ]\s*/, '').replace(/\s*[: ]\s*(REAL|FLOAT|FLOAT32)$/, '');
  const match = cleaned.match(/^([PMKFLDRNTCSZ])([0-9A-F]+)$/);
  if (!match) throw new Error(`Unsupported XGK address: ${address}`);
  const [, device, number] = match;
  return `%${device}W${number}`;
}

function nextXgtWordVariable(direct) {
  const match = direct.match(/^(%[A-Z]+W)(\d+)$/);
  if (!match) throw new Error(`XGT 32-bit address must resolve to a word variable: ${direct}`);
  return `${match[1]}${String(Number(match[2]) + 1).padStart(match[2].length, '0')}`;
}

function parseModbusAddress(address) {
  const normalized = String(address).trim().toUpperCase();
  const match = normalized.match(/^(COIL|HR|4X|%M|%MW)?\s*([0-9]+)(?:\.([0-9]+))?$/);
  if (!match) throw new Error(`Unsupported Modbus address: ${address}`);
  const prefix = match[1] ?? 'HR';
  const number = Number(match[2]);
  const offset = prefix === '4X' && number >= 40001 ? number - 40001 : number;
  return prefix === 'COIL' || prefix === '%M' ? { area: 'coil', offset } : { area: 'holding', offset };
}

async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function writeSummary(summary) {
  await fs.writeFile(path.join(artifactDir, 'hardware-summary.json'), JSON.stringify(summary, null, 2), 'utf8');
}

main().catch(async (error) => {
  await fs.mkdir(artifactDir, { recursive: true });
  await writeSummary({
    generatedAt: new Date().toISOString(),
    status: 'failed',
    message: error instanceof Error ? error.message : String(error)
  });
  console.error(error);
  process.exit(1);
});
