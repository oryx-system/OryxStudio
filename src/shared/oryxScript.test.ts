import { describe, expect, it } from 'vitest';
import { executeOryxScript, validateScriptCode } from './oryxScript';
import type { HmiElement, HmiScreen, ScriptDefinition, StudioTag } from './types';

const tags: StudioTag[] = [
  tag('RUN', 'boolean', 1, true),
  tag('LEVEL', 'number', 72, false)
];

const element: HmiElement = { id: 'pump-1', kind: 'pump', x: 10, y: 20, width: 120, height: 80, label: 'Pump' };
const screen: HmiScreen = { id: 'screen-main', name: 'Main', width: 800, height: 480, layers: ['Default'], elements: [element], updatedAt: 0 };
const nextScreen: HmiScreen = { ...screen, id: 'screen-detail', name: 'Detail' };

describe('Oryx Script sandbox', () => {
  it('executes allowed object scripts and records writes, patches and audit messages', async () => {
    const result = await executeOryxScript({
      script: script(`const run = tags.read('RUN');\nobject.setColor(run ? '#2f8a56' : '#8f3430');\nawait tags.write('RUN', 0, { reason: 'test' });\naudit.log('script ok');`),
      event: 'click',
      element,
      screen,
      screens: [screen],
      tags
    });

    expect(result.ok).toBe(true);
    expect(result.patches).toEqual([{ elementId: 'pump-1', patch: { color: '#2f8a56' } }]);
    expect(result.writes).toEqual([{ tagName: 'RUN', value: 0, requireSignature: undefined, reason: 'test' }]);
    expect(result.auditMessages).toEqual(['script ok']);
  });

  it('supports screen navigation by id or name', async () => {
    const result = await executeOryxScript({
      script: script(`screen.open('Detail');`),
      event: 'click',
      element,
      screen,
      screens: [screen, nextScreen],
      tags
    });

    expect(result.navigation?.targetScreenId).toBe('screen-detail');
  });

  it('blocks unsafe globals and loops in v1 scripts', () => {
    expect(validateScriptCode(`fetch('http://example.com')`)).not.toEqual([]);
    expect(validateScriptCode(`while (true) {}`)).not.toEqual([]);
    expect(validateScriptCode(`window.document`)).not.toEqual([]);
  });
});

function script(code: string): ScriptDefinition {
  return {
    id: 'script-test',
    name: 'Test Script',
    language: 'javascript',
    scope: 'object',
    trigger: 'object-click',
    enabled: true,
    timeoutMs: 250,
    code,
    updatedAt: 0
  };
}

function tag(name: string, type: StudioTag['type'], value: number | string, writable: boolean): StudioTag {
  return {
    id: `tag-${name}`,
    name,
    type,
    connectionId: 'conn-sim',
    address: `%${name}`,
    scanCycleMs: 500,
    readable: true,
    writable,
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
