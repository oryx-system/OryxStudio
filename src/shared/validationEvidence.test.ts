import { describe, expect, it } from 'vitest';
import { createSampleProject } from '../main/sampleProject';
import type { ConnectionTestResult, ValidationRun } from './types';
import { buildValidationEvidence } from './validationEvidence';

describe('validation evidence', () => {
  it('builds a human-readable evidence document with hardware status', () => {
    const project = createSampleProject();
    const run: ValidationRun = {
      id: 'validation-test',
      startedAt: 1,
      completedAt: 2,
      issues: [{ severity: 'info', source: 'Project', message: 'Validation passed.' }],
      acceptanceTests: [],
      visualChecks: []
    };
    const hardware: ConnectionTestResult[] = [{
      connectionId: 'conn-ls-xgk-tcp',
      connectionName: 'LS XGK Modbus TCP Preset',
      status: 'stopped',
      hardwareStatus: 'skipped',
      preset: 'ls-xgk-modbus-tcp',
      message: 'LS XGK hardware profile not found.',
      profilePath: 'config/ls-xgk.test.json',
      testedAt: 3
    }];

    const evidence = buildValidationEvidence(project, run, hardware, 4);
    expect(evidence).toContain('# Oryx Studio Validation Evidence');
    expect(evidence).toContain('LS XGK Modbus TCP Preset');
    expect(evidence).toContain('skipped');
    expect(evidence).toContain('| Tags |');
  });
});
