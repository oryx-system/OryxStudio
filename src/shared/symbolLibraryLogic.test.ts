import { describe, expect, it } from 'vitest';
import { buildVectorSymbolLookup, filterSymbol, isIsa101Symbol, vectorForSymbol } from './symbolLibraryLogic';
import { vectorSymbolDefinitions } from './vectorSymbols';
import type { ElementKind, SymbolDefinition } from './types';

describe('symbol library logic', () => {
  const lookup = buildVectorSymbolLookup(vectorSymbolDefinitions);
  const favorites = new Set<string>(['symbol-isa-pump']);
  const recent = new Set<string>(['symbol-3d-centrifugal-pump']);

  it('uses exact symbol id before element kind so ISA and generic pump symbols do not collapse together', () => {
    const genericPump = symbol('symbol-vector-pump', '벡터 심볼 / process', 'pump');
    const isaPump = symbol('symbol-isa-pump', 'ISA-101 / process', 'pump');

    expect(vectorForSymbol(genericPump, lookup)?.id).toBe('symbol-vector-pump');
    expect(vectorForSymbol(isaPump, lookup)?.id).toBe('symbol-isa-pump');
    expect(isIsa101Symbol(genericPump, lookup)).toBe(false);
    expect(isIsa101Symbol(isaPump, lookup)).toBe(true);
  });

  it('keeps 3D and ISA filters focused on symbol results only', () => {
    const genericPump = symbol('symbol-vector-pump', '벡터 심볼 / process', 'pump');
    const isaPump = symbol('symbol-isa-pump', 'ISA-101 / process', 'pump');
    const centrifugalPump = symbol('symbol-3d-centrifugal-pump', '3D 산업 장비 / 펌프', 'centrifugalPump');

    expect(filterSymbol(genericPump, 'isa101', favorites, recent, lookup)).toBe(false);
    expect(filterSymbol(isaPump, 'isa101', favorites, recent, lookup)).toBe(true);
    expect(filterSymbol(centrifugalPump, 'industrial', favorites, recent, lookup)).toBe(true);
    expect(filterSymbol(isaPump, 'favorites', favorites, recent, lookup)).toBe(true);
    expect(filterSymbol(centrifugalPump, 'recent', favorites, recent, lookup)).toBe(true);
  });
});

function symbol(id: string, category: string, kind: ElementKind): SymbolDefinition {
  return {
    id,
    name: id,
    category,
    width: 120,
    height: 80,
    variables: [],
    updatedAt: 1,
    elements: [{
      id: `${id}-element`,
      kind,
      x: 0,
      y: 0,
      width: 120,
      height: 80,
      label: id
    }]
  };
}
