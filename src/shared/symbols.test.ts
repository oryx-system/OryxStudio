import { describe, expect, it } from 'vitest';
import type { SymbolDefinition } from './types';
import { instantiateSymbol, validateSymbolBindings } from './symbols';

const symbol: SymbolDefinition = {
  id: 'sym',
  name: 'Pump',
  category: 'Process',
  width: 100,
  height: 100,
  variables: [{ name: 'RUN', type: 'boolean', role: 'state' }],
  updatedAt: 0,
  elements: [
    { id: 'lamp', kind: 'lamp', x: 0, y: 0, width: 80, height: 40, label: '{prefix} Run', tagName: '{prefix}.RUN', bindings: { stateTag: '{prefix}.RUN' } }
  ]
};

describe('symbol helpers', () => {
  it('instantiates symbols with tag prefix binding', () => {
    const [element] = instantiateSymbol(symbol, 'PUMP101', 10, 20);
    expect(element.label).toBe('PUMP101 Run');
    expect(element.tagName).toBe('PUMP101.RUN');
    expect(element.x).toBe(10);
  });

  it('reports missing prefix-bound tags', () => {
    const issues = validateSymbolBindings(symbol, new Set(['PUMP101.CMD']), 'PUMP101');
    expect(issues[0]).toContain('PUMP101.RUN');
  });
});
