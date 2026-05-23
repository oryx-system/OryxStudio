import type { StudioProject } from '../shared/types';
import { defaultDataFormat } from '../shared/address';
import { createSampleProject } from './sampleProject';

export function migrateProject(project: Partial<StudioProject>): StudioProject {
  const sample = createSampleProject();
  const manifest = {
    ...sample.manifest,
    ...project.manifest,
    schemaVersion: Math.max(3, project.manifest?.schemaVersion ?? 1)
  };
  return {
    manifest,
    connections: (project.connections ?? sample.connections).map((connection) => ({
      ...connection,
      preset: connection.preset ?? (connection.type === 'simulated' ? 'generic-modbus' : undefined)
    })),
    tagGroups: project.tagGroups ?? sample.tagGroups,
    tagUdts: project.tagUdts ?? sample.tagUdts,
    tags: (project.tags ?? sample.tags).map((tag) => ({
      ...tag,
      dataFormat: tag.dataFormat ?? defaultDataFormat(tag.type),
      wordOrder: tag.wordOrder ?? 'low-high',
      quality: tag.quality ?? 'good',
      diagnostic: tag.diagnostic ?? ''
    })),
    screens: (project.screens ?? sample.screens).map((screen) => ({ ...screen, screenType: screen.screenType ?? 'base' })),
    symbols: project.symbols ?? sample.symbols,
    templates: project.templates ?? sample.templates,
    alarms: (project.alarms ?? sample.alarms).map((alarm) => ({ ...alarm, ackRequired: alarm.ackRequired ?? true })),
    trends: project.trends ?? sample.trends,
    users: project.users?.length ? project.users : sample.users,
    runtimeProfiles: project.runtimeProfiles?.length ? project.runtimeProfiles : sample.runtimeProfiles,
    deploymentProfiles: project.deploymentProfiles?.length ? project.deploymentProfiles : sample.deploymentProfiles,
    studioResources: project.studioResources ?? sample.studioResources,
    scripts: project.scripts ?? sample.scripts,
    recipes: project.recipes ?? sample.recipes,
    reports: project.reports ?? sample.reports,
    localizationTables: project.localizationTables ?? sample.localizationTables,
    dockLayout: project.dockLayout ?? sample.dockLayout,
    shortcuts: project.shortcuts ?? sample.shortcuts,
    validationRuns: project.validationRuns ?? sample.validationRuns,
    resources: project.resources ?? []
  };
}
