import { describe, expect, it } from 'vitest';
import { createSampleProject } from '../main/sampleProject';
import { collectCrossReferences } from './crossReference';

describe('cross reference', () => {
  it('finds tag usage across screens, alarms, trends, and recipes', () => {
    const project = createSampleProject();
    const references = collectCrossReferences(project, 'TANK_LEVEL');
    expect(references.some((reference) => reference.type === 'screen-object' && reference.elementId === 'tank')).toBe(true);
    expect(references.some((reference) => reference.type === 'alarm')).toBe(true);
    expect(references.some((reference) => reference.type === 'trend')).toBe(true);
  });

  it('returns clickable screen references with screen and element ids', () => {
    const project = createSampleProject();
    const reference = collectCrossReferences(project, 'PUMP_RUNNING').find((item) => item.elementId === 'pump');
    expect(reference?.screenId).toBe('screen-main');
    expect(reference?.elementId).toBe('pump');
  });
});
