import { describe, expect, it } from 'vitest';
import { parseAddress, validateAddress } from './address';

describe('address validation', () => {
  it('accepts LS XGK bit and word helpers', () => {
    expect(parseAddress('%M0.1', 'ls-xgk-modbus-tcp', 'boolean')?.area).toBe('memory-bit');
    expect(parseAddress('%MW100', 'ls-xgk-modbus-tcp', 'number')?.register).toBe(100);
  });

  it('accepts XGK native addresses for XGT server connections', () => {
    expect(validateAddress('D00000', 'ls-xgk-xgt-tcp', 'number').normalized).toBe('%DW00000');
    expect(validateAddress('P0000', 'ls-xgk-xgt-tcp', 'number').normalized).toBe('%PW0000');
    expect(validateAddress('P00000', 'ls-xgk-xgt-tcp', 'boolean').normalized).toBe('%PX0');
    expect(validateAddress('P0000A', 'ls-xgk-xgt-tcp', 'boolean').normalized).toBe('%PX10');
    const real = validateAddress('D202', 'ls-xgk-xgt-tcp', 'number', 'real32');
    expect(real.normalized).toBe('%DW202');
    expect(real.model?.size).toBe(2);
  });

  it('accepts Modbus register notation', () => {
    const result = validateAddress('40001', 'generic-modbus', 'number');
    expect(result.valid).toBe(true);
    expect(result.model?.area).toBe('holding-register');
  });

  it('flags invalid addresses with operator-readable hints', () => {
    const result = validateAddress('PUMP.RUN', 'ls-xgk-modbus-tcp', 'boolean');
    expect(result.valid).toBe(false);
    expect(result.hints.length).toBeGreaterThan(0);
  });
});
