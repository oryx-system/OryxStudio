import { create } from 'zustand';
import type { AlarmEvent, AuditEvent, DriverDiagnostic, DriverHealth, DriverStatus, EditorLibraryPreference, ElectronicRecord, ElectronicSignature, HmiScreen, LicenseInfo, NewProjectOptions, RuntimeMode, RuntimeSession, ScreenType, ScriptDefinition, SignRequest, StudioProject, StudioResource, StudioTag, SymbolFavorite, SymbolWizardRequest, TagDropSuggestion, TagGroup, UiFeedbackEvent, UserAccount, ValidationIssue } from '../shared/types';
import type { Locale } from './i18n';
import { persistDockLayoutPreference, readDockLayoutPreference, resetDockLayoutPreference, type DockLayoutPreference } from './dockLayout';
import { applyTheme, persistTheme, readStoredTheme, type ThemeName } from './theme';

export type EditorKind =
  | 'connections'
  | 'tags'
  | 'tagBrowser'
  | 'screen'
  | 'screenManager'
  | 'alarms'
  | 'trends'
  | 'preview'
  | 'symbolLibrary'
  | 'commandPalette'
  | 'validationCenter'
  | 'recipes'
  | 'resources'
  | 'security'
  | 'scripts'
  | 'crossReference';

export interface EditorTab {
  id: string;
  title: string;
  kind: EditorKind;
  resourceId?: string;
}

interface StudioState {
  project?: StudioProject;
  projectDirty: boolean;
  newProjectFlow: 'idle' | 'confirm' | 'wizard';
  dockLayoutPreference: DockLayoutPreference;
  selectedElementId?: string;
  activeTabId: string;
  tabs: EditorTab[];
  previewRunning: boolean;
  appMode: RuntimeMode;
  runtimeStatus: DriverStatus;
  runtimeSession?: RuntimeSession;
  diagnostics: DriverDiagnostic[];
  runtimeHealth: DriverHealth[];
  auditEvents: AuditEvent[];
  electronicRecords: ElectronicRecord[];
  electronicSignatures: ElectronicSignature[];
  license?: LicenseInfo;
  locale: Locale;
  theme: ThemeName;
  alarmEvents: AlarmEvent[];
  validationIssues: ValidationIssue[];
  feedbackEvents: UiFeedbackEvent[];
  pushFeedback: (event: Omit<UiFeedbackEvent, 'id' | 'timestamp'>) => void;
  setProjectDirty: (dirty: boolean) => void;
  requestNewProject: () => void;
  cancelNewProject: () => void;
  discardAndShowNewProjectWizard: () => void;
  saveAndShowNewProjectWizard: () => Promise<void>;
  completeNewProject: (options: NewProjectOptions) => Promise<void>;
  setDockLayoutPreference: (patch: Partial<DockLayoutPreference>) => void;
  resetDockLayout: () => void;
  loadInitial: () => Promise<() => void>;
  openTab: (tab: EditorTab) => void;
  closeTab: (id: string) => void;
  setSelectedElement: (id?: string) => void;
  newProject: () => Promise<void>;
  openProject: () => Promise<void>;
  saveProject: () => Promise<boolean>;
  saveProjectAs: () => Promise<boolean>;
  validateProject: () => Promise<void>;
  saveConnections: (connections: StudioProject['connections']) => Promise<void>;
  saveTags: (tags: StudioTag[]) => Promise<void>;
  saveTagGroups: (groups: TagGroup[]) => Promise<void>;
  saveAlarms: (alarms: StudioProject['alarms']) => Promise<void>;
  saveTrends: (trends: StudioProject['trends']) => Promise<void>;
  saveRecipes: (recipes: StudioProject['recipes']) => Promise<void>;
  saveResources: (resources: StudioResource[]) => Promise<void>;
  importResourceFile: () => Promise<void>;
  saveScripts: (scripts: ScriptDefinition[]) => Promise<void>;
  saveUsers: (users: UserAccount[]) => Promise<void>;
  updateLocalProject: (project: StudioProject) => void;
  updateLocalScreen: (screen: HmiScreen) => void;
  updateSelectedElement: (patch: Partial<HmiScreen['elements'][number]>) => void;
  saveScreen: (screen: HmiScreen) => Promise<void>;
  createScreen: (name: string, screenType: ScreenType) => Promise<void>;
  duplicateScreen: (screenId: string) => Promise<void>;
  renameScreen: (screenId: string, name: string) => Promise<void>;
  deleteScreen: (screenId: string) => Promise<void>;
  setScreenType: (screenId: string, screenType: ScreenType) => Promise<void>;
  placeSymbol: (symbolId: string, screenId: string, tagPrefix?: string) => Promise<void>;
  markSymbolRecent: (symbolId: string) => Promise<void>;
  saveSymbolFavorites: (favorites: SymbolFavorite[]) => Promise<void>;
  saveLibraryPreferences: (preferences: EditorLibraryPreference) => Promise<void>;
  createSymbolFromSelection: (screenId: string, elementIds: string[], name: string) => Promise<void>;
  createWizardInstance: (request: SymbolWizardRequest) => Promise<void>;
  suggestObjects: (tagNames: string[]) => Promise<TagDropSuggestion[]>;
  applyTemplate: (templateId: string, screenId: string) => Promise<void>;
  runValidation: () => Promise<void>;
  exportValidationEvidence: () => Promise<string>;
  startPreview: () => Promise<void>;
  stopPreview: () => Promise<void>;
  writeTag: (name: string, value: number | string) => Promise<void>;
  runtimeWriteTag: (name: string, value: number | string, signature: SignRequest) => Promise<void>;
  refreshAlarms: () => Promise<void>;
  refreshRuntimeHealth: () => Promise<void>;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: ThemeName) => void;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  startRuntime: () => Promise<void>;
  stopRuntime: () => Promise<void>;
  loadLicense: () => Promise<void>;
  createRuntimeBundle: () => Promise<void>;
  refreshPart11: () => Promise<void>;
  exportRecords: () => Promise<void>;
}

const tagBrowserTabTitle = '\uD0DC\uADF8 \uBE0C\uB77C\uC6B0\uC800';

const defaultTabs: EditorTab[] = [
  { id: 'screen-screen-pw-overview', title: 'Overview', kind: 'screen', resourceId: 'screen-pw-overview' },
  { id: 'tagBrowser', title: tagBrowserTabTitle, kind: 'tagBrowser' }
];

const initialTheme = readStoredTheme();
applyTheme(initialTheme);
const initialDockLayoutPreference = readDockLayoutPreference();

export const useStudioStore = create<StudioState>((set, get) => ({
  projectDirty: false,
  newProjectFlow: 'idle',
  dockLayoutPreference: initialDockLayoutPreference,
  activeTabId: 'screen-screen-main',
  tabs: defaultTabs,
  previewRunning: false,
  appMode: 'studio',
  runtimeStatus: 'stopped',
  locale: (localStorage.getItem('oryx-locale') as Locale | null) ?? 'ko',
  theme: initialTheme,
  alarmEvents: [],
  diagnostics: [],
  runtimeHealth: [],
  auditEvents: [],
  electronicRecords: [],
  electronicSignatures: [],
  validationIssues: [],
  feedbackEvents: [],
  pushFeedback: (event) => set({
    feedbackEvents: [
      { ...event, id: `ui-${Date.now()}-${Math.random().toString(16).slice(2)}`, timestamp: Date.now() },
      ...get().feedbackEvents
    ].slice(0, 80)
  }),
  setProjectDirty: (dirty) => set({ projectDirty: dirty }),
  requestNewProject: () => {
    set({ newProjectFlow: get().projectDirty ? 'confirm' : 'wizard' });
  },
  cancelNewProject: () => set({ newProjectFlow: 'idle' }),
  discardAndShowNewProjectWizard: () => set({ newProjectFlow: 'wizard' }),
  saveAndShowNewProjectWizard: async () => {
    const saved = await get().saveProject();
    if (saved) set({ newProjectFlow: 'wizard' });
  },
  completeNewProject: async (options) => {
    const project = await window.oryx.project.new(options);
    const firstScreen = project.screens[0];
    const tabs: EditorTab[] = firstScreen
      ? [{ id: `screen-${firstScreen.id}`, title: firstScreen.name, kind: 'screen', resourceId: firstScreen.id }, { id: 'tagBrowser', title: tagBrowserTabTitle, kind: 'tagBrowser' }]
      : [{ id: 'tagBrowser', title: tagBrowserTabTitle, kind: 'tagBrowser' }];
    set({
      project,
      tabs,
      activeTabId: tabs[0]?.id ?? 'tagBrowser',
      selectedElementId: firstScreen?.elements[0]?.id,
      validationIssues: [],
      projectDirty: true,
      newProjectFlow: 'idle'
    });
    get().pushFeedback({ severity: 'success', source: '프로젝트', message: '새 프로젝트를 만들었습니다.', commandId: 'project.new' });
  },
  setDockLayoutPreference: (patch) => {
    const next = persistDockLayoutPreference({ ...get().dockLayoutPreference, ...patch });
    set({ dockLayoutPreference: next });
  },
  resetDockLayout: () => {
    const next = resetDockLayoutPreference();
    set({ dockLayoutPreference: next });
    get().pushFeedback({ severity: 'info', source: '레이아웃', message: '패널 레이아웃을 기본값으로 초기화했습니다.', commandId: 'layout.reset' });
  },
  loadInitial: async () => {
    const [appMode, project, alarmEvents, status, runtimeStatus, runtimeHealth, runtimeSession, license] = await Promise.all([
      window.oryx.app.mode(),
      window.oryx.project.current(),
      window.oryx.alarms.list(),
      window.oryx.preview.status(),
      window.oryx.runtime.status(),
      window.oryx.runtime.health(),
      window.oryx.auth.current(),
      window.oryx.license.current()
    ]);
    const firstScreen = project.screens[0];
    const tabs: EditorTab[] = firstScreen
      ? [{ id: `screen-${firstScreen.id}`, title: firstScreen.name, kind: 'screen', resourceId: firstScreen.id }, { id: 'tagBrowser', title: tagBrowserTabTitle, kind: 'tagBrowser' }]
      : [{ id: 'tagBrowser', title: tagBrowserTabTitle, kind: 'tagBrowser' }];
    const firstSelection = firstScreen?.elements.find((element) => ['dist-pump', 'pump', 'pw-tank'].includes(element.id))?.id ?? firstScreen?.elements[0]?.id;
    set({
      appMode,
      project,
      tabs,
      activeTabId: tabs[0]?.id ?? 'tagBrowser',
      alarmEvents,
      previewRunning: status === 'running',
      runtimeStatus,
      runtimeHealth,
      runtimeSession,
      license,
      selectedElementId: firstSelection,
      projectDirty: false
    });
    const unsubscribeTags = window.oryx.tags.subscribe((tags) => {
      const project = get().project;
      if (project) set({ project: { ...project, tags } });
    });
    const alarmTimer = window.setInterval(() => void get().refreshAlarms(), 1500);
    const healthTimer = window.setInterval(() => void get().refreshRuntimeHealth(), 2200);
    return () => {
      unsubscribeTags();
      window.clearInterval(alarmTimer);
      window.clearInterval(healthTimer);
    };
  },
  openTab: (tab) => {
    const tabs = get().tabs;
    set({ tabs: tabs.some((item) => item.id === tab.id) ? tabs : [...tabs, tab], activeTabId: tab.id });
  },
  closeTab: (id) => {
    const previous = get();
    const tabs = previous.tabs.filter((tab) => tab.id !== id);
    if (tabs.length === 0) {
      const firstScreen = previous.project?.screens[0];
      const fallbackTab: EditorTab = firstScreen
        ? { id: `screen-${firstScreen.id}`, title: firstScreen.name, kind: 'screen', resourceId: firstScreen.id }
        : { id: 'tagBrowser', title: tagBrowserTabTitle, kind: 'tagBrowser' };
      set({
        tabs: [fallbackTab],
        activeTabId: fallbackTab.id,
        selectedElementId: firstScreen?.elements[0]?.id
      });
      return;
    }
    set({ tabs, activeTabId: previous.activeTabId === id ? tabs.at(-1)?.id ?? tabs[0].id : previous.activeTabId });
  },
  setSelectedElement: (id) => set({ selectedElementId: id }),
  newProject: async () => {
    get().requestNewProject();
  },
  openProject: async () => {
    const result = await window.oryx.project.open();
    if (result?.project) {
      const firstScreen = result.project.screens[0];
      const tabs = firstScreen
        ? [{ id: `screen-${firstScreen.id}`, title: firstScreen.name, kind: 'screen' as const, resourceId: firstScreen.id }, { id: 'tagBrowser', title: tagBrowserTabTitle, kind: 'tagBrowser' as const }]
        : defaultTabs;
      set({ project: result.project, tabs, activeTabId: tabs[0]?.id ?? 'tagBrowser', selectedElementId: firstScreen?.elements[0]?.id, projectDirty: false });
      get().pushFeedback({ severity: 'success', source: '프로젝트', message: `${result.project.manifest.name} 프로젝트를 열었습니다.`, commandId: 'project.open' });
    } else {
      get().pushFeedback({ severity: 'info', source: '프로젝트', message: '프로젝트 열기를 취소했습니다.', commandId: 'project.open' });
    }
  },
  saveProject: async () => {
    const result = await window.oryx.project.save();
    if (!result.filePath) {
      get().pushFeedback({ severity: 'info', source: '프로젝트', message: '저장을 취소했습니다.', commandId: 'project.save' });
      return false;
    }
    set({ project: result.project, projectDirty: false });
    get().pushFeedback({ severity: 'success', source: '프로젝트', message: '프로젝트를 저장했습니다.', detail: `${result.filePath} / ${new Date().toLocaleTimeString('ko-KR', { hour12: false })}`, commandId: 'project.save' });
    return true;
  },
  saveProjectAs: async () => {
    const result = await window.oryx.project.saveAs();
    if (result?.project) {
      set({ project: result.project, projectDirty: false });
      get().pushFeedback({ severity: 'success', source: '프로젝트', message: '프로젝트를 다른 이름으로 저장했습니다.', detail: result.filePath, commandId: 'project.saveAs' });
      return true;
    }
    get().pushFeedback({ severity: 'info', source: '프로젝트', message: '다른 이름 저장이 취소되었습니다.', commandId: 'project.saveAs' });
    return false;
  },
  validateProject: async () => {
    const issues = await window.oryx.project.validate();
    set({ validationIssues: issues });
    get().pushFeedback({ severity: issues.some((issue) => issue.severity === 'error') ? 'warning' : 'success', source: '검증', message: `프로젝트 검증 완료: ${issues.length}개 이슈`, commandId: 'validation.run' });
  },
  saveConnections: async (connections) => {
    set({ project: await window.oryx.connections.save(connections), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '연결', message: '연결 설정을 저장했습니다.' });
  },
  saveTags: async (tags) => {
    set({ project: await window.oryx.tags.save(tags), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '태그', message: `태그 ${tags.length}개를 저장했습니다.` });
  },
  saveTagGroups: async (groups) => {
    set({ project: await window.oryx.tags.saveGroups(groups), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '태그', message: `태그 그룹 ${groups.length}개를 저장했습니다.` });
  },
  saveAlarms: async (alarms) => {
    set({ project: await window.oryx.alarms.saveRules(alarms), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '알람', message: `알람 규칙 ${alarms.length}개를 저장했습니다.` });
  },
  saveTrends: async (trends) => {
    set({ project: await window.oryx.trends.save(trends), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '트렌드', message: `트렌드 그룹 ${trends.length}개를 저장했습니다.` });
  },
  saveRecipes: async (recipes) => {
    set({ project: await window.oryx.recipes.save(recipes), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '레시피', message: `레시피 ${recipes.length}개를 저장했습니다.` });
  },
  saveResources: async (resources) => {
    set({ project: await window.oryx.resources.save(resources), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '리소스', message: `리소스 ${resources.length}개를 저장했습니다.` });
  },
  importResourceFile: async () => {
    const project = await window.oryx.resources.importFile();
    if (project) {
      set({ project, projectDirty: true });
      get().pushFeedback({ severity: 'success', source: '리소스', message: '리소스 파일을 가져왔습니다.' });
    } else {
      get().pushFeedback({ severity: 'info', source: '리소스', message: '리소스 가져오기가 취소되었습니다.' });
    }
  },
  saveScripts: async (scripts) => {
    set({ project: await window.oryx.scripts.save(scripts), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '스크립트', message: `스크립트 ${scripts.length}개를 저장했습니다.` });
  },
  saveUsers: async (users) => {
    set({ project: await window.oryx.security.saveUsers(users), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '보안', message: `사용자 ${users.length}명을 저장했습니다.` });
  },
  updateLocalProject: (project) => set({ project, projectDirty: true }),
  updateLocalScreen: (screen) => {
    const project = get().project;
    if (!project) return;
    set({ project: { ...project, screens: project.screens.map((item) => (item.id === screen.id ? screen : item)) }, projectDirty: true });
  },
  updateSelectedElement: (patch) => {
    const project = get().project;
    const selectedElementId = get().selectedElementId;
    const activeTab = get().tabs.find((tab) => tab.id === get().activeTabId);
    if (!project || !selectedElementId || activeTab?.kind !== 'screen') return;
    set({
      project: {
        ...project,
        screens: project.screens.map((screen) =>
          screen.id === activeTab.resourceId
            ? { ...screen, elements: screen.elements.map((element) => (element.id === selectedElementId ? { ...element, ...patch } : element)), updatedAt: Date.now() }
            : screen
        )
      },
      projectDirty: true
    });
  },
  saveScreen: async (screen) => {
    set({ project: await window.oryx.screens.save(screen), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '화면', message: `${screen.name} 화면을 저장했습니다.`, commandId: 'project.save' });
  },
  createScreen: async (name, screenType) => {
    const project = await window.oryx.screens.create(name, screenType);
    const screen = project.screens.at(-1);
    set({
      project,
      tabs: screen ? [...get().tabs.filter((tab) => tab.id !== `screen-${screen.id}`), { id: `screen-${screen.id}`, title: screen.name, kind: 'screen', resourceId: screen.id }] : get().tabs,
      activeTabId: screen ? `screen-${screen.id}` : get().activeTabId,
      selectedElementId: undefined,
      projectDirty: true
    });
    get().pushFeedback({ severity: 'success', source: '화면', message: `${screen?.name ?? name} 화면을 추가했습니다.` });
  },
  duplicateScreen: async (screenId) => {
    const project = await window.oryx.screens.duplicate(screenId);
    const screen = project.screens.at(-1);
    set({
      project,
      tabs: screen ? [...get().tabs.filter((tab) => tab.id !== `screen-${screen.id}`), { id: `screen-${screen.id}`, title: screen.name, kind: 'screen', resourceId: screen.id }] : get().tabs,
      activeTabId: screen ? `screen-${screen.id}` : get().activeTabId,
      selectedElementId: screen?.elements[0]?.id,
      projectDirty: true
    });
    get().pushFeedback({ severity: 'success', source: '화면', message: `${screen?.name ?? '화면'}을 복제했습니다.` });
  },
  renameScreen: async (screenId, name) => {
    const project = await window.oryx.screens.rename(screenId, name);
    const renamed = project.screens.find((screen) => screen.id === screenId);
    set({
      project,
      tabs: get().tabs.map((tab) => (tab.kind === 'screen' && tab.resourceId === screenId ? { ...tab, title: renamed?.name ?? name } : tab)),
      projectDirty: true
    });
    get().pushFeedback({ severity: 'success', source: '화면', message: `화면 이름을 ${renamed?.name ?? name}(으)로 변경했습니다.` });
  },
  deleteScreen: async (screenId) => {
    const deletingName = get().project?.screens.find((screen) => screen.id === screenId)?.name ?? screenId;
    const project = await window.oryx.screens.delete(screenId);
    const fallback = project.screens[0];
    const tabs = get().tabs.filter((tab) => !(tab.kind === 'screen' && tab.resourceId === screenId));
    const activeTabId = get().activeTabId === `screen-${screenId}` && fallback ? `screen-${fallback.id}` : get().activeTabId;
    const nextTabs = activeTabId === `screen-${fallback?.id}` && fallback && !tabs.some((tab) => tab.id === activeTabId)
      ? [...tabs, { id: `screen-${fallback.id}`, title: fallback.name, kind: 'screen' as const, resourceId: fallback.id }]
      : tabs;
    set({ project, tabs: nextTabs, activeTabId, selectedElementId: undefined, projectDirty: true });
    get().pushFeedback({ severity: 'warning', source: '화면', message: `${deletingName} 화면을 삭제했습니다.` });
  },
  setScreenType: async (screenId, screenType) => {
    set({ project: await window.oryx.screens.setType(screenId, screenType), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '화면', message: `화면 타입을 ${screenType}(으)로 변경했습니다.` });
  },
  placeSymbol: async (symbolId, screenId, tagPrefix) => {
    set({ project: await window.oryx.symbols.createInstance(symbolId, screenId, tagPrefix), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '심볼', message: '심볼을 현재 화면에 배치했습니다.', detail: tagPrefix ? `Prefix: ${tagPrefix}` : symbolId });
  },
  markSymbolRecent: async (symbolId) => {
    const project = get().project;
    const preference = project?.editorLibraryPreference ?? await window.oryx.editor.library.getPreferences();
    const recentSymbolIds = [symbolId, ...preference.recentSymbolIds.filter((id) => id !== symbolId)].slice(0, 25);
    await get().saveLibraryPreferences({ ...preference, recentSymbolIds });
  },
  saveSymbolFavorites: async (favorites) => set({ project: await window.oryx.symbols.favorites.save(favorites), projectDirty: true }),
  saveLibraryPreferences: async (preferences) => {
    const saved = await window.oryx.editor.library.savePreferences(preferences);
    const project = get().project;
    if (project) {
      set({
        project: {
          ...project,
          editorLibraryPreference: saved,
          symbolFavorites: saved.favoriteSymbolIds.map((symbolId) => ({ symbolId, updatedAt: saved.updatedAt }))
        },
        projectDirty: true
      });
    }
  },
  createSymbolFromSelection: async (screenId, elementIds, name) => {
    set({ project: await window.oryx.symbols.createFromSelection(screenId, elementIds, name), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '심볼', message: `${name} 사용자 심볼을 저장했습니다.`, detail: `${elementIds.length}개 오브젝트` });
  },
  createWizardInstance: async (request) => {
    set({ project: await window.oryx.symbols.createWizardInstance(request), selectedElementId: undefined, projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '심볼 Wizard', message: `${request.label} 심볼을 배치했습니다.`, detail: request.tagPrefix });
  },
  suggestObjects: async (tagNames) => window.oryx.tags.suggestObjects(tagNames),
  applyTemplate: async (templateId, screenId) => {
    set({ project: await window.oryx.templates.apply(templateId, screenId), projectDirty: true });
    get().pushFeedback({ severity: 'success', source: '템플릿', message: '템플릿을 현재 화면에 추가했습니다.', detail: templateId });
  },
  runValidation: async () => {
    const run = await window.oryx.validation.run();
    const project = get().project;
    set({ validationIssues: run.issues, project: project ? { ...project, validationRuns: [run, ...(project.validationRuns ?? [])].slice(0, 20) } : project, projectDirty: true });
    get().pushFeedback({ severity: run.issues.some((issue) => issue.severity === 'error') ? 'warning' : 'success', source: '검증', message: `검증 실행 완료: ${run.issues.length}개 이슈`, commandId: 'validation.run' });
  },
  exportValidationEvidence: async () => {
    const evidencePath = await window.oryx.validation.exportEvidence();
    const project = await window.oryx.project.current();
    set({ project, validationIssues: project.validationRuns[0]?.issues ?? get().validationIssues });
    get().pushFeedback({ severity: 'success', source: '검증', message: '검증 증거 파일을 내보냈습니다.', detail: evidencePath });
    return evidencePath;
  },
  startPreview: async () => {
    set({ project: await window.oryx.preview.start(), previewRunning: true });
    get().pushFeedback({ severity: 'success', source: '미리보기', message: 'Preview 시뮬레이터를 시작했습니다.', commandId: 'preview.toggle' });
  },
  stopPreview: async () => {
    set({ project: await window.oryx.preview.stop(), previewRunning: false });
    get().pushFeedback({ severity: 'info', source: '미리보기', message: 'Preview 시뮬레이터를 중지했습니다.', commandId: 'preview.toggle' });
  },
  writeTag: async (name, value) => {
    await window.oryx.tags.write(name, value);
    const project = get().project;
    if (project) set({ project: { ...project, tags: await window.oryx.tags.list() } });
  },
  runtimeWriteTag: async (name, value, signature) => {
    await window.oryx.tags.write(name, value, signature);
    const project = get().project;
    if (project) set({ project: { ...project, tags: await window.oryx.tags.list() } });
    await get().refreshPart11();
  },
  refreshAlarms: async () => {
    if (get().appMode === 'runtime' && !get().runtimeSession) {
      set({ alarmEvents: [] });
      return;
    }
    set({ alarmEvents: await window.oryx.alarms.list() });
  },
  refreshRuntimeHealth: async () => set({ runtimeHealth: await window.oryx.runtime.health(), diagnostics: await window.oryx.runtime.diagnostics() }),
  setLocale: (locale) => {
    localStorage.setItem('oryx-locale', locale);
    set({ locale });
  },
  setTheme: (theme) => {
    persistTheme(theme);
    applyTheme(theme);
    set({ theme });
    get().pushFeedback({ severity: 'info', source: 'Theme', message: `Studio theme changed to ${theme}.` });
  },
  login: async (username, password) => {
    const session = await window.oryx.auth.login(username, password);
    set({ runtimeSession: session });
    if (session) await get().refreshPart11();
    else set({ auditEvents: [], electronicRecords: [], electronicSignatures: [] });
    return Boolean(session);
  },
  logout: async () => {
    await window.oryx.auth.logout();
    set({ runtimeSession: undefined, auditEvents: [], electronicRecords: [], electronicSignatures: [] });
  },
  startRuntime: async () => {
    await window.oryx.runtime.start();
    set({ runtimeStatus: await window.oryx.runtime.status(), diagnostics: await window.oryx.runtime.diagnostics(), runtimeHealth: await window.oryx.runtime.health() });
  },
  stopRuntime: async () => {
    await window.oryx.runtime.stop();
    set({ runtimeStatus: await window.oryx.runtime.status(), diagnostics: await window.oryx.runtime.diagnostics(), runtimeHealth: await window.oryx.runtime.health() });
  },
  loadLicense: async () => set({ license: await window.oryx.license.load() }),
  createRuntimeBundle: async () => {
    const profileId = get().project?.deploymentProfiles[0]?.id;
    if (!profileId) {
      get().pushFeedback({ severity: 'warning', source: '전송', message: '배포 프로필이 없어 Runtime 번들을 만들 수 없습니다.', commandId: 'transfer.package' });
      return;
    }
    const result = await window.oryx.deploy.createBundle(profileId);
    get().pushFeedback({ severity: result ? 'success' : 'warning', source: '전송', message: result ? 'Runtime 번들을 생성했습니다.' : 'Runtime 번들 생성을 취소했습니다.', detail: result?.filePath, commandId: 'transfer.package' });
  },
  refreshPart11: async () => {
    if (get().appMode === 'runtime' && !get().runtimeSession) {
      set({ auditEvents: [], electronicRecords: [], electronicSignatures: [] });
      return;
    }
    set({
      auditEvents: await window.oryx.audit.list(),
      electronicRecords: await window.oryx.records.list(),
      electronicSignatures: await window.oryx.signatures.list()
    });
  },
  exportRecords: async () => {
    await window.oryx.records.export('json');
    await get().refreshPart11();
  }
}));

export function tagValue(tags: StudioTag[], name?: string): StudioTag | undefined {
  return name ? tags.find((tag) => tag.name === name) : undefined;
}



