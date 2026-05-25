import { describe, expect, it } from 'vitest';
import { createSampleProject } from '../main/sampleProject';
import { collectCrossReferences } from './crossReference';

describe('cross reference', () => {
  it('finds tag usage across screens, alarms, trends, and recipes', () => {
    const project = createSampleProject();
    const references = collectCrossReferences(project, 'PW.TANK.LEVEL');
    expect(references.some((reference) => reference.type === 'screen-object' && reference.elementId === 'pw-tank')).toBe(true);
    expect(references.some((reference) => reference.type === 'alarm')).toBe(true);
    expect(references.some((reference) => reference.type === 'trend')).toBe(true);
  });

  it('returns clickable screen references with screen and element ids', () => {
    const project = createSampleProject();
    const reference = collectCrossReferences(project, 'PW.PUMP.RUN').find((item) => item.elementId === 'dist-pump');
    expect(reference?.screenId).toBe('screen-pw-overview');
    expect(reference?.elementId).toBe('dist-pump');
  });
});
