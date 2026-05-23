import { describe, expect, it } from 'vitest';
import { normalizeWriteValue, simulateTagValue, validateProject } from './domain';
import type { StudioProject, StudioTag } from './types';

const tag: StudioTag = {
  id: 'tag-level',
  name: 'TANK_LEVEL',
  type: 'number',
  connectionId: 'conn-sim',
  address: '%MW100',
  scanCycleMs: 750,
  readable: true,
  writable: false,
  initialValue: 62,
  value: 62,
  quality: 'good',
  diagnostic: '',
  unit: '%',
  min: 0,
  max: 100,
  simulator: 'tankLevel',
  updatedAt: 0
};

describe('Studio domain helpers', () => {
  it('normalizes HMI tag writes by type and range', () => {
    expect(normalizeWriteValue('number', 130, 0, 100)).toBe(100);
    expect(normalizeWriteValue('boolean', 42, 0, 1)).toBe(1);
    expect(normalizeWriteValue('string', 42, 0, 1)).toBe('42');
  });

  it('advances simulated driver values', () => {
    const next = simulateTagValue(tag, true, true, 0.2);
    expect(next).toBeGreaterThan(tag.value as number);
  });

  it('validates missing HMI tag bindings', () => {
    const project: StudioProject = {
      manifest: { id: 'p1', name: 'Test', version: '1', schemaVersion: 3, createdAt: 0, updatedAt: 0 },
      connections: [{ id: 'conn-sim', name: 'Sim', type: 'simulated', enabled: true, scanCycleMs: 750, settings: {} }],
      tagGroups: [],
      tagUdts: [],
      tags: [tag],
      screens: [{ id: 's1', name: 'Screen', width: 100, height: 100, layers: ['Default'], updatedAt: 0, elements: [{ id: 'e1', kind: 'number', x: 0, y: 0, width: 50, height: 30, label: 'Bad', tagName: 'MISSING' }] }],
      symbols: [],
      templates: [],
      alarms: [],
      trends: [],
      users: [],
      runtimeProfiles: [],
      deploymentProfiles: [],
      studioResources: [],
      scripts: [],
      recipes: [],
      reports: [],
      localizationTables: [],
      dockLayout: { id: 'layout', name: 'Default', updatedAt: 0, panels: [] },
      shortcuts: [],
      validationRuns: [],
      resources: []
    };
    expect(validateProject(project).some((issue) => issue.severity === 'error')).toBe(true);
  });
});
