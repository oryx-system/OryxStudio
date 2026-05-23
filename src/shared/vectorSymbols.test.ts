import { describe, expect, it } from 'vitest';
import type { ElementKind } from './types';
import { defaultEditorLibraryPreference, vectorSymbolDefinitions, vectorMetadataForKind } from './vectorSymbols';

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
});
