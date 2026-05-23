import JSZip from 'jszip';
import type { StudioProject } from '../shared/types';
import { migrateProject } from './projectMigration';

export async function packProject(project: StudioProject): Promise<Buffer> {
  const zip = new JSZip();
  const studioResources = project.studioResources.map(({ dataUrl, ...resource }) => resource);
  zip.file('manifest.json', JSON.stringify(project.manifest, null, 2));
  zip.file('connections.json', JSON.stringify(project.connections, null, 2));
  zip.file('tagGroups.json', JSON.stringify(project.tagGroups, null, 2));
  zip.file('tagUdts.json', JSON.stringify(project.tagUdts, null, 2));
  zip.file('tags.json', JSON.stringify(project.tags, null, 2));
  zip.file('symbols.json', JSON.stringify(project.symbols, null, 2));
  zip.file('templates.json', JSON.stringify(project.templates, null, 2));
  zip.file('alarms.json', JSON.stringify(project.alarms, null, 2));
  zip.file('trends.json', JSON.stringify(project.trends, null, 2));
  zip.file('users.json', JSON.stringify(project.users, null, 2));
  zip.file('runtimeProfiles.json', JSON.stringify(project.runtimeProfiles, null, 2));
  zip.file('deploymentProfiles.json', JSON.stringify(project.deploymentProfiles, null, 2));
  zip.file('studioResources.json', JSON.stringify(studioResources, null, 2));
  zip.file('scripts.json', JSON.stringify(project.scripts, null, 2));
  zip.file('recipes.json', JSON.stringify(project.recipes, null, 2));
  zip.file('reports.json', JSON.stringify(project.reports, null, 2));
  zip.file('localizationTables.json', JSON.stringify(project.localizationTables, null, 2));
  zip.file('dockLayout.json', JSON.stringify(project.dockLayout, null, 2));
  zip.file('shortcuts.json', JSON.stringify(project.shortcuts, null, 2));
  zip.file('validationRuns.json', JSON.stringify(project.validationRuns, null, 2));
  const screens = zip.folder('screens');
  for (const screen of project.screens) {
    screens?.file(`${screen.id}.json`, JSON.stringify(screen, null, 2));
  }
  const resources = zip.folder('resources');
  for (const resource of project.studioResources) {
    const payload = dataUrlPayload(resource.dataUrl);
    if (payload) resources?.file(resource.path.replace(/^resources[\\/]/, ''), payload);
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export async function unpackProject(buffer: Buffer): Promise<StudioProject> {
  const zip = await JSZip.loadAsync(buffer);
  const manifest = JSON.parse(await requiredFile(zip, 'manifest.json').async('string'));
  const connections = JSON.parse(await requiredFile(zip, 'connections.json').async('string'));
  const tagGroups = await optionalJson(zip, 'tagGroups.json', []);
  const tagUdts = await optionalJson(zip, 'tagUdts.json', []);
  const tags = JSON.parse(await requiredFile(zip, 'tags.json').async('string'));
  const symbols = await optionalJson(zip, 'symbols.json', []);
  const templates = await optionalJson(zip, 'templates.json', []);
  const alarms = JSON.parse(await requiredFile(zip, 'alarms.json').async('string'));
  const trends = JSON.parse(await requiredFile(zip, 'trends.json').async('string'));
  const users = await optionalJson(zip, 'users.json', []);
  const runtimeProfiles = await optionalJson(zip, 'runtimeProfiles.json', []);
  const deploymentProfiles = await optionalJson(zip, 'deploymentProfiles.json', []);
  const studioResources = await readStudioResources(zip);
  const scripts = await optionalJson(zip, 'scripts.json', []);
  const recipes = await optionalJson(zip, 'recipes.json', []);
  const reports = await optionalJson(zip, 'reports.json', []);
  const localizationTables = await optionalJson(zip, 'localizationTables.json', []);
  const dockLayout = await optionalJson(zip, 'dockLayout.json', undefined);
  const shortcuts = await optionalJson(zip, 'shortcuts.json', []);
  const validationRuns = await optionalJson(zip, 'validationRuns.json', []);
  const screens = await Promise.all(
    Object.values(zip.files)
      .filter((file) => file.name.startsWith('screens/') && file.name.endsWith('.json') && !file.dir)
      .map(async (file) => JSON.parse(await file.async('string')))
  );
  return migrateProject({
    manifest,
    connections,
    tagGroups,
    tagUdts,
    tags,
    screens,
    symbols,
    templates,
    alarms,
    trends,
    users,
    runtimeProfiles,
    deploymentProfiles,
    studioResources,
    scripts,
    recipes,
    reports,
    localizationTables,
    dockLayout,
    shortcuts,
    validationRuns,
    resources: []
  });
}

function requiredFile(zip: JSZip, name: string) {
  const file = zip.file(name);
  if (!file) throw new Error(`Invalid .oryx project: missing ${name}`);
  return file;
}

async function optionalJson<T>(zip: JSZip, name: string, fallback: T): Promise<T> {
  const file = zip.file(name);
  return file ? JSON.parse(await file.async('string')) : fallback;
}

async function readStudioResources(zip: JSZip): Promise<StudioProject['studioResources']> {
  const resources = await optionalJson<StudioProject['studioResources']>(zip, 'studioResources.json', []);
  return Promise.all(resources.map(async (resource) => {
    if (resource.dataUrl || !resource.mimeType) return resource;
    const normalizedPath = resource.path.replace(/\\/g, '/');
    const file = zip.file(normalizedPath) ?? zip.file(`resources/${normalizedPath.replace(/^resources\//, '')}`);
    if (!file) return resource;
    const base64 = await file.async('base64');
    return { ...resource, dataUrl: `data:${resource.mimeType};base64,${base64}` };
  }));
}

function dataUrlPayload(dataUrl?: string): Buffer | undefined {
  if (!dataUrl) return undefined;
  const match = /^data:[^;]+;base64,(.+)$/s.exec(dataUrl);
  return match ? Buffer.from(match[1], 'base64') : undefined;
}
