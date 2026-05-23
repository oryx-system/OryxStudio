import { describe, expect, it } from 'vitest';
import { createSampleProject } from './sampleProject';

describe('sample project industrial 3D library', () => {
  it('ships a broad vector-style industrial symbol library', () => {
    const project = createSampleProject();
    const industrialSymbols = project.symbols.filter((symbol) => symbol.category.includes('3D 산업 장비'));

    expect(industrialSymbols.length).toBeGreaterThanOrEqual(20);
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
  });

  it('includes 3D authoring templates for utility and packaging screens', () => {
    const project = createSampleProject();

    expect(project.templates.map((template) => template.id)).toEqual(expect.arrayContaining([
      'template-3d-utility-overview',
      'template-3d-packaging-cell'
    ]));
  });
});
