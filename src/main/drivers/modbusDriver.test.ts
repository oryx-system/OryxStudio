import { describe, expect, it } from 'vitest';
import { parseModbusAddress } from './modbusDriver';

describe('Modbus address parsing', () => {
  it('parses LS-style word addresses as holding registers', () => {
    expect(parseModbusAddress('%MW100')).toEqual({ area: 'holding', offset: 100 });
  });

  it('parses 4x holding register notation', () => {
    expect(parseModbusAddress('40001')).toEqual({ area: 'holding', offset: 40001 });
    expect(parseModbusAddress('4X40001')).toEqual({ area: 'holding', offset: 0 });
  });

  it('parses coil notation', () => {
    expect(parseModbusAddress('COIL 12')).toEqual({ area: 'coil', offset: 12 });
  });
});
