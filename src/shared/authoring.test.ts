import { describe, expect, it } from 'vitest';
import {
  applyAnimationPreset,
  applyBulkPropertyPatch,
  collectObjectSnapGuides,
  createWizardElements,
  nudgeElement,
  suggestObjectsForTags
} from './authoring';
import type { HmiElement, StudioTag, SymbolWizardRequest } from './types';
import { directBindingFromInput, directAddressTagName } from './bindingRefs';

const baseTag: StudioTag = {
  id: 'tag',
  name: 'PUMP101.RUN',
  type: 'boolean',
  dataFormat: 'bool',
  wordOrder: 'low-high',
  connectionId: 'conn',
  address: 'P0000',
  scanCycleMs: 500,
  readable: true,
  writable: true,
  initialValue: 0,
  value: 0,
  quality: 'good',
  unit: '',
  min: 0,
  max: 1,
  simulator: 'manual',
  updatedAt: 1
};

describe('authoring productivity helpers', () => {
  it('suggests a pump symbol from XGK-style pump tag groups', () => {
    const suggestions = suggestObjectsForTags([
      baseTag,
      { ...baseTag, id: 'cmd', name: 'PUMP101.CMD' },
      { ...baseTag, id: 'current', name: 'PUMP101.CURRENT', type: 'number', dataFormat: 'real32', writable: false }
    ]);

    expect(suggestions[0]).toMatchObject({
      kind: 'pump',
      bindings: { stateTag: 'PUMP101.RUN', writeTag: 'PUMP101.CMD', valueTag: 'PUMP101.CURRENT' }
    });
  });

  it('creates animation rules from presets', () => {
    const element: HmiElement = {
      id: 'pump',
      kind: 'pump',
      x: 0,
      y: 0,
      width: 200,
      height: 140,
      label: 'PUMP101',
      bindings: { stateTag: 'PUMP101.RUN' },
      rules: []
    };

    const next = applyAnimationPreset(element, 'pump-run');

    expect(next.rules?.[0].conditions[0]).toMatchObject({ type: 'bit', tagName: 'PUMP101.RUN' });
    expect(next.rules?.[0].effects.map((effect) => effect.type)).toContain('rotate');
  });

  it('does not apply bulk edits to locked objects', () => {
    const elements: HmiElement[] = [
      { id: 'a', kind: 'number', x: 1, y: 1, width: 80, height: 40, label: 'A' },
      { id: 'b', kind: 'number', x: 2, y: 2, width: 80, height: 40, label: 'B', locked: true }
    ];

    const next = applyBulkPropertyPatch(elements, ['a', 'b'], { x: 40, color: '#ff0000' });

    expect(next[0]).toMatchObject({ x: 40, color: '#ff0000' });
    expect(next[1].x).toBe(2);
    expect(next[1].color).toBeUndefined();
  });

  it('creates wizard pump elements with prefix bindings', () => {
    const request: SymbolWizardRequest = {
      screenId: 'screen',
      symbolKind: 'pump',
      tagPrefix: 'PUMP101',
      label: '급수 펌프',
      x: 100,
      y: 120
    };

    const elements = createWizardElements(request);

    expect(elements).toHaveLength(4);
    expect(elements[0].bindings).toMatchObject({ stateTag: 'PUMP101.RUN', writeTag: 'PUMP101.CMD' });
    expect(elements[0].showCaption).toBe(false);
    expect(elements.some((element) => element.kind === 'button')).toBe(true);
    expect(elements.find((element) => element.kind === 'button')?.showCaption).toBe(true);
  });

  it('creates wizard elements with direct address bindings', () => {
    const d200 = directBindingFromInput({ connectionId: 'conn-ls-xgk-xgt', address: 'D200', dataFormat: 'uint16' });
    const request: SymbolWizardRequest = {
      screenId: 'screen',
      symbolKind: 'tank',
      tagPrefix: 'TANK101',
      label: '탱크',
      x: 100,
      y: 120,
      directBindings: { value: d200 }
    };

    const [element] = createWizardElements(request);

    expect(element.bindings?.valueRef).toMatchObject({ kind: 'directAddress', address: 'D200' });
    expect(element.tagName).toBe(directAddressTagName(d200));
  });

  it('creates ISA-101 overview wizard packages', () => {
    const request: SymbolWizardRequest = {
      screenId: 'screen',
      symbolKind: 'isaOverview',
      tagPrefix: 'AREA101',
      label: '개요',
      x: 20,
      y: 30,
      styleGuideId: 'isa-101-high-performance'
    };

    const elements = createWizardElements(request);

    expect(elements.length).toBeGreaterThanOrEqual(8);
    expect(elements.some((element) => element.kind === 'alarmView')).toBe(true);
    expect(elements.some((element) => element.label.includes('ISA-101'))).toBe(true);
  });

  it('nudges and resizes elements while respecting minimum size', () => {
    const element: HmiElement = { id: 'n', kind: 'shape', x: 10, y: 10, width: 30, height: 30, label: 'N' };

    expect(nudgeElement(element, -20, 5)).toMatchObject({ x: 0, y: 15 });
    expect(nudgeElement(element, -20, -20, true)).toMatchObject({ width: 24, height: 24 });
  });

  it('collects object edge snap guides', () => {
    const active: HmiElement = { id: 'a', kind: 'shape', x: 96, y: 20, width: 40, height: 40, label: 'A' };
    const target: HmiElement = { id: 'b', kind: 'shape', x: 100, y: 120, width: 40, height: 40, label: 'B' };

    const guides = collectObjectSnapGuides(active, [active, target], 6);

    expect(guides.some((guide) => guide.axis === 'x' && guide.position === 100)).toBe(true);
  });
});
