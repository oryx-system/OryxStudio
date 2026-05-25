import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { BrowserWindow, dialog } from 'electron';
import { defaultDataFormat, validateAddress } from '../shared/address';
import { applyAnimationPreset, createWizardElements, defaultEditorPreference, suggestObjectsForTags, animationPresets } from '../shared/authoring';
import { withDirectAddressTags } from '../shared/bindingRefs';
import { studioCommands } from '../shared/commands';
import { evaluateAlarm, normalizeWriteValue, screenSummary, simulateTagValue, validateProject } from '../shared/domain';
import { applyTemplate, instantiateSymbol } from '../shared/symbols';
import { buildValidationEvidence } from '../shared/validationEvidence';
import { withLibraryDefaults } from '../shared/symbolLibraryDefaults';
import { defaultEditorLibraryPreference, vectorPreviewForSymbolId } from '../shared/vectorSymbols';
import type { AlarmEvent, AnimationPreset, Command, ConnectionTestResult, DockLayout, DriverConnection, DriverStatus, DriverType, EditorLibraryPreference, EditorPreference, HardwareTestResult, HistoryPoint, HmiElement, HmiScreen, NewProjectOptions, ScreenType, ScriptDefinition, StudioProject, StudioResource, StudioTag, SymbolDefinition, SymbolFavorite, SymbolPreviewMetadata, SymbolWizardRequest, TagDataFormat, TagDropSuggestion, TagGroup, ValidationRun, WordOrder } from '../shared/types';
import type { Driver } from './drivers/driver';
import { createDriver } from './drivers/driverFactory';
import { packProject, unpackProject } from './projectPackage';
import { createPurifiedWaterProject } from './purifiedWaterProject';
import { createSampleProject } from './sampleProject';

type LsXgkConnectionProfile = {
  enabled?: boolean;
  protocol?: DriverType;
  settings?: Record<string, string | number | boolean>;
  readAddress?: string;
  readDataFormat?: TagDataFormat;
  wordOrder?: WordOrder;
  writeAddress?: string;
  writeValue?: number | string;
  safeWriteAddress?: string;
  safeWriteValue?: number | string;
  allowWrite?: boolean;
};

type LsXgkTestProfile = LsXgkConnectionProfile & {
  connections?: Record<string, LsXgkConnectionProfile>;
};

export class StudioService {
  private project: StudioProject = createSampleProject();
  private filePath?: string;
  private previewTimer?: NodeJS.Timeout;
  private previewDrivers = new Map<string, Driver>();
  private previewScanBusy = false;
  private phase = 0;
  private status: DriverStatus = 'stopped';
  private history: HistoryPoint[] = [];
  private alarmEvents: AlarmEvent[] = [];
  private lastHardwareTests: ConnectionTestResult[] = [];
  private editorPreference: EditorPreference = { ...defaultEditorPreference };

  current(): StudioProject {
    this.project = withLibraryDefaults(this.project);
    return this.project;
  }

  newProject(options?: NewProjectOptions): StudioProject {
    void this.stopPreview();
    this.filePath = undefined;
    this.history = [];
    this.alarmEvents = [];
    this.project = createBlankProject(options);
    return this.emitProject();
  }

  async openProject(): Promise<{ project: StudioProject; filePath?: string } | undefined> {
    await this.stopPreview();
    const result = await dialog.showOpenDialog({ filters: [{ name: 'Oryx Project', extensions: ['oryx'] }], properties: ['openFile'] });
    if (result.canceled || !result.filePaths[0]) return undefined;
    const buffer = await fs.readFile(result.filePaths[0]);
    this.project = await unpackProject(buffer);
    this.filePath = result.filePaths[0];
    this.history = [];
    this.alarmEvents = [];
    return { project: this.emitProject(), filePath: this.filePath };
  }

  async saveProject(): Promise<{ project: StudioProject; filePath?: string }> {
    if (!this.filePath) {
      const saveAs = await this.saveProjectAs();
      if (!saveAs) return { project: this.project };
      return saveAs;
    }
    await this.writeProject(this.filePath);
    return { project: this.emitProject(), filePath: this.filePath };
  }

  async saveProjectAs(): Promise<{ project: StudioProject; filePath?: string } | undefined> {
    const result = await dialog.showSaveDialog({
      defaultPath: `${this.project.manifest.name.replace(/[^a-z0-9-_ ]/gi, '')}.oryx`,
      filters: [{ name: 'Oryx Project', extensions: ['oryx'] }]
    });
    if (result.canceled || !result.filePath) return undefined;
    this.filePath = result.filePath.endsWith('.oryx') ? result.filePath : `${result.filePath}.oryx`;
    await this.writeProject(this.filePath);
    return { project: this.emitProject(), filePath: this.filePath };
  }

  saveConnections(connections: DriverConnection[]): StudioProject {
    this.project = touch({ ...this.project, connections });
    return this.emitProject();
  }

  saveTags(tags: StudioTag[]): StudioProject {
    this.project = touch({ ...this.project, tags });
    return this.emitProject();
  }

  saveTagGroups(tagGroups: TagGroup[]): StudioProject {
    const validGroupIds = new Set(tagGroups.map((group) => group.id));
    this.project = touch({
      ...this.project,
      tagGroups,
      tags: this.project.tags.map((tag) => (tag.groupId && !validGroupIds.has(tag.groupId) ? { ...tag, groupId: undefined } : tag))
    });
    return this.emitProject();
  }

  saveScreen(screen: HmiScreen): StudioProject {
    const nextScreen = { ...screen, updatedAt: Date.now() };
    this.project = touch({
      ...this.project,
      screens: this.project.screens.map((item) => (item.id === screen.id ? nextScreen : item))
    });
    return this.emitProject();
  }

  saveAlarmRules(alarms: StudioProject['alarms']): StudioProject {
    this.project = touch({ ...this.project, alarms });
    return this.emitProject();
  }

  saveTrends(trends: StudioProject['trends']): StudioProject {
    this.project = touch({ ...this.project, trends });
    return this.emitProject();
  }

  saveRecipes(recipes: StudioProject['recipes']): StudioProject {
    this.project = touch({ ...this.project, recipes });
    return this.emitProject();
  }

  saveResources(studioResources: StudioProject['studioResources']): StudioProject {
    this.project = touch({ ...this.project, studioResources });
    return this.emitProject();
  }

  saveScripts(scripts: ScriptDefinition[]): StudioProject {
    this.project = touch({
      ...this.project,
      scripts: scripts.map((script) => ({
        ...script,
        language: 'javascript',
        timeoutMs: Math.max(50, Math.min(1000, Number(script.timeoutMs) || 250)),
        updatedAt: Date.now()
      }))
    });
    return this.emitProject();
  }

  async importResourceFile(): Promise<StudioProject | undefined> {
    const result = await dialog.showOpenDialog({
      title: '이미지 리소스 가져오기',
      filters: [{ name: 'Image files', extensions: ['png', 'jpg', 'jpeg', 'bmp', 'svg'] }],
      properties: ['openFile', 'multiSelections']
    });
    if (result.canceled || result.filePaths.length === 0) return undefined;

    const imported = await Promise.all(result.filePaths.map((filePath) => this.readResourceFile(filePath)));
    this.project = touch({ ...this.project, studioResources: [...this.project.studioResources, ...imported] });
    return this.emitProject();
  }

  saveUsers(users: StudioProject['users']): StudioProject {
    this.project = touch({ ...this.project, users });
    return this.emitProject();
  }

  getDockLayout(): DockLayout {
    return this.project.dockLayout;
  }

  saveDockLayout(layout: DockLayout): DockLayout {
    this.project = touch({ ...this.project, dockLayout: { ...layout, updatedAt: Date.now() } });
    this.emitProject();
    return this.project.dockLayout;
  }

  resetDockLayout(): DockLayout {
    this.project = touch({ ...this.project, dockLayout: createSampleProject().dockLayout });
    this.emitProject();
    return this.project.dockLayout;
  }

  listCommands(): Command[] {
    return studioCommands;
  }

  executeCommand(commandId: string): boolean {
    return studioCommands.some((command) => command.id === commandId && command.enabled);
  }

  globalSearch(query: string): Array<{ type: string; id: string; label: string; detail: string }> {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    const contains = (value: string) => value.toLowerCase().includes(normalized);
    return [
      ...this.project.tags
        .filter((tag) => contains(`${tag.name} ${tag.address} ${tag.unit}`))
        .map((tag) => ({ type: 'tag', id: tag.id, label: tag.name, detail: tag.address })),
      ...this.project.screens
        .filter((screen) => contains(screen.name))
        .map((screen) => ({ type: 'screen', id: screen.id, label: screen.name, detail: screen.screenType ?? 'base' })),
      ...this.project.screens.flatMap((screen) =>
        screen.elements
          .filter((element) => contains(`${screen.name} ${element.label} ${element.kind} ${element.tagName ?? ''}`))
          .map((element) => ({ type: 'object', id: element.id, label: element.label, detail: `${screen.name} / ${element.kind}` }))
      ),
      ...this.project.symbols
        .filter((symbol) => contains(`${symbol.name} ${symbol.category}`))
        .map((symbol) => ({ type: 'symbol', id: symbol.id, label: symbol.name, detail: symbol.category })),
      ...this.project.recipes
        .filter((recipe) => contains(`${recipe.name} ${recipe.description ?? ''} ${recipe.tagNames.join(' ')}`))
        .map((recipe) => ({ type: 'recipe', id: recipe.id, label: recipe.name, detail: recipe.tagNames.join(', ') })),
      ...this.project.studioResources
        .filter((resource) => contains(`${resource.name} ${resource.path} ${resource.type}`))
        .map((resource) => ({ type: 'resource', id: resource.id, label: resource.name, detail: resource.path })),
      ...(this.project.scripts ?? [])
        .filter((script) => contains(`${script.name} ${script.description ?? ''} ${script.scope} ${script.trigger}`))
        .map((script) => ({ type: 'script', id: script.id, label: script.name, detail: `${script.scope} / ${script.trigger}` })),
      ...this.project.users
        .filter((user) => contains(`${user.username} ${user.displayName} ${user.role}`))
        .map((user) => ({ type: 'user', id: user.id, label: user.username, detail: user.role }))
    ].slice(0, 100);
  }

  getEditorPreference(): EditorPreference {
    return { ...this.editorPreference };
  }

  saveEditorPreference(preferences: EditorPreference): EditorPreference {
    this.editorPreference = {
      ...defaultEditorPreference,
      ...preferences,
      snapGrid: preferences.snapGrid <= 1 ? 1 : preferences.snapGrid
    };
    return this.getEditorPreference();
  }

  getEditorLibraryPreference(): EditorLibraryPreference {
    return {
      ...defaultEditorLibraryPreference,
      ...this.project.editorLibraryPreference,
      favoriteSymbolIds: this.project.editorLibraryPreference?.favoriteSymbolIds ?? this.project.symbolFavorites?.map((favorite) => favorite.symbolId) ?? defaultEditorLibraryPreference.favoriteSymbolIds,
      recentSymbolIds: this.project.editorLibraryPreference?.recentSymbolIds ?? defaultEditorLibraryPreference.recentSymbolIds
    };
  }

  saveEditorLibraryPreference(preferences: EditorLibraryPreference): EditorLibraryPreference {
    const nextPreference: EditorLibraryPreference = {
      ...defaultEditorLibraryPreference,
      ...preferences,
      favoriteSymbolIds: dedupe(preferences.favoriteSymbolIds).slice(0, 50),
      recentSymbolIds: dedupe(preferences.recentSymbolIds).slice(0, 25),
      updatedAt: Date.now()
    };
    this.project = touch({
      ...withLibraryDefaults(this.project),
      editorLibraryPreference: nextPreference,
      symbolFavorites: nextPreference.favoriteSymbolIds.map((symbolId) => ({ symbolId, updatedAt: nextPreference.updatedAt }))
    });
    this.emitProject();
    return nextPreference;
  }

  listAnimationPresets(): AnimationPreset[] {
    return animationPresets;
  }

  applyAnimationPresetToElement(element: HmiElement, presetId: string, tagName?: string): HmiElement {
    return applyAnimationPreset(element, presetId, tagName);
  }

  suggestObjects(tagNames: string[]): TagDropSuggestion[] {
    const requested = new Set(tagNames);
    const tags = this.project.tags.filter((tag) => requested.has(tag.name));
    return suggestObjectsForTags(tags);
  }

  createScreen(name: string, screenType: ScreenType): StudioProject {
    const now = Date.now();
    const screen: HmiScreen = {
      id: uniqueId('screen'),
      name,
      screenType,
      width: 1280,
      height: 720,
      backgroundColor: '#f7fafc',
      layers: ['Default'],
      popupOptions: screenType === 'popup' ? { modal: true, width: 640, height: 420, closeOnOutsideClick: true } : undefined,
      elements: [],
      updatedAt: now
    };
    this.project = touch({ ...this.project, screens: [...this.project.screens, screen] });
    return this.emitProject();
  }

  duplicateScreen(screenId: string): StudioProject {
    const screen = this.getScreen(screenId);
    const now = Date.now();
    const copy: HmiScreen = {
      ...screen,
      id: uniqueId('screen'),
      name: `${screen.name} Copy`,
      elements: screen.elements.map((element) => ({ ...element, id: uniqueId(element.id) })),
      updatedAt: now
    };
    this.project = touch({ ...this.project, screens: [...this.project.screens, copy] });
    return this.emitProject();
  }

  renameScreen(screenId: string, name: string): StudioProject {
    const nextName = name.trim();
    if (!nextName) throw new Error('Screen name is required.');
    this.project = touch({
      ...this.project,
      screens: this.project.screens.map((screen) => (screen.id === screenId ? { ...screen, name: nextName, updatedAt: Date.now() } : screen))
    });
    return this.emitProject();
  }

  deleteScreen(screenId: string): StudioProject {
    if (this.project.screens.length <= 1) throw new Error('At least one screen is required.');
    const exists = this.project.screens.some((screen) => screen.id === screenId);
    if (!exists) throw new Error(`Unknown screen: ${screenId}`);
    const remaining = this.project.screens.filter((screen) => screen.id !== screenId);
    const fallbackScreenId = remaining[0].id;
    this.project = touch({
      ...this.project,
      screens: remaining.map((screen) => ({
        ...screen,
        masterScreenId: screen.masterScreenId === screenId ? undefined : screen.masterScreenId,
        frameRefs: screen.frameRefs?.filter((frame) => frame.screenId !== screenId && frame.frameId !== screenId),
        elements: screen.elements.map((element) => ({
          ...element,
          targetScreenId: element.targetScreenId === screenId ? undefined : element.targetScreenId,
          rules: element.rules?.map((rule) => ({
            ...rule,
            actions: rule.actions.map((action) => (action.targetScreenId === screenId ? { ...action, targetScreenId: fallbackScreenId } : action))
          }))
        }))
      })),
      runtimeProfiles: this.project.runtimeProfiles.map((profile) =>
        profile.startScreenId === screenId ? { ...profile, startScreenId: fallbackScreenId } : profile
      )
    });
    return this.emitProject();
  }

  setScreenType(screenId: string, screenType: ScreenType): StudioProject {
    this.project = touch({
      ...this.project,
      screens: this.project.screens.map((screen) =>
        screen.id === screenId
          ? {
              ...screen,
              screenType,
              popupOptions: screenType === 'popup' ? (screen.popupOptions ?? { modal: true, width: 640, height: 420, closeOnOutsideClick: true }) : screen.popupOptions,
              updatedAt: Date.now()
            }
          : screen
      )
    });
    return this.emitProject();
  }

  saveSymbols(symbols: SymbolDefinition[]): StudioProject {
    this.project = touch({ ...this.project, symbols });
    return this.emitProject();
  }

  listSymbolFavorites(): SymbolFavorite[] {
    return withLibraryDefaults(this.project).symbolFavorites ?? [];
  }

  saveSymbolFavorites(favorites: SymbolFavorite[]): StudioProject {
    const now = Date.now();
    const normalized = dedupe(favorites.map((favorite) => favorite.symbolId)).map((symbolId) => ({ symbolId, updatedAt: now }));
    const preference = this.getEditorLibraryPreference();
    this.project = touch({
      ...withLibraryDefaults(this.project),
      symbolFavorites: normalized,
      editorLibraryPreference: { ...preference, favoriteSymbolIds: normalized.map((favorite) => favorite.symbolId), updatedAt: now }
    });
    return this.emitProject();
  }

  renderSymbolPreview(symbolId: string): SymbolPreviewMetadata | undefined {
    const direct = vectorPreviewForSymbolId(symbolId);
    if (direct) return direct;
    const symbol = this.project.symbols.find((item) => item.id === symbolId);
    const element = symbol?.elements[0];
    return element
      ? {
          thumbnailKind: element.kind,
          category: 'user',
          isVector: true,
          searchTerms: [symbol.name, symbol.category, element.kind],
          notes: '프로젝트 심볼 인스턴스와 동일한 벡터 렌더러로 생성됩니다.'
        }
      : undefined;
  }

  createSymbolInstance(symbolId: string, screenId: string, tagPrefix = 'PUMP101'): StudioProject {
    const symbol = this.project.symbols.find((item) => item.id === symbolId);
    if (!symbol) throw new Error(`Unknown symbol: ${symbolId}`);
    this.project = touch({
      ...this.project,
      screens: this.project.screens.map((screen) =>
        screen.id === screenId ? { ...screen, elements: [...screen.elements, ...instantiateSymbol(symbol, tagPrefix, 120, 120)], updatedAt: Date.now() } : screen
      )
    });
    return this.emitProject();
  }

  createSymbolFromSelection(screenId: string, elementIds: string[], name: string): StudioProject {
    const screen = this.getScreen(screenId);
    const selected = screen.elements.filter((element) => elementIds.includes(element.id));
    if (selected.length === 0) throw new Error('No selected objects to save as a symbol.');
    const left = Math.min(...selected.map((element) => element.x));
    const top = Math.min(...selected.map((element) => element.y));
    const right = Math.max(...selected.map((element) => element.x + element.width));
    const bottom = Math.max(...selected.map((element) => element.y + element.height));
    const symbol: SymbolDefinition = {
      id: uniqueId('symbol'),
      name: name.trim() || `Symbol ${this.project.symbols.length + 1}`,
      category: 'User Symbols',
      description: `${screen.name} 화면에서 저장한 사용자 심볼입니다.`,
      width: Math.round(right - left),
      height: Math.round(bottom - top),
      elements: selected.map((element) => ({
        ...element,
        id: uniqueId(element.kind),
        x: Math.round(element.x - left),
        y: Math.round(element.y - top)
      })),
      defaultTagPrefix: inferTagPrefix(selected),
      variables: inferSymbolVariables(selected),
      updatedAt: Date.now()
    };
    this.project = touch({ ...this.project, symbols: [...this.project.symbols, symbol] });
    return this.emitProject();
  }

  createWizardInstance(request: SymbolWizardRequest): StudioProject {
    const elements = createWizardElements(request);
    const presets = new Map<HmiElement['kind'], string>([
      ['pump', 'pump-run'],
      ['motor', 'pump-run'],
      ['centrifugalPump', 'pump-run'],
      ['verticalPump', 'pump-run'],
      ['compressor', 'pump-run'],
      ['blower', 'pump-run'],
      ['fan', 'pump-run'],
      ['conveyor', 'pump-run'],
      ['robotArm', 'pump-run'],
      ['tank', 'tank-level'],
      ['mixer', 'tank-level'],
      ['reactor', 'tank-level'],
      ['silo', 'tank-level'],
      ['separator', 'tank-level'],
      ['flowMeter', 'tank-level'],
      ['valve', 'valve-open'],
      ['actuator', 'valve-open'],
      ['lamp', 'lamp-blink']
    ]);
    const withPresets = elements.map((element) => {
      const presetId = presets.get(element.kind);
      return presetId ? applyAnimationPreset(element, presetId, element.bindings?.stateTag ?? element.bindings?.valueTag ?? element.tagName) : element;
    });
    this.project = touch({
      ...this.project,
      screens: this.project.screens.map((screen) =>
        screen.id === request.screenId ? { ...screen, elements: [...screen.elements, ...withPresets], updatedAt: Date.now() } : screen
      )
    });
    return this.emitProject();
  }

  applyTemplate(templateId: string, screenId: string, tagPrefix = 'PUMP101'): StudioProject {
    const template = this.project.templates.find((item) => item.id === templateId);
    if (!template) throw new Error(`Unknown template: ${templateId}`);
    this.project = touch({
      ...this.project,
      screens: this.project.screens.map((screen) =>
        screen.id === screenId
          ? { ...screen, screenType: template.screenType, width: template.width, height: template.height, elements: [...screen.elements, ...applyTemplate(template, tagPrefix)], updatedAt: Date.now() }
          : screen
      )
    });
    return this.emitProject();
  }

  importTagsCsv(csv: string): StudioProject {
    const rows = csv.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const [, ...body] = rows;
    const now = Date.now();
    const imported = body.map((line, index) => {
      const [name, type = 'number', address = `%MW${index}`, connectionId = this.project.connections[0]?.id ?? 'conn-sim', writable = 'false', dataFormat] = line.split(',').map((cell) => cell.trim());
      const tagType = type === 'boolean' || type === 'string' ? type : 'number';
      return {
        id: `tag-import-${now}-${index}`,
        name,
        type: tagType,
        dataFormat: (dataFormat || defaultDataFormat(tagType)) as StudioTag['dataFormat'],
        wordOrder: 'low-high' as const,
        connectionId,
        address,
        scanCycleMs: 750,
        readable: true,
        writable: writable.toLowerCase() === 'true',
        initialValue: 0,
        value: 0,
        quality: 'good' as const,
        diagnostic: '',
        unit: '',
        min: 0,
        max: 100,
        simulator: 'manual',
        updatedAt: now
      } satisfies StudioTag;
    });
    this.project = touch({ ...this.project, tags: [...this.project.tags, ...imported] });
    return this.emitProject();
  }

  exportTagsCsv(): string {
    return ['name,type,address,connectionId,writable,dataFormat,wordOrder', ...this.project.tags.map((tag) => [tag.name, tag.type, tag.address, tag.connectionId, String(tag.writable), tag.dataFormat ?? defaultDataFormat(tag.type), tag.wordOrder ?? 'low-high'].join(','))].join('\n');
  }

  validateTagAddress(address: string, connectionId?: string) {
    const connection = this.project.connections.find((item) => item.id === connectionId) ?? this.project.connections[0];
    return validateAddress(address, connection?.preset, 'number');
  }

  runValidation(): ValidationRun {
    const now = Date.now();
    const run: ValidationRun = {
      id: `validation-${now}`,
      startedAt: now,
      completedAt: now,
      issues: this.validate(),
      acceptanceTests: [],
      visualChecks: [],
      hardwareTests: this.lastHardwareTests,
      projectTemplate: detectProjectTemplate(this.project),
      runtimeMode: 'studio',
      hardwareStatus: summarizeHardwareStatus(this.lastHardwareTests),
      part11Scope: ['runtime start/stop', 'tag write', 'alarm ack', 'recipe apply', 'records export', 'tamper report'],
      annex11Scope: ['backup create/verify', 'audit trail review', 'periodic review report', 'restore evidence']
    };
    this.project = touch({ ...this.project, validationRuns: [run, ...this.project.validationRuns].slice(0, 20) });
    this.emitProject();
    return run;
  }

  async exportValidationEvidence(): Promise<string> {
    const run = this.project.validationRuns[0] ?? this.runValidation();
    const outputDir = path.join(process.cwd(), 'artifacts', 'validation');
    await fs.mkdir(outputDir, { recursive: true });
    const baseName = `${run.id}-${new Date(run.completedAt).toISOString().replace(/[:.]/g, '-')}`;
    const markdownPath = path.join(outputDir, `${baseName}.md`);
    const jsonPath = path.join(outputDir, `${baseName}.json`);
    const hardwareTests = run.hardwareTests ?? this.lastHardwareTests;
    await fs.writeFile(markdownPath, buildValidationEvidence(this.project, run, hardwareTests), 'utf8');
    await fs.writeFile(jsonPath, JSON.stringify({ project: this.project.manifest, run: { ...run, hardwareTests }, generatedAt: Date.now() }, null, 2), 'utf8');
    const nextRun = { ...run, evidencePath: markdownPath, hardwareTests };
    this.project = touch({
      ...this.project,
      validationRuns: this.project.validationRuns.map((item) => (item.id === run.id ? nextRun : item))
    });
    this.emitProject();
    return markdownPath;
  }

  async createDeploymentBundle(profileId: string): Promise<{ filePath: string; profileId: string } | undefined> {
    const profile = this.project.deploymentProfiles.find((item) => item.id === profileId);
    if (!profile) throw new Error(`Unknown deployment profile: ${profileId}`);
    const result = await dialog.showSaveDialog({
      defaultPath: profile.outputName,
      filters: [{ name: 'Oryx Runtime Bundle', extensions: ['oryxrt'] }]
    });
    if (result.canceled || !result.filePath) return undefined;
    const filePath = result.filePath.endsWith('.oryxrt') ? result.filePath : `${result.filePath}.oryxrt`;
    await fs.writeFile(filePath, await packProject(this.project));
    return { filePath, profileId };
  }

  async writeTag(name: string, value: number | string): Promise<StudioTag> {
    const tag = this.project.tags.find((item) => item.name === name);
    if (!tag) throw new Error(`Unknown tag: ${name}`);
    if (!tag.writable) throw new Error(`Tag is read-only: ${name}`);
    const nextValue = normalizeWriteValue(tag.type, value, tag.min, tag.max);
    const connection = this.project.connections.find((item) => item.id === tag.connectionId);
    const driver = this.previewDrivers.get(tag.connectionId);
    if (driver && connection?.type && connection.type !== 'simulated') {
      throw new Error('Studio Preview blocks direct writes to real PLC connections. Use Runtime signed write flow.');
    }
    const writeResult = driver ? await driver.write(tag, nextValue) : undefined;
    const nextTag = {
      ...tag,
      value: writeResult?.value ?? nextValue,
      quality: writeResult?.quality ?? tag.quality,
      diagnostic: writeResult?.diagnostic ?? tag.diagnostic,
      updatedAt: writeResult?.timestamp ?? Date.now()
    };
    this.project = { ...this.project, tags: this.project.tags.map((item) => (item.id === tag.id ? nextTag : item)) };
    this.emitTags();
    return nextTag;
  }

  async startPreview(): Promise<StudioProject> {
    if (this.previewTimer) return this.emitProject();
    this.project = withDirectAddressTags(this.project);
    await this.connectPreviewDrivers();
    this.status = 'running';
    this.previewTimer = setInterval(() => void this.tick(), 750);
    await this.tick();
    return this.emitProject();
  }

  async stopPreview(): Promise<StudioProject> {
    if (this.previewTimer) clearInterval(this.previewTimer);
    this.previewTimer = undefined;
    await this.disconnectPreviewDrivers();
    this.status = 'stopped';
    return this.emitProject();
  }

  previewStatus(): DriverStatus {
    return this.status;
  }

  listScreens() {
    return this.project.screens.map(screenSummary);
  }

  getScreen(id: string): HmiScreen {
    const screen = this.project.screens.find((item) => item.id === id);
    if (!screen) throw new Error(`Unknown screen: ${id}`);
    return screen;
  }

  validate() {
    return validateProject(this.project);
  }

  async testConnection(connectionId: string): Promise<ConnectionTestResult> {
    const connection = this.project.connections.find((item) => item.id === connectionId);
    if (!connection) {
      return connectionTestResult({ connectionId, connectionName: connectionId, status: 'error', hardwareStatus: 'failed', message: 'Connection not found.' });
    }
    if (connection.type === 'opc-ua') {
      return this.rememberConnectionTest(connectionTestResult({
        connectionId,
        connectionName: connection.name,
        status: 'stopped',
        hardwareStatus: 'skipped',
        preset: connection.preset,
        message: 'OPC UA is planned and disabled in v1.'
      }));
    }

    const lsProfile = await this.loadLsXgkProfile(connection);
    if (isLsXgk(connection) && !lsProfile) {
      return this.rememberConnectionTest(connectionTestResult({
        connectionId,
        connectionName: connection.name,
        status: 'stopped',
        hardwareStatus: 'skipped',
        preset: connection.preset,
        profilePath: lsXgkProfilePath(),
        message: 'LS XGK hardware profile not found. Create config/ls-xgk.test.json to run the real PLC smoke test.'
      }));
    }
    if (!connection.enabled && !lsProfile?.enabled) {
      return this.rememberConnectionTest(connectionTestResult({
        connectionId,
        connectionName: connection.name,
        status: 'stopped',
        hardwareStatus: isLsXgk(connection) ? 'skipped' : 'not-applicable',
        preset: connection.preset,
        message: 'Connection is disabled.'
      }));
    }

    const testConnection: DriverConnection = lsProfile
      ? {
          ...connection,
          type: lsProfile.protocol ?? connection.type,
          preset: lsProfile.protocol === 'xgt-tcp' ? 'ls-xgk-xgt-tcp' : connection.preset,
          enabled: true,
          settings: { ...connection.settings, ...lsProfile.settings }
        }
      : connection;
    const driver = createDriver(testConnection);
    try {
      await driver.connect();
      const hardwareResults = lsProfile ? await this.runLsXgkSmoke(driver, testConnection, lsProfile) : undefined;
      await driver.disconnect();
      return this.rememberConnectionTest(connectionTestResult({
        connectionId,
        connectionName: connection.name,
        status: 'running',
        hardwareStatus: isLsXgk(connection) ? 'passed' : 'not-applicable',
        preset: testConnection.preset,
        profilePath: lsProfile ? lsXgkProfilePath() : undefined,
        hardwareResults,
        message: isLsXgk(connection) ? `LS XGK ${testConnection.type === 'xgt-tcp' ? 'XGT Server' : 'Modbus'} smoke test passed.` : 'Connection test passed.'
      }));
    } catch (error) {
      try {
        await driver.disconnect();
      } catch {
        // Ignore cleanup failures after a connection error.
      }
      return this.rememberConnectionTest(connectionTestResult({
        connectionId,
        connectionName: connection.name,
        status: 'error',
        hardwareStatus: isLsXgk(connection) ? 'failed' : 'not-applicable',
        preset: connection.preset,
        profilePath: lsProfile ? lsXgkProfilePath() : undefined,
        message: 'Connection test failed.',
        diagnostic: error instanceof Error ? error.message : String(error)
      }));
    }
  }

  listAlarmEvents(): AlarmEvent[] {
    return this.alarmEvents.slice().sort((a, b) => b.activeAt - a.activeAt);
  }

  queryHistory(tagNames: string[], from: number, to: number): HistoryPoint[] {
    return this.history.filter((point) => tagNames.includes(point.tagName) && point.sampledAt >= from && point.sampledAt <= to);
  }

  private async tick(): Promise<void> {
    if (this.previewScanBusy) return;
    this.previewScanBusy = true;
    this.phase += 0.18;
    try {
      const pump = Boolean(this.project.tags.find((tag) => tag.name === 'PUMP_RUNNING')?.value);
      const valve = Boolean(this.project.tags.find((tag) => tag.name === 'VALVE_OPEN')?.value);
      const now = Date.now();
      const tags: StudioTag[] = [];
      for (const tag of this.project.tags) {
        const connection = this.project.connections.find((item) => item.id === tag.connectionId);
        const driver = this.previewDrivers.get(tag.connectionId);
        if (driver && tag.readable) {
          const result = await driver.read(tag);
          const nextTag = { ...tag, value: result.value, quality: result.quality, diagnostic: result.diagnostic, updatedAt: result.timestamp };
          tags.push(nextTag);
          if (typeof result.value === 'number' && result.quality === 'good') this.history.push({ tagName: tag.name, value: result.value, sampledAt: result.timestamp });
          continue;
        }
        if (connection?.type && connection.type !== 'simulated') {
          tags.push({ ...tag, quality: 'bad', diagnostic: connection.enabled ? 'Preview driver is not connected.' : 'Connection is disabled.', updatedAt: now });
          continue;
        }
        const value = simulateTagValue(tag, pump, valve, this.phase);
        const nextTag = { ...tag, value, quality: 'good' as const, diagnostic: '', updatedAt: now };
        if (typeof value === 'number') this.history.push({ tagName: tag.name, value, sampledAt: now });
        tags.push(nextTag);
      }
      this.project = { ...this.project, tags };
      this.syncAlarms(now);
      this.history = this.history.slice(-3000);
      this.emitTags();
    } finally {
      this.previewScanBusy = false;
    }
  }

  private syncAlarms(now: number): void {
    for (const alarm of this.project.alarms.filter((item) => item.enabled)) {
      const tag = this.project.tags.find((item) => item.name === alarm.tagName);
      if (!tag || typeof tag.value !== 'number') continue;
      const active = evaluateAlarm(tag.value, alarm.condition, alarm.threshold);
      const open = this.alarmEvents.find((event) => event.alarmId === alarm.id && !event.clearedAt);
      if (active && !open) {
        this.alarmEvents.push({
          id: `event-${now}-${alarm.id}`,
          alarmId: alarm.id,
          tagName: alarm.tagName,
          severity: alarm.severity,
          message: alarm.message,
          state: 'active',
          activeAt: now
        });
      }
      if (!active && open) {
        open.state = 'cleared';
        open.clearedAt = now;
      }
    }
  }

  private async writeProject(filePath: string): Promise<void> {
    this.project = touch(this.project);
    const tempPath = `${filePath}.tmp`;
    const backupPath = `${filePath}.bak`;
    await fs.writeFile(tempPath, await packProject(this.project));
    try {
      await fs.copyFile(filePath, backupPath);
    } catch {
      // First save has no backup source yet.
    }
    await fs.rename(tempPath, filePath);
  }

  private emitProject(): StudioProject {
    this.project = withLibraryDefaults(this.project);
    BrowserWindow.getAllWindows().forEach((window) => window.webContents.send('project:update', this.project));
    this.emitTags();
    return this.project;
  }

  private emitTags(): void {
    BrowserWindow.getAllWindows().forEach((window) => {
      window.webContents.send('tags:update', this.project.tags);
      window.webContents.send('alarms:update', this.listAlarmEvents());
    });
  }

  private rememberConnectionTest(result: ConnectionTestResult): ConnectionTestResult {
    this.lastHardwareTests = [result, ...this.lastHardwareTests.filter((item) => item.connectionId !== result.connectionId)].slice(0, 20);
    return result;
  }

  private async connectPreviewDrivers(): Promise<void> {
    await this.disconnectPreviewDrivers();
    for (const connection of this.project.connections.filter((item) => item.enabled)) {
      let driver: Driver;
      try {
        driver = createDriver(connection);
      } catch {
        continue;
      }
      try {
        await driver.connect();
      } catch {
        // Keep the driver registered so failed reads surface bad quality diagnostics.
      }
      this.previewDrivers.set(connection.id, driver);
    }
  }

  private async disconnectPreviewDrivers(): Promise<void> {
    const drivers = [...this.previewDrivers.values()];
    this.previewDrivers.clear();
    for (const driver of drivers) {
      try {
        await driver.disconnect();
      } catch {
        // Ignore cleanup failures during preview stop.
      }
    }
  }

  private async readResourceFile(filePath: string): Promise<StudioResource> {
    const ext = path.extname(filePath).toLowerCase();
    const mimeType = imageMimeType(ext);
    if (!mimeType) throw new Error(`Unsupported resource type: ${ext}`);
    const buffer = await fs.readFile(filePath);
    const hash = createHash('sha256').update(buffer).digest('hex');
    const name = path.basename(filePath);
    const storedName = `${hash.slice(0, 12)}-${sanitizeResourceName(name)}`;
    return {
      id: uniqueId('resource'),
      name,
      type: ext === '.svg' ? 'svg' : 'image',
      path: `resources/${storedName}`,
      originalPath: filePath,
      mimeType,
      dataUrl: `data:${mimeType};base64,${buffer.toString('base64')}`,
      size: buffer.byteLength,
      hash,
      updatedAt: Date.now()
    };
  }

  private async loadLsXgkProfile(connection: DriverConnection): Promise<LsXgkConnectionProfile | undefined> {
    if (!isLsXgk(connection)) return undefined;
    try {
      const profile = JSON.parse(await fs.readFile(lsXgkProfilePath(), 'utf8')) as LsXgkTestProfile;
      return profile.connections?.[connection.id] ?? profile;
    } catch (error) {
      const code = typeof error === 'object' && error && 'code' in error ? String((error as NodeJS.ErrnoException).code) : '';
      if (code === 'ENOENT') return undefined;
      throw error;
    }
  }

  private async runLsXgkSmoke(driver: ReturnType<typeof createDriver>, connection: DriverConnection, profile: LsXgkConnectionProfile): Promise<HardwareTestResult[]> {
    const baseTag = this.project.tags.find((tag) => tag.connectionId === connection.id && tag.type !== 'string')
      ?? this.project.tags.find((tag) => tag.type === 'number');
    const results: HardwareTestResult[] = [];
    const readTag: StudioTag = {
      ...(baseTag ?? smokeTag(connection.id)),
      id: 'ls-xgk-smoke-read',
      name: 'LS_XGK_SMOKE_READ',
      type: 'number',
      dataFormat: profile.readDataFormat ?? (String(profile.readAddress ?? '').toUpperCase().includes('REAL') ? 'real32' : undefined),
      wordOrder: profile.wordOrder ?? (connection.type === 'xgt-tcp' ? 'low-high' : undefined),
      connectionId: connection.id,
      address: profile.readAddress ?? (connection.type === 'xgt-tcp' ? 'D00000' : 'HR 0'),
      writable: false
    };
    const read = await driver.read(readTag);
    if (read.quality !== 'good') throw new Error(read.diagnostic ?? 'LS XGK smoke read failed.');
    results.push({
      connectionId: connection.id,
      protocol: connection.type,
      address: readTag.address,
      dataFormat: readTag.dataFormat,
      value: read.value,
      status: 'passed',
      timestamp: Date.now()
    });

    const safeWriteAddress = profile.safeWriteAddress ?? (profile.allowWrite === true ? profile.writeAddress : undefined);
    if (safeWriteAddress) {
      const writeTag: StudioTag = { ...readTag, id: 'ls-xgk-smoke-write', name: 'LS_XGK_SMOKE_WRITE', address: safeWriteAddress, writable: true };
      const write = await driver.write(writeTag, profile.safeWriteValue ?? profile.writeValue ?? read.value);
      if (write.quality !== 'good') throw new Error(write.diagnostic ?? 'LS XGK smoke write failed.');
      results.push({
        connectionId: connection.id,
        protocol: connection.type,
        address: safeWriteAddress,
        dataFormat: writeTag.dataFormat,
        value: write.value,
        status: 'passed',
        timestamp: Date.now()
      });
    } else {
      results.push({
        connectionId: connection.id,
        protocol: connection.type,
        address: profile.writeAddress ?? 'safeWriteAddress',
        status: 'skipped',
        skippedReason: 'Hardware write smoke test is read-only unless safeWriteAddress is explicitly configured.',
        timestamp: Date.now()
      });
    }
    return results;
  }
}

function dedupe(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

function touch(project: StudioProject): StudioProject {
  return { ...project, manifest: { ...project.manifest, updatedAt: Date.now() } };
}

function createBlankProject(options?: NewProjectOptions): StudioProject {
  const now = Date.now();
  const sample = createSampleProject();
  const setup = normalizeNewProjectOptions(options);
  if (setup.screenTemplate === 'purified-water-isa101') {
    return withLibraryDefaults(createPurifiedWaterProject({
      now,
      name: setup.name,
      width: setup.width,
      height: setup.height,
      backgroundColor: setup.backgroundColor ?? '#d8dde1',
      xgtHost: setup.xgtHost,
      xgtPort: setup.xgtPort
    }));
  }
  const connections = createNewProjectConnections(setup);
  const tags = createNewProjectTags(now, setup, connections[0]?.id);
  const mainScreenId = 'screen-main';
  const mainScreen: HmiScreen = {
    id: mainScreenId,
    name: setup.screenTemplate === 'blank' ? 'Main' : 'Overview',
    screenType: 'base',
    width: setup.width,
    height: setup.height,
    backgroundColor: setup.backgroundColor,
    layers: ['Default'],
    elements: createNewProjectElements(setup, tags),
    updatedAt: now
  };

  return withLibraryDefaults({
    ...sample,
    manifest: {
      ...sample.manifest,
      id: `project-${now}`,
      name: setup.name,
      createdAt: now,
      updatedAt: now
    },
    connections,
    tagGroups: tags.length ? [{ id: 'group-plc1', name: 'PLC1', description: '기본 PLC 태그 그룹' }] : [],
    tagUdts: [],
    tags,
    screens: [mainScreen],
    symbols: [],
    alarms: [],
    trends: [],
    recipes: [],
    reports: [],
    studioResources: [],
    scripts: [],
    localizationTables: [],
    validationRuns: [],
    resources: [],
    runtimeProfiles: sample.runtimeProfiles.map((profile) => ({
      ...profile,
      name: 'Default Runtime',
      startScreenId: mainScreen.id
    })),
    deploymentProfiles: sample.deploymentProfiles.map((profile) => ({
      ...profile,
      name: 'Runtime Bundle',
      outputName: 'untitled.oryxrt'
    }))
  });
}

function normalizeNewProjectOptions(options?: NewProjectOptions): NewProjectOptions {
  return {
    name: options?.name?.trim() || 'Untitled Oryx Project',
    author: options?.author?.trim(),
    customer: options?.customer?.trim(),
    width: clampNumber(options?.width, 320, 7680, 1920),
    height: clampNumber(options?.height, 240, 4320, 1080),
    backgroundColor: options?.backgroundColor ?? '#f7fafc',
    screenTemplate: options?.screenTemplate ?? 'blank',
    driverPreset: options?.driverPreset ?? 'none',
    includeXgkSampleTags: Boolean(options?.includeXgkSampleTags),
    xgtHost: options?.xgtHost?.trim() || '192.168.0.210',
    xgtPort: clampNumber(options?.xgtPort, 1, 65535, 2004)
  };
}

function clampNumber(value: number | undefined, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value!)));
}

function createNewProjectConnections(options: NewProjectOptions): DriverConnection[] {
  switch (options.driverPreset) {
    case 'purified-water-simulated':
      return [{
        id: 'conn-pw-sim',
        name: 'Simulated PW Driver',
        type: 'simulated',
        enabled: true,
        scanCycleMs: 750,
        preset: 'generic-modbus',
        settings: { mode: 'purified-water-isa101' }
      }];
    case 'simulated':
      return [{
        id: 'conn-sim',
        name: 'Simulated Driver',
        type: 'simulated',
        enabled: true,
        scanCycleMs: 750,
        preset: 'generic-modbus',
        settings: { mode: 'blank-project' }
      }];
    case 'ls-xgk-xgt-tcp':
      return [{
        id: 'conn-ls-xgk-xgt',
        name: 'LS XGK XGT Server',
        type: 'xgt-tcp',
        enabled: true,
        scanCycleMs: 500,
        preset: 'ls-xgk-xgt-tcp',
        settings: { host: options.xgtHost ?? '192.168.0.210', port: options.xgtPort ?? 2004, timeoutMs: 1500 }
      }];
    case 'ls-xgk-xgt-readonly':
      return [{
        id: 'conn-ls-xgk-xgt',
        name: 'LS XGK XGT Server Read Only',
        type: 'xgt-tcp',
        enabled: false,
        scanCycleMs: 500,
        preset: 'ls-xgk-xgt-tcp',
        settings: { host: options.xgtHost ?? '192.168.0.210', port: options.xgtPort ?? 2004, timeoutMs: 1500, readOnly: true }
      }];
    case 'ls-xgk-modbus-tcp':
      return [{
        id: 'conn-ls-xgk-modbus-tcp',
        name: 'LS XGK Modbus TCP',
        type: 'modbus-tcp',
        enabled: true,
        scanCycleMs: 500,
        preset: 'ls-xgk-modbus-tcp',
        settings: { host: '192.168.0.10', port: 502, unitId: 1, timeoutMs: 1500 }
      }];
    case 'modbus-rtu':
      return [{
        id: 'conn-modbus-rtu',
        name: 'Modbus RTU',
        type: 'modbus-rtu',
        enabled: true,
        scanCycleMs: 500,
        preset: 'generic-modbus',
        settings: { path: 'COM1', baudRate: 9600, dataBits: 8, stopBits: 1, parity: 'none', unitId: 1, timeoutMs: 1500 }
      }];
    case 'none':
    default:
      return [];
  }
}

function createNewProjectTags(now: number, options: NewProjectOptions, connectionId: string | undefined): StudioTag[] {
  if (!connectionId) return [];
  if ((options.driverPreset === 'ls-xgk-xgt-tcp' || options.driverPreset === 'ls-xgk-xgt-readonly') && options.includeXgkSampleTags) {
    return [
      newProjectTag(now, 'tag-live-d200', 'PLC_D200_WORD', 'number', 'D200', 0, '', 0, 65535, connectionId, { dataFormat: 'uint16' }),
      newProjectTag(now, 'tag-live-d202-real', 'PLC_D202_REAL', 'number', 'D202', 0, '', -999999, 999999, connectionId, { dataFormat: 'real32', wordOrder: 'low-high' })
    ];
  }
  if (options.driverPreset === 'simulated' && options.screenTemplate !== 'blank') {
    return [
      newProjectTag(now, 'tag-tank-level', 'TANK_LEVEL', 'number', 'D200', 62, '%', 0, 100, connectionId, { simulator: 'tankLevel' }),
      newProjectTag(now, 'tag-pump-running', 'PUMP_RUNNING', 'boolean', 'P0000', 1, '', 0, 1, connectionId, { dataFormat: 'bool', simulator: 'pumpState', writable: true })
    ];
  }
  return [];
}

function newProjectTag(
  now: number,
  id: string,
  name: string,
  type: StudioTag['type'],
  address: string,
  value: number | string,
  unit: string,
  min: number,
  max: number,
  connectionId: string,
  options: Partial<StudioTag> = {}
): StudioTag {
  return {
    id,
    name,
    type,
    dataFormat: options.dataFormat ?? (type === 'boolean' ? 'bool' : type === 'string' ? 'string' : 'uint16'),
    wordOrder: options.wordOrder ?? 'low-high',
    connectionId,
    address,
    scanCycleMs: options.scanCycleMs ?? 500,
    readable: options.readable ?? true,
    writable: options.writable ?? false,
    initialValue: value,
    value,
    quality: options.quality ?? 'good',
    diagnostic: '',
    groupId: options.groupId ?? 'group-plc1',
    unit,
    min,
    max,
    simulator: options.simulator ?? '',
    updatedAt: now
  };
}

function createNewProjectElements(options: NewProjectOptions, tags: StudioTag[]): HmiElement[] {
  if (options.screenTemplate === 'blank') return [];
  const valueTag = tags.find((tag) => tag.name === 'TANK_LEVEL')?.name ?? tags.find((tag) => tag.name === 'PLC_D202_REAL')?.name;
  const stateTag = tags.find((tag) => tag.name === 'PUMP_RUNNING')?.name ?? tags.find((tag) => tag.name === 'PLC_D200_WORD')?.name;
  const elements: HmiElement[] = [
    { id: 'title', kind: 'text', x: 64, y: 52, width: 430, height: 58, label: options.name, color: '#1b2933' }
  ];
  if (options.screenTemplate === 'overview-nav') {
    return [
      ...elements,
      { id: 'nav-overview', kind: 'pageLink', x: 64, y: options.height - 110, width: 180, height: 60, label: '개요', color: '#18475c' },
      { id: 'nav-alarm', kind: 'pageLink', x: 256, y: options.height - 110, width: 180, height: 60, label: '알람', color: '#263644' },
      { id: 'nav-trend', kind: 'pageLink', x: 448, y: options.height - 110, width: 180, height: 60, label: '트렌드', color: '#263644' }
    ];
  }

  const simulated = options.driverPreset === 'simulated';
  return [
    ...elements,
    { id: 'tank-1', kind: 'tank', x: 240, y: 220, width: 240, height: 360, label: 'T-101 원수 탱크', tagName: valueTag, bindings: valueTag ? { valueTag } : undefined, color: '#5b9ee6' },
    { id: 'pump-1', kind: 'centrifugalPump', x: 600, y: 300, width: 260, height: 160, label: 'P-101 급수 펌프', tagName: stateTag, bindings: stateTag ? { stateTag } : undefined, color: '#62b7a6' },
    { id: 'pipe-1', kind: 'pipe', x: 840, y: 365, width: 360, height: 42, label: '배관', color: '#9aa8ad' },
    { id: 'value-1', kind: 'number', x: 240, y: 610, width: 210, height: 76, label: '수위', tagName: valueTag, bindings: valueTag ? { valueTag } : undefined, color: '#263644' },
    { id: 'run-1', kind: 'button', x: 600, y: 520, width: 150, height: 56, label: '기동', tagName: simulated ? stateTag : undefined, bindings: simulated && stateTag ? { writeTag: stateTag } : undefined, setValue: 1, color: '#2f8a56' },
    { id: 'stop-1', kind: 'button', x: 768, y: 520, width: 150, height: 56, label: '정지', tagName: simulated ? stateTag : undefined, bindings: simulated && stateTag ? { writeTag: stateTag } : undefined, setValue: 0, color: '#8a3a34' }
  ];
}

function detectProjectTemplate(project: StudioProject): string {
  if (project.screens.some((screen) => screen.id === 'screen-pw-overview') || project.tagGroups.some((group) => group.name === 'PW/QUALITY')) return 'purified-water-isa101';
  return 'custom';
}

function summarizeHardwareStatus(results: ConnectionTestResult[]): ValidationRun['hardwareStatus'] {
  if (!results.length) return 'skipped';
  if (results.some((result) => result.hardwareStatus === 'failed')) return 'failed';
  if (results.some((result) => result.hardwareStatus === 'passed')) return 'passed';
  if (results.some((result) => result.hardwareStatus === 'skipped')) return 'skipped';
  return 'not-applicable';
}

function uniqueId(prefix: string): string {
  return `${prefix}-${Date.now()}-${randomUUID().slice(0, 8)}`;
}

function inferTagPrefix(elements: HmiElement[]): string | undefined {
  const tagNames = elements.flatMap((element) => [
    element.tagName,
    element.bindings?.valueTag,
    element.bindings?.stateTag,
    element.bindings?.writeTag,
    element.bindings?.textTag,
    element.bindings?.colorTag,
    element.bindings?.imageTag
  ]).filter(Boolean) as string[];
  const first = tagNames[0];
  if (!first?.includes('.')) return undefined;
  return first.split('.').slice(0, -1).join('.');
}

function inferSymbolVariables(elements: HmiElement[]): SymbolDefinition['variables'] {
  const variables = new Map<string, SymbolDefinition['variables'][number]>();
  const add = (tagName: string | undefined, role: SymbolDefinition['variables'][number]['role']) => {
    if (!tagName || variables.has(tagName)) return;
    variables.set(tagName, { name: tagName, type: 'number', role });
  };

  for (const element of elements) {
    add(element.bindings?.valueTag ?? element.tagName, 'value');
    add(element.bindings?.stateTag, 'state');
    add(element.bindings?.writeTag, 'command');
    for (const rule of element.rules ?? []) {
      for (const condition of rule.conditions) add(condition.tagName, 'state');
      for (const effect of rule.effects) add(effect.tagName, 'value');
      for (const action of rule.actions) add(action.tagName, action.type.includes('bit') || action.type.includes('word') ? 'command' : 'value');
    }
  }

  return [...variables.values()].slice(0, 24);
}

function imageMimeType(ext: string): string | undefined {
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.bmp') return 'image/bmp';
  if (ext === '.svg') return 'image/svg+xml';
  return undefined;
}

function sanitizeResourceName(name: string): string {
  return name.replace(/[^\w.-]+/g, '_').slice(0, 96) || 'resource';
}

function isLsXgk(connection: DriverConnection): boolean {
  return connection.type === 'xgt-tcp' || connection.preset === 'ls-xgk-xgt-tcp' || connection.preset === 'ls-xgk-modbus-tcp' || connection.preset === 'ls-xgk-modbus-rtu';
}

function lsXgkProfilePath(): string {
  return path.join(process.cwd(), 'config', 'ls-xgk.test.json');
}

function connectionTestResult(result: Omit<ConnectionTestResult, 'testedAt'>): ConnectionTestResult {
  return { ...result, testedAt: Date.now() };
}

function smokeTag(connectionId: string): StudioTag {
  return {
    id: 'ls-xgk-smoke',
    name: 'LS_XGK_SMOKE',
    type: 'number',
    connectionId,
    address: 'HR 0',
    scanCycleMs: 500,
    readable: true,
    writable: false,
    initialValue: 0,
    value: 0,
    quality: 'good',
    diagnostic: '',
    unit: '',
    min: 0,
    max: 65535,
    simulator: 'manual',
    updatedAt: Date.now()
  };
}

