import { describe, expect, it } from 'vitest';
import { validateProject } from '../shared/domain';
import { createPurifiedWaterProject } from './purifiedWaterProject';

describe('purified water ISA-101 project template', () => {
  it('creates the full purified water screen, tag, alarm, trend, and recipe set', () => {
    const project = createPurifiedWaterProject({ now: 1 });

    expect(project.connections).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'conn-pw-sim', name: 'Simulated PW Driver', enabled: true }),
      expect.objectContaining({ id: 'conn-ls-xgk-xgt', name: 'LS XGK XGT Server Read Only', enabled: false })
    ]));
    expect(project.screens).toHaveLength(8);
    expect(project.tags.map((tag) => tag.name)).toEqual(expect.arrayContaining([
      'PW.QUALITY.CONDUCTIVITY',
      'PW.TANK.LEVEL',
      'PW.LOOP.FLOW',
      'PW.PUMP.CMD',
      'PW.XGT.D200_UINT16',
      'PW.XGT.D202_REAL'
    ]));
    expect(project.alarms.map((alarm) => alarm.id)).toContain('alarm-pw-conductivity-high');
    expect(project.trends.map((trend) => trend.name)).toEqual(expect.arrayContaining(['Quality', 'Loop Pressure/Flow', 'Tank Level', 'Temperature']));
    expect(project.recipes.map((recipe) => recipe.name)).toEqual(expect.arrayContaining(['Normal Operation', 'Hot Water Sanitization', 'Standby', 'Maintenance Flush']));
  });

  it('keeps process equipment captions hidden by default on the overview', () => {
    const project = createPurifiedWaterProject({ now: 1 });
    const overview = project.screens.find((screen) => screen.id === 'screen-pw-overview');
    const equipment = overview?.elements.filter((element) => ['tank', 'pipe', 'centrifugalPump', 'valve'].includes(element.kind)) ?? [];

    expect(equipment.length).toBeGreaterThan(6);
    expect(equipment.every((element) => element.showCaption === false)).toBe(true);
  });

  it('validates without project errors and keeps hardware smoke tests read-only by default', () => {
    const project = createPurifiedWaterProject({ now: 1 });
    const issues = validateProject(project);

    expect(issues.filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(project.tags.find((tag) => tag.name === 'PW.XGT.D200_UINT16')?.writable).toBe(false);
    expect(project.tags.find((tag) => tag.name === 'PW.XGT.D202_REAL')?.writable).toBe(false);
  });
});
