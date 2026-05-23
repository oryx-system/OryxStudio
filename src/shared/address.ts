import type { AddressModel, AddressValidationResult, DriverConnection, TagDataFormat, TagType } from './types';

const PRESET_HINTS = {
  'generic-modbus': ['Coil: 00001', 'Input: 10001', 'Input Register: 30001', 'Holding Register: 40001'],
  'ls-xgk-xgt-tcp': ['Bit: P00000 / M00000', 'Word: D00000 / P0000', 'REAL: D202 with data type REAL32', 'Frame variable: %PX0 / %DW00000'],
  'ls-xgk-modbus-tcp': ['Bit: %M0.0', 'Word: %MW100', 'Holding Register: 40001'],
  'ls-xgk-modbus-rtu': ['Bit: %M0.0', 'Word: %MW100', 'Holding Register: 40001']
} as const;

export type XgtDirectDataType = 'bit' | 'word' | 'double-word' | 'real';

export function validateAddress(
  address: string,
  preset: DriverConnection['preset'] = 'generic-modbus',
  type: TagType = 'number',
  dataFormat?: TagDataFormat
): AddressValidationResult {
  const raw = address.trim();
  const hints = PRESET_HINTS[preset ?? 'generic-modbus'] ?? PRESET_HINTS['generic-modbus'];
  if (!raw) return error('주소가 비어 있습니다.', hints);

  const model = parseAddress(raw, preset, type, dataFormat);
  if (!model) return error('지원하지 않는 주소 형식입니다.', hints);
  if (model.bitIndex !== undefined && (model.bitIndex < 0 || model.bitIndex > 15)) return error('비트 인덱스는 0~15 범위여야 합니다.', hints);
  if (model.register < 0) return error('레지스터 번호는 0 이상이어야 합니다.', hints);
  if (model.area === 'memory-bit' && type !== 'boolean' && dataFormat !== 'bool') {
    return {
      valid: true,
      normalized: model.raw,
      model,
      severity: 'warning',
      message: '비트 주소는 BOOL 태그에 가장 적합합니다.',
      hints: [...hints]
    };
  }
  return {
    valid: true,
    normalized: model.raw,
    model,
    severity: 'ok',
    message: '주소가 유효합니다.',
    hints: [...hints]
  };
}

export function parseAddress(
  address: string,
  preset: DriverConnection['preset'] = 'generic-modbus',
  type: TagType = 'number',
  dataFormat?: TagDataFormat
): AddressModel | undefined {
  const raw = address.trim().toUpperCase();
  if (preset === 'ls-xgk-xgt-tcp') return parseXgkAddress(raw, preset, type, dataFormat);

  const bitMatch = raw.match(/^%M(\d+)\.(\d{1,2})$/);
  if (bitMatch) {
    return {
      raw,
      preset,
      area: 'memory-bit',
      register: Number(bitMatch[1]),
      bitIndex: Number(bitMatch[2]),
      dataType: 'boolean',
      dataFormat: 'bool',
      size: 1,
      endian: 'big'
    };
  }

  const wordMatch = raw.match(/^%MW(\d+)$/);
  if (wordMatch) {
    return {
      raw,
      preset,
      area: 'memory-word',
      register: Number(wordMatch[1]),
      dataType: type,
      dataFormat: dataFormat ?? defaultDataFormat(type),
      size: wordSize(dataFormat),
      endian: 'big'
    };
  }

  const prefixMatch = raw.match(/^(COIL|DI|IR|HR|0X|1X|3X|4X)\s?(\d{1,6})$/);
  if (prefixMatch) {
    const prefix = prefixMatch[1];
    const register = Number(prefixMatch[2]);
    return modbusModel(raw, preset, type, prefix, register, dataFormat);
  }

  const numericMatch = raw.match(/^([0134])(\d{4,5})$/);
  if (numericMatch) {
    return modbusModel(raw, preset, type, `${numericMatch[1]}X`, Number(numericMatch[2]), dataFormat);
  }

  return undefined;
}

export function toXgtDirectVariable(
  address: string,
  type: TagType = 'number',
  dataFormat?: TagDataFormat
): { direct: string; dataType: XgtDirectDataType } {
  const normalized = normalizeXgtAddressInput(address, dataFormat);
  const raw = normalized.address;
  if (!raw) throw new Error('Address is required.');
  const direct = raw.startsWith('%') ? raw : xgkToDirectVariable(raw, type);
  const format = normalized.dataFormat ?? defaultDataFormat(type);
  const dataType = /%[A-Z]+X/.test(direct) || format === 'bool'
    ? 'bit'
    : format === 'real32'
      ? 'real'
      : format === 'uint32' || format === 'int32'
        ? 'double-word'
        : 'word';
  return { direct, dataType };
}

export function nextXgtWordVariable(direct: string): string {
  const match = direct.trim().toUpperCase().match(/^(%[A-Z]+W)(\d+)$/);
  if (!match) throw new Error(`XGT 32-bit address must resolve to a word variable: ${direct}`);
  const [, prefix, numberText] = match;
  return `${prefix}${String(Number(numberText) + 1).padStart(numberText.length, '0')}`;
}

export function defaultDataFormat(type: TagType): TagDataFormat {
  if (type === 'boolean') return 'bool';
  if (type === 'string') return 'string';
  return 'uint16';
}

function parseXgkAddress(raw: string, preset: DriverConnection['preset'], type: TagType, dataFormat?: TagDataFormat): AddressModel | undefined {
  try {
    const variable = toXgtDirectVariable(raw, type, dataFormat);
    const register = registerFromXgk(raw, variable.direct);
    return {
      raw: variable.direct,
      preset,
      area: variable.dataType === 'bit' ? 'memory-bit' : 'memory-word',
      register,
      bitIndex: variable.dataType === 'bit' ? register % 16 : undefined,
      dataType: variable.dataType === 'bit' ? 'boolean' : type,
      dataFormat: dataFormat ?? defaultDataFormat(variable.dataType === 'bit' ? 'boolean' : type),
      size: variable.dataType === 'real' || variable.dataType === 'double-word' ? 2 : 1,
      endian: 'little'
    };
  } catch {
    return undefined;
  }
}

function normalizeXgtAddressInput(address: string, dataFormat?: TagDataFormat): { address: string; dataFormat?: TagDataFormat } {
  const raw = address.trim().toUpperCase();
  const prefixFormat = raw.match(/^(REAL|FLOAT|FLOAT32)\s*[: ]\s*(.+)$/);
  if (prefixFormat) return { address: prefixFormat[2].trim(), dataFormat: 'real32' };
  const suffixFormat = raw.match(/^(.+?)\s*[: ]\s*(REAL|FLOAT|FLOAT32)$/);
  if (suffixFormat) return { address: suffixFormat[1].trim(), dataFormat: 'real32' };
  return { address: raw, dataFormat };
}

function xgkToDirectVariable(raw: string, type: TagType): string {
  const bitExpression = raw.match(/^([PMKFLDRNTC])(\d+)\.([0-9A-F])$/);
  if (bitExpression) {
    const [, device, word, bit] = bitExpression;
    return `%${device}X${Number(word) * 16 + parseInt(bit, 16)}`;
  }

  const match = raw.match(/^([PMKFLDRNTCSZ])([0-9A-F]+)$/);
  if (!match) throw new Error(`Unsupported XGK address: ${raw}`);
  const [, device, number] = match;
  if (type === 'boolean') {
    const hasBitSuffix = ['P', 'M', 'K', 'F', 'L'].includes(device) && number.length >= 5;
    const wordText = hasBitSuffix ? number.slice(0, -1) : number;
    const bitText = hasBitSuffix ? number.slice(-1) : '0';
    const bitOffset = Number(wordText) * 16 + parseInt(bitText, 16);
    return `%${device}X${bitOffset}`;
  }
  return `%${device}W${number}`;
}

function registerFromXgk(raw: string, direct: string): number {
  const rawNumber = raw.match(/[0-9]+/)?.[0];
  if (rawNumber) return Number(rawNumber);
  return Number(direct.match(/\d+/)?.[0] ?? 0);
}

function modbusModel(
  raw: string,
  preset: DriverConnection['preset'],
  type: TagType,
  prefix: string,
  register: number,
  dataFormat?: TagDataFormat
): AddressModel {
  const area = prefix === 'COIL' || prefix === '0X'
    ? 'coil'
    : prefix === 'DI' || prefix === '1X'
      ? 'discrete-input'
      : prefix === 'IR' || prefix === '3X'
        ? 'input-register'
        : 'holding-register';
  return {
    raw,
    preset,
    area,
    register,
    dataType: area === 'coil' || area === 'discrete-input' ? 'boolean' : type,
    dataFormat: dataFormat ?? defaultDataFormat(area === 'coil' || area === 'discrete-input' ? 'boolean' : type),
    size: wordSize(dataFormat),
    endian: 'big'
  };
}

function wordSize(dataFormat?: TagDataFormat): number {
  return dataFormat === 'real32' || dataFormat === 'uint32' || dataFormat === 'int32' ? 2 : 1;
}

function error(message: string, hints: readonly string[]): AddressValidationResult {
  return { valid: false, severity: 'error', message, hints: [...hints] };
}
