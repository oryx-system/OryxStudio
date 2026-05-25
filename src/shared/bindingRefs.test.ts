import { describe, expect, it } from 'vitest';
import type { StudioProject } from './types';
import { directAddressTagName, directBindingFromInput, withDirectAddressTags } from './bindingRefs';

describe('BindingRef direct PLC address support', () => {
  it('creates stable synthetic tag names for direct PLC addresses', () => {
    const binding = directBindingFromInput({
      connectionId: 'conn-ls-xgk-xgt',
      address: 'd200',
      dataFormat: 'uint16',
      writable: false
    });

    expect(binding).toMatchObject({ address: 'D200', dataFormat: 'uint16', dataType: 'number' });
    expect(directAddressTagName(binding)).toBe('@direct:conn-ls-xgk-xgt:D200:uint16:low-high');
  });

  it('promotes direct address bindings to runtime scan tags', () => {
    const binding = directBindingFromInput({ connectionId: 'conn-ls-xgk-xgt', address: 'D202', dataFormat: 'real32' });
    const project: StudioProject = {
      manifest: { id: 'p', name: 'P', version: '1', schemaVersion: 3, createdAt: 1, updatedAt: 1 },
      connections: [
        { id: 'conn-ls-xgk-xgt', name: 'XGT', type: 'xgt-tcp', enabled: true, scanCycleMs: 500, preset: 'ls-xgk-xgt-tcp', settings: {} }
      ],
      tagGroups: [],
      tagUdts: [],
      tags: [],
      screens: [
        {
          id: 's',
          name: 'S',
          screenType: 'base',
          width: 1280,
          height: 720,
          layers: ['Default'],
          updatedAt: 1,
          elements: [{ id: 'n', kind: 'number', x: 0, y: 0, width: 100, height: 50, label: 'D202', bindings: { valueRef: binding } }]
        }
      ],
      alarms: [],
      trends: [],
      symbols: [],
      templates: [],
      users: [],
      runtimeProfiles: [],
      deploymentProfiles: [],
      studioResources: [],
      scripts: [],
      recipes: [],
      reports: [],
      localizationTables: [],
      dockLayout: { id: 'd', name: 'D', updatedAt: 1, panels: [] },
      shortcuts: [],
      validationRuns: [],
      resources: []
    };

    const next = withDirectAddressTags(project);
    expect(next.tags).toHaveLength(1);
    expect(next.tags[0]).toMatchObject({
      name: '@direct:conn-ls-xgk-xgt:D202:real32:low-high',
      address: 'D202',
      dataFormat: 'real32',
      virtualTag: true,
      quality: 'stale'
    });
  });
});
