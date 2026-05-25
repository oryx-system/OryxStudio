import { describe, expect, it } from 'vitest';
import { createSampleProject } from './sampleProject';

describe('sample project purified water library', () => {
  it('ships the purified water ISA-101 sample as the default project', () => {
    const project = createSampleProject();

    expect(project.manifest.name).toContain('Purified Water');
    expect(project.screens.map((screen) => screen.id)).toEqual(expect.arrayContaining([
      'screen-pw-overview',
      'screen-pw-generation',
      'screen-pw-storage',
      'screen-pw-loop',
      'screen-pw-pou',
      'screen-pw-alarms',
      'screen-pw-trends',
      'screen-pw-records'
    ]));
    expect(project.tagGroups.map((group) => group.name)).toEqual(expect.arrayContaining([
      'PW/GEN',
      'PW/TANK',
      'PW/LOOP',
      'PW/QUALITY',
      'PW/PART11'
    ]));
  });

  it('ships broad vector symbol libraries and purified water templates', () => {
    const project = createSampleProject();
    const industrialSymbols = project.symbols.filter((symbol) => symbol.category.includes('3D Industrial Vector'));
    const isaSymbols = project.symbols.filter((symbol) => symbol.category.includes('ISA-101'));

    expect(industrialSymbols.length).toBeGreaterThanOrEqual(20);
    expect(isaSymbols.length).toBeGreaterThanOrEqual(10);
    expect(industrialSymbols.map((symbol) => symbol.elements[0]?.kind)).toEqual(expect.arrayContaining([
      'centrifugalPump',
      'verticalPump',
      'compressor',
      'heatExchanger',
      'coolingTower',
      'conveyor',
      'robotArm',
      'controlPanel'
    ]));
    expect(project.templates.map((template) => template.id)).toEqual(expect.arrayContaining([
      'template-pw-overview',
      'template-pw-pump-faceplate'
    ]));
  });
});
