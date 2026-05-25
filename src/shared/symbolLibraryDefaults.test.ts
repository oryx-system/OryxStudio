import { describe, expect, it } from 'vitest';
import { withLibraryDefaults } from './symbolLibraryDefaults';
import { vectorSymbolDefinitions } from './vectorSymbols';
import { createSampleProject } from '../main/sampleProject';

describe('symbol library defaults', () => {
  it('refreshes stale built-in symbol metadata while keeping custom symbols', () => {
    const project = createSampleProject();
    const stale = {
      ...project.symbols.find((symbol) => symbol.id === 'symbol-isa-pump')!,
      name: '깨진 ISA 펌프',
      category: 'broken category',
      description: 'broken description'
    };
    const custom = {
      ...project.symbols[0],
      id: 'custom-user-symbol',
      name: '사용자 심볼'
    };
    const normalized = withLibraryDefaults({
      ...project,
      symbols: [stale, custom],
      vectorSymbols: [],
      symbolFavorites: [{ symbolId: 'symbol-isa-pump', updatedAt: 1 }],
      editorLibraryPreference: {
        ...project.editorLibraryPreference!,
        favoriteSymbolIds: ['symbol-isa-pump']
      }
    });

    const currentIsaPump = vectorSymbolDefinitions.find((definition) => definition.id === 'symbol-isa-pump')!;
    const refreshedIsaPump = normalized.symbols.find((symbol) => symbol.id === 'symbol-isa-pump');

    expect(refreshedIsaPump?.name).toBe(currentIsaPump.label);
    expect(refreshedIsaPump?.category).toBe('ISA-101 / process');
    expect(refreshedIsaPump?.description).toBe(currentIsaPump.preview.notes);
    expect(normalized.symbols.find((symbol) => symbol.id === 'custom-user-symbol')?.name).toBe('사용자 심볼');
    expect(normalized.vectorSymbols?.map((definition) => definition.id)).toContain('symbol-3d-centrifugal-pump');
    expect(normalized.symbolFavorites?.map((favorite) => favorite.symbolId)).toEqual(['symbol-isa-pump']);
  });
});
