import type { ConnectionTestResult, StudioProject, ValidationRun } from './types';

export function buildValidationEvidence(project: StudioProject, run: ValidationRun, hardwareTests: ConnectionTestResult[] = [], generatedAt = Date.now()): string {
  const errors = run.issues.filter((issue) => issue.severity === 'error').length;
  const warnings = run.issues.filter((issue) => issue.severity === 'warning').length;
  const infos = run.issues.filter((issue) => issue.severity === 'info').length;
  const lines = [
    `# Oryx Studio Validation Evidence`,
    '',
    `- Project: ${project.manifest.name}`,
    `- Schema version: ${project.manifest.schemaVersion}`,
    `- Project template: ${run.projectTemplate ?? 'custom'}`,
    `- Runtime mode: ${run.runtimeMode ?? 'studio'}`,
    `- Hardware status: ${run.hardwareStatus ?? 'skipped'}`,
    `- Generated at: ${new Date(generatedAt).toISOString()}`,
    `- Validation run: ${run.id}`,
    `- Result: ${errors ? 'FAILED' : 'PASSED'}`,
    '',
    `## Project Summary`,
    '',
    `| Item | Count |`,
    `| --- | ---: |`,
    `| Connections | ${project.connections.length} |`,
    `| Tags | ${project.tags.length} |`,
    `| Screens | ${project.screens.length} |`,
    `| Symbols | ${project.symbols.length} |`,
    `| Alarms | ${project.alarms.length} |`,
    `| Trends | ${project.trends.length} |`,
    `| Recipes | ${project.recipes.length} |`,
    `| Users | ${project.users.length} |`,
    '',
    `## Validation Issues`,
    '',
    `- Errors: ${errors}`,
    `- Warnings: ${warnings}`,
    `- Info: ${infos}`,
    ''
  ];

  if (run.issues.length) {
    lines.push(`| Severity | Source | Message |`, `| --- | --- | --- |`);
    for (const issue of run.issues) {
      lines.push(`| ${escapeCell(issue.severity)} | ${escapeCell(issue.source)} | ${escapeCell(issue.message)} |`);
    }
  } else {
    lines.push(`No validation issues were reported.`);
  }

  lines.push('', `## Hardware Test Summary`, '');
  if (hardwareTests.length) {
    lines.push(`| Connection | Preset | Status | Hardware | Message |`, `| --- | --- | --- | --- | --- |`);
    for (const test of hardwareTests) {
      lines.push(`| ${escapeCell(test.connectionName)} | ${escapeCell(test.preset ?? 'none')} | ${test.status} | ${test.hardwareStatus} | ${escapeCell(test.message)} |`);
    }
    const rows = hardwareTests.flatMap((test) => test.hardwareResults ?? []);
    if (rows.length) {
      lines.push('', `### Hardware Read/Write Evidence`, '');
      lines.push(`| Connection | Protocol | Address | Type | Status | Value | Note |`, `| --- | --- | --- | --- | --- | ---: | --- |`);
      for (const row of rows) {
        lines.push(`| ${escapeCell(row.connectionId)} | ${row.protocol} | ${escapeCell(row.address)} | ${escapeCell(row.dataFormat ?? '')} | ${row.status} | ${escapeCell(String(row.value ?? ''))} | ${escapeCell(row.skippedReason ?? row.message ?? '')} |`);
      }
    }
  } else {
    lines.push(`No hardware tests were executed for this run.`);
  }

  lines.push('', `## Evidence Notes`, '');
  lines.push(`- Visual checks: ${run.visualChecks.length}`);
  lines.push(`- Acceptance tests: ${run.acceptanceTests.length}`);
  if (run.part11Scope?.length) lines.push(`- Part 11 runtime scope: ${run.part11Scope.join(', ')}`);
  if (run.annex11Scope?.length) lines.push(`- Annex 11 evidence scope: ${run.annex11Scope.join(', ')}`);
  lines.push(`- ALCOA+ mapping: attributable, legible, contemporaneous, original/true copy, accurate, complete, consistent, enduring, available.`);
  lines.push(`- Product claim: Oryx supports validated use; legal compliance depends on site SOPs, training, predicate-rule assessment, and executed validation.`);
  lines.push(`- Evidence file is a human-readable copy; the .oryx project remains the source electronic project record.`);

  return `${lines.join('\n')}\n`;
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}
