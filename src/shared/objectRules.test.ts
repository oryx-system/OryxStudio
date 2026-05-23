import { describe, expect, it } from 'vitest';
import { getElementActionIntents, resolveElementState, validateElementRules } from './objectRules';
import type { HmiElement, StudioTag } from './types';

const tags: StudioTag[] = [
  tag('RUN', 'boolean', 1),
  tag('LEVEL', 'number', 75),
  tag('MODE', 'string', 'AUTO')
];

describe('HMI object rule engine', () => {
  it('evaluates AND conditions and applies visual effects', () => {
    const element: HmiElement = {
      id: 'lamp-1',
      kind: 'lamp',
      x: 10,
      y: 20,
      width: 80,
      height: 40,
      label: 'Run',
      rules: [
        {
          id: 'rule-1',
          name: 'Running high level',
          enabled: true,
          logic: 'AND',
          conditions: [
            { id: 'c1', type: 'bit', tagName: 'RUN', bitMode: 'on' },
            { id: 'c2', type: 'word', tagName: 'LEVEL', operator: '>', value: 70 }
          ],
          effects: [
            { id: 'e1', type: 'fillColor', enabled: true, color: '#4ade80' },
            { id: 'e2', type: 'moveX', enabled: true, tagName: 'LEVEL', scale: { inputMin: 0, inputMax: 100, outputMin: 10, outputMax: 110 } }
          ],
          actions: []
        }
      ]
    };

    const state = resolveElementState(element, tags, 1000);
    expect(state.fillColor).toBe('#4ade80');
    expect(state.x).toBe(85);
  });

  it('builds action intents from event rules', () => {
    const element: HmiElement = {
      id: 'button-1',
      kind: 'button',
      x: 0,
      y: 0,
      width: 100,
      height: 40,
      label: 'Start',
      rules: [
        {
          id: 'rule-click',
          name: 'Click write',
          enabled: true,
          logic: 'AND',
          conditions: [{ id: 'event-click', type: 'event', event: 'click' }],
          effects: [],
          actions: [{ id: 'a1', type: 'tagWrite', enabled: true, tagName: 'RUN', value: 1 }]
        }
      ]
    };

    expect(getElementActionIntents(element, tags, 'click')).toEqual([{ type: 'tagWrite', tagName: 'RUN', value: 1, targetScreenId: undefined, requireSignature: undefined }]);
  });

  it('turns page links into screen navigation intents', () => {
    const element: HmiElement = {
      id: 'link-1',
      kind: 'pageLink',
      x: 0,
      y: 0,
      width: 120,
      height: 48,
      label: 'Go detail',
      targetScreenId: 'screen-detail'
    };

    expect(getElementActionIntents(element, tags, 'click')).toEqual([
      { type: 'screenNavigate', targetScreenId: 'screen-detail' }
    ]);
  });

  it('builds script action intents for any object kind', () => {
    const element: HmiElement = {
      id: 'image-1',
      kind: 'image',
      x: 0,
      y: 0,
      width: 120,
      height: 80,
      label: 'Image',
      rules: [
        {
          id: 'rule-script',
          name: 'Click script',
          enabled: true,
          logic: 'AND',
          conditions: [{ id: 'event-click', type: 'event', event: 'click' }],
          effects: [],
          actions: [{ id: 'script-action', type: 'script', enabled: true, script: 'script-object-status-color' }]
        }
      ]
    };

    expect(getElementActionIntents(element, tags, 'click')).toEqual([
      { type: 'script', script: 'script-object-status-color', requireSignature: undefined }
    ]);
  });

  it('validates missing tag references in object rules', () => {
    const issues = validateElementRules(
      {
        id: 'shape-1',
        kind: 'shape',
        x: 0,
        y: 0,
        width: 10,
        height: 10,
        label: 'Bad',
        rules: [
          {
            id: 'bad-rule',
            name: 'Bad',
            enabled: true,
            logic: 'AND',
            conditions: [{ id: 'missing', type: 'word', tagName: 'MISSING', operator: '>', value: 0 }],
            effects: [],
            actions: []
          }
        ]
      },
      new Set(tags.map((item) => item.name)),
      'Screen'
    );
    expect(issues.some((issue) => issue.severity === 'error')).toBe(true);
  });
});

function tag(name: string, type: StudioTag['type'], value: number | string): StudioTag {
  return {
    id: `tag-${name}`,
    name,
    type,
    connectionId: 'conn-sim',
    address: `%${name}`,
    scanCycleMs: 500,
    readable: true,
    writable: true,
    initialValue: value,
    value,
    quality: 'good',
    unit: '',
    min: 0,
    max: 100,
    simulator: 'manual',
    updatedAt: 0
  };
}
