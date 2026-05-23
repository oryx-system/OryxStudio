import { describe, expect, it } from 'vitest';
import { createSampleProject } from './sampleProject';
import { packProject, unpackProject } from './projectPackage';

describe('.oryx project package', () => {
  it('round-trips a Studio project through the ZIP container', async () => {
    const project = createSampleProject();
    project.studioResources = [
      {
        id: 'resource-roundtrip',
        name: 'roundtrip.png',
        type: 'image',
        path: 'resources/roundtrip.png',
        mimeType: 'image/png',
        dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        size: 8,
        hash: 'roundtrip-hash',
        updatedAt: 1
      }
    ];
    project.screens[0].elements.push({
      id: 'image-roundtrip',
      kind: 'image',
      x: 10,
      y: 10,
      width: 120,
      height: 80,
      label: 'roundtrip.png',
      resourceId: 'resource-roundtrip',
      resourcePath: 'resources/roundtrip.png'
    });
    const packed = await packProject(project);
    const unpacked = await unpackProject(packed);

    expect(unpacked.manifest.name).toBe(project.manifest.name);
    expect(unpacked.connections[0].type).toBe('simulated');
    expect(unpacked.tags.map((tag) => tag.name)).toContain('TANK_LEVEL');
    expect(unpacked.screens[0].elements.length).toBeGreaterThan(0);
    expect(unpacked.manifest.schemaVersion).toBe(3);
    expect(unpacked.runtimeProfiles[0].writePolicy.requireConfirmation).toBe(true);
    expect(unpacked.symbols.length).toBeGreaterThan(0);
    expect(unpacked.scripts.length).toBeGreaterThan(0);
    expect(unpacked.scripts[0].language).toBe('javascript');
    expect(unpacked.dockLayout.panels.length).toBeGreaterThan(0);
    expect(unpacked.studioResources[0].dataUrl).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(unpacked.screens[0].elements.some((element) => element.resourceId === 'resource-roundtrip')).toBe(true);
  });
});
