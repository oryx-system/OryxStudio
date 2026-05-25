import { vectorMetadataForKind } from './vectorSymbols';
import type { SymbolDefinition, VectorSymbolDefinition } from './types';

export type LibraryFilter = 'all' | 'favorites' | 'recent' | 'industrial' | 'isa101' | 'templates';

export type VectorSymbolLookup = {
  byId: Map<string, VectorSymbolDefinition>;
};

export function buildVectorSymbolLookup(definitions: VectorSymbolDefinition[] | undefined): VectorSymbolLookup {
  return {
    byId: new Map((definitions ?? []).map((definition) => [definition.id, definition]))
  };
}

export function filterSymbol(
  symbol: SymbolDefinition,
  filter: LibraryFilter,
  favorites: Set<string>,
  recent: Set<string>,
  lookup: VectorSymbolLookup
) {
  if (filter === 'favorites') return favorites.has(symbol.id);
  if (filter === 'recent') return recent.has(symbol.id);
  if (filter === 'industrial') return isIndustrial3dSymbol(symbol);
  if (filter === 'isa101') return isIsa101Symbol(symbol, lookup);
  return filter !== 'templates';
}

export function isIndustrial3dSymbol(symbol: SymbolDefinition) {
  return symbol.id.startsWith('symbol-3d-') || /3d|산업 장비|industrial/i.test(symbol.category);
}

export function isIsa101Symbol(symbol: SymbolDefinition, lookup: VectorSymbolLookup) {
  const exactVector = lookup.byId.get(symbol.id);
  return Boolean(
    symbol.id.startsWith('symbol-isa-') ||
    symbol.category.includes('ISA-101') ||
    exactVector?.id.startsWith('symbol-isa-')
  );
}

export function vectorForSymbol(symbol: SymbolDefinition, lookup: VectorSymbolLookup) {
  return lookup.byId.get(symbol.id) ?? vectorMetadataForKind(symbol.elements[0]?.kind);
}
