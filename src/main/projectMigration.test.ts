import { describe, expect, it } from 'vitest';
import { migrateProject } from './projectMigration';

describe('project migration', () => {
  it('upgrades legacy projects to schema v3 defaults', () => {
    const project = migrateProject({
      manifest: { id: 'legacy', name: 'Legacy', version: '1', schemaVersion: 1, createdAt: 0, updatedAt: 0 },
      connections: [],
      tags: [],
      screens: [],
      alarms: [],
      trends: [],
      resources: []
    });

    expect(project.manifest.schemaVersion).toBe(3);
    expect(project.symbols.length).toBeGreaterThan(0);
    expect(project.templates.length).toBeGreaterThan(0);
    expect(project.dockLayout.panels.length).toBeGreaterThan(0);
  });
});
