import { describe, expect, it } from 'vitest';
import type { ElementKind } from './types';
import { defaultEditorLibraryPreference, highPerformanceSymbolDefinitions, isa101StyleGuide, vectorSymbolDefinitions, vectorMetadataForKind } from './vectorSymbols';

describe('vector symbol metadata', () => {
  it('defines unique vector-first metadata for built-in industrial symbols', () => {
    const ids = vectorSymbolDefinitions.map((definition) => definition.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(vectorSymbolDefinitions.length).toBeGreaterThanOrEqual(26);
    expect(vectorSymbolDefinitions.every((definition) => definition.preview.isVector)).toBe(true);
    expect(defaultEditorLibraryPreference.showVectorOnly).toBe(true);
  });

  it('covers every 3D industrial ElementKind used by the renderer', () => {
    const industrialKinds: ElementKind[] = [
      'centrifugalPump',
      'verticalPump',
      'compressor',
      'blower',
      'fan',
      'agitator',
      'mixer',
      'conveyor',
      'heatExchanger',
      'filter',
      'separator',
      'silo',
      'reactor',
      'boiler',
      'chiller',
      'coolingTower',
      'robotArm',
      'plcRack',
      'controlPanel',
      'sensor',
      'actuator',
      'flowMeter'
    ];
    const missing = industrialKinds.filter((kind) => !vectorMetadataForKind(kind));
    expect(missing).toEqual([]);
  });

  it('declares binding roles for quick tag drop and Symbol Wizard flows', () => {
    for (const definition of vectorSymbolDefinitions) {
      expect(definition.bindingRoles.length).toBeGreaterThan(0);
      expect(definition.preview.thumbnailKind).toBe(definition.elementKind);
      expect(definition.preview.searchTerms.length).toBeGreaterThan(0);
    }
  });

  it('adds ISA-101 style high-performance symbol metadata', () => {
    expect(isa101StyleGuide.id).toBe('isa-101-high-performance');
    expect(highPerformanceSymbolDefinitions.length).toBeGreaterThanOrEqual(16);
    expect(highPerformanceSymbolDefinitions.every((definition) => definition.styleGuide === 'isa-101')).toBe(true);
    expect(highPerformanceSymbolDefinitions.map((definition) => definition.id)).toContain('symbol-isa-pump');
    expect(defaultEditorLibraryPreference.favoriteSymbolIds).toContain('symbol-isa-pump');
  });

  it('keeps visible library metadata free of mojibake', () => {
    const brokenPattern = new RegExp([
      String.fromCharCode(0xfffd),
      '\\?{2,}',
      String.fromCharCode(0xf9dd)
    ].join('|'));
    const broken = vectorSymbolDefinitions
      .flatMap((definition) => [
        definition.label,
        definition.preview.notes ?? '',
        ...definition.preview.searchTerms
      ])
      .filter((text) => brokenPattern.test(text));
    expect(broken).toEqual([]);
  });
});
