import path from 'node:path';
import fs from 'node:fs/promises';
import { app, BrowserWindow, ipcMain } from 'electron';
import { LicenseService } from './licenseService';
import { RuntimeService } from './runtimeService';
import { RuntimeStore } from './runtimeStore';
import { StudioService } from './studioService';
import { runButtonAuditVerification } from './buttonAudit';
import type { NewProjectOptions, RuntimeSoakReport } from '../shared/types';

let mainWindow: BrowserWindow | undefined;
const studio = new StudioService();
const runtimeStore = new RuntimeStore();
const runtime = new RuntimeService(studio.current(), runtimeStore);
const license = new LicenseService();
const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const appMode = process.env.ORYX_APP_MODE === 'runtime' ? 'runtime' : 'studio';

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: appMode === 'runtime' ? 1360 : 1500,
    height: appMode === 'runtime' ? 860 : 950,
    minWidth: appMode === 'runtime' ? 1024 : 1240,
    minHeight: appMode === 'runtime' ? 700 : 780,
    title: appMode === 'runtime' ? 'Oryx Runtime' : 'Oryx Studio',
    backgroundColor: '#101820',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const load = isDev ? mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL!) : mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  void load.then(() => {
    if (mainWindow) void runStartupVerification(mainWindow);
  });
}

async function runStartupVerification(window: BrowserWindow): Promise<void> {
  try {
    if (process.env.ORYX_VISUAL_VERIFY === '1') {
      await (appMode === 'runtime' ? runRuntimeVisualVerification(window) : runVisualVerification(window));
      return;
    }
    if (process.env.ORYX_WORKFLOW_VERIFY === '1') {
      await runWorkflowVerification(window);
      return;
    }
    if (process.env.ORYX_FEATURE_VERIFY === '1') {
      await runFeatureVerification(window);
      return;
    }
    if (process.env.ORYX_BUTTON_AUDIT === '1') {
      await runButtonAuditVerification(window);
      return;
    }
    if (process.env.ORYX_RUNTIME_E2E_VERIFY === '1') {
      await runRuntimeE2EVerification(window);
      return;
    }
    if (process.env.ORYX_RUNTIME_SOAK_VERIFY === '1') {
      await runRuntimeSoakVerification();
    }
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
}

async function runVisualVerification(window: BrowserWindow): Promise<void> {
  const outputDir = path.join(process.cwd(), 'artifacts', 'visual');
  await fs.mkdir(outputDir, { recursive: true });
  window.show();
  window.focus();
  for (const [width, height] of [[1440, 900], [1920, 1080]] as const) {
    window.setSize(width, height);
    window.center();
    await delay(1500);
    await setStudioTheme(window, 'industrial-dark');
    await activateTab(window, 'Main Process');
    await captureVisual(window, outputDir, `studio-${width}x${height}`);
    for (const theme of ['industrial-dark', 'soft-dark', 'light']) {
      await setStudioTheme(window, theme);
      if (theme === 'light') await setActiveScreenBackground(window, '#f7fafc');
      await captureVisual(window, outputDir, `studio-${theme}-${width}x${height}`);
      if (theme === 'light') await setActiveScreenBackground(window, '#071119');
    }
    await setStudioTheme(window, 'industrial-dark');
    await executePage(window, `
      const wrap = document.querySelector('.screen-canvas-wrap');
      if (!wrap) throw new Error('Canvas wrapper was not visible for context menu visual check.');
      const rect = wrap.getBoundingClientRect();
      window.dispatchEvent(new CustomEvent('oryx:open-context-menu', { detail: { x: rect.left + 420, y: rect.top + 260, canvasPoint: { x: 420, y: 260 } } }));
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          if (!document.querySelector('.editor-context-menu')) reject(new Error('Editor context menu did not open.'));
          else resolve(true);
        }, 80);
      });
    `);
    await captureVisual(window, outputDir, `authoring-context-menu-${width}x${height}`);
    await executePage(window, `
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      const symbolNode = [...document.querySelectorAll('.project-tree button')].find((button) => button.textContent && button.textContent.includes('심볼'));
      if (symbolNode) symbolNode.click();
      return Boolean(symbolNode);
    `);
    await delay(300);
    await captureVisual(window, outputDir, `symbol-wizard-${width}x${height}`);
    await clickTreeRoot(window, '연결');
    await captureVisual(window, outputDir, `connections-${width}x${height}`);
    await clickTreeRoot(window, '알람');
    await captureVisual(window, outputDir, `alarms-${width}x${height}`);
    await clickTreeRoot(window, '트렌드');
    await captureVisual(window, outputDir, `trends-${width}x${height}`);
    await activateTab(window, '태그 브라우저');
    await captureVisual(window, outputDir, `tag-browser-${width}x${height}`);
    await clickButtonContaining(window, 'Cross Reference');
    await captureVisual(window, outputDir, `cross-reference-${width}x${height}`);
    await clickButtonContaining(window, '미리보기');
    await captureVisual(window, outputDir, `preview-${width}x${height}`);
    await clickTreeRoot(window, '레시피');
    await captureVisual(window, outputDir, `recipes-${width}x${height}`);
    await clickTreeRoot(window, '사용자 및 보안');
    await captureVisual(window, outputDir, `security-${width}x${height}`);
    await clickTreeRoot(window, '리소스');
    await captureVisual(window, outputDir, `resources-${width}x${height}`);
    await clickTreeRoot(window, '검증 센터');
    await captureVisual(window, outputDir, `validation-${width}x${height}`);
  }
  app.exit(0);
}

async function runRuntimeVisualVerification(window: BrowserWindow): Promise<void> {
  const outputDir = path.join(process.cwd(), 'artifacts', 'visual');
  await fs.mkdir(outputDir, { recursive: true });
  window.show();
  window.focus();
  for (const [width, height] of [[1440, 900], [1920, 1080]] as const) {
    window.setSize(width, height);
    window.center();
    await delay(1500);
    await captureVisual(window, outputDir, `runtime-login-${width}x${height}`);
    await executePage(window, `
      const form = document.querySelector('.login-panel');
      const inputs = [...document.querySelectorAll('.login-panel input')];
      if (!form || inputs.length < 2) throw new Error('Runtime login form was not visible.');
      inputs[0].value = 'operator';
      inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      inputs[1].value = 'operator';
      inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      return true;
    `);
    await delay(900);
    await captureVisual(window, outputDir, `runtime-main-${width}x${height}`);
    await executePage(window, `
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const canvas = document.querySelector('.runtime-canvas canvas');
      if (!canvas) throw new Error('Runtime canvas was not visible.');
      const rect = canvas.getBoundingClientRect();
      const x = rect.left + rect.width * (855 / 1920);
      const y = rect.top + rect.height * (885 / 1080);
      for (const type of ['mousedown', 'mouseup', 'click']) {
        canvas.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }));
      }
      await sleep(450);
      if (!document.querySelector('.signature-modal')) throw new Error('Signature modal did not open from runtime canvas click.');
      return true;
    `);
    await captureVisual(window, outputDir, `runtime-signature-modal-${width}x${height}`);
    await executePage(window, `
      const cancel = [...document.querySelectorAll('.signature-actions button')].find((button) => button.textContent && button.textContent.includes('Cancel'));
      if (cancel) cancel.click();
      await window.oryx.auth.logout();
      window.location.reload();
      return true;
    `);
    await waitForSelector(window, '.runtime-login');
  }
  app.exit(0);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function captureVisual(window: BrowserWindow, outputDir: string, name: string): Promise<void> {
  await delay(450);
  const image = await window.webContents.capturePage();
  const png = image.toPNG();
  if (png.length === 0) throw new Error(`Visual capture failed for ${name}.`);
  await fs.writeFile(path.join(outputDir, `${name}.png`), png);
}

async function setStudioTheme(window: BrowserWindow, theme: string): Promise<void> {
  await executePage(window, `
    const allowed = ['industrial-dark', 'soft-dark', 'light'];
    const theme = ${JSON.stringify(theme)};
    if (!allowed.includes(theme)) throw new Error('Unsupported Studio theme for visual verification: ' + theme);
    const picker = document.querySelector('.theme-select');
    if (!picker) throw new Error('Theme selector was not visible.');
    picker.value = theme;
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 90));
    if (document.documentElement.dataset.theme !== theme) {
      throw new Error('Theme did not apply: ' + theme + ' -> ' + document.documentElement.dataset.theme);
    }
    if (localStorage.getItem('oryx-theme') !== theme) {
      throw new Error('Theme did not persist to localStorage: ' + theme);
    }
    return { theme, stored: localStorage.getItem('oryx-theme') };
  `);
  await delay(150);
}

async function setActiveScreenBackground(window: BrowserWindow, backgroundColor: string): Promise<void> {
  await executePage(window, `
    const input = document.querySelector('.screen-background-control input');
    if (!input) throw new Error('Screen background color control was not visible.');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) setter.call(input, ${JSON.stringify(backgroundColor)});
    else input.value = ${JSON.stringify(backgroundColor)};
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 90));
    return { backgroundColor: input.value };
  `);
  await delay(120);
}

async function activateTab(window: BrowserWindow, text: string): Promise<void> {
  await window.webContents.executeJavaScript(`
    (() => {
      const buttons = [...document.querySelectorAll('button.tab')];
      const button = buttons.find((item) => item.textContent && item.textContent.includes(${JSON.stringify(text)}));
      if (button) button.click();
      return Boolean(button);
    })()
  `);
  await delay(250);
}

async function clickTreeRoot(window: BrowserWindow, text: string): Promise<boolean> {
  const clicked = await window.webContents.executeJavaScript(`
    (() => {
      const buttons = [...document.querySelectorAll('button.tree-root')];
      const button = buttons.find((item) => item.textContent && item.textContent.includes(${JSON.stringify(text)}));
      if (button) button.click();
      return Boolean(button);
    })()
  `);
  await delay(250);
  return Boolean(clicked);
}

async function clickButtonContaining(window: BrowserWindow, text: string): Promise<boolean> {
  const clicked = await window.webContents.executeJavaScript(`
    (() => {
      const buttons = [...document.querySelectorAll('button')];
      const button = buttons.find((item) => item.textContent && item.textContent.includes(${JSON.stringify(text)}));
      if (button) button.click();
      return Boolean(button);
    })()
  `);
  await delay(250);
  return Boolean(clicked);
}

async function runWorkflowVerification(window: BrowserWindow): Promise<void> {
  const outputDir = path.join(process.cwd(), 'artifacts', 'workflow');
  await fs.mkdir(outputDir, { recursive: true });
  window.show();
  window.focus();
  window.setSize(1440, 900);
  window.center();
  await waitForSelector(window, '.studio-shell');
  const steps: Array<{ name: string; status: 'passed' | 'failed'; detail: string }> = [];

  async function step(name: string, action: () => Promise<unknown>): Promise<void> {
    try {
      const detail = await action();
      steps.push({ name, status: 'passed', detail: detail === undefined ? 'OK' : JSON.stringify(detail) });
    } catch (error) {
      steps.push({ name, status: 'failed', detail: error instanceof Error ? error.message : String(error) });
    }
  }

  await step('Top menu tabs switch to their own ribbon pages', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const expectations = {
      '프로젝트': ['새로 만들기', '연결'],
      '편집': ['잘라내기', '복제'],
      '보기': ['태그 브라우저', '화면 관리자'],
      '삽입': ['태그 끌어오기', '이미지'],
      '정렬': ['가로 분포', '아래쪽'],
      '오브젝트': ['그룹 해제', '숨기기'],
      '미리보기': ['시뮬레이터', '미리보기'],
      '검증': ['검증 실행', '검증 센터'],
      '전송': ['Runtime 번들', '패키지'],
      '도구': ['레시피', '보안'],
      '도움말': ['사용 설명서', '검증 문서']
    };
    const checked = [];
    for (const [label, required] of Object.entries(expectations)) {
      const tab = [...document.querySelectorAll('.menu-tabs button')].find((button) => button.textContent && button.textContent.trim() === label);
      if (!tab) throw new Error('Menu tab not found: ' + label);
      tab.click();
      await sleep(120);
      if (!tab.classList.contains('active')) throw new Error('Menu tab did not become active: ' + label);
      const ribbonText = document.querySelector('.studio-ribbon')?.textContent ?? '';
      for (const text of required) {
        if (!ribbonText.includes(text)) throw new Error(label + ' ribbon did not show ' + text);
      }
      checked.push(label);
    }
    return { checked };
  `));

  await step('Visible ribbon buttons are clickable or explicitly disabled', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const skipNativeDialog = new Set(['열기', '저장', '다른 이름', '전송', '패키지', 'Runtime 번들']);
    const skipDestructive = new Set(['새로 만들기']);
    const clicked = [];
    const skipped = [];
    const disabled = [];
    for (const tab of [...document.querySelectorAll('.menu-tabs button')]) {
      const menu = tab.textContent.trim();
      tab.click();
      await sleep(120);
      for (const button of [...document.querySelectorAll('.studio-ribbon .ribbon-tool')]) {
        const label = button.textContent.trim();
        if (!label) throw new Error('Ribbon button without label in ' + menu);
        if (button.disabled) {
          disabled.push(menu + '/' + label);
          continue;
        }
        if (skipNativeDialog.has(label) || skipDestructive.has(label)) {
          skipped.push(menu + '/' + label);
          continue;
        }
        button.click();
        clicked.push(menu + '/' + label);
        await sleep(160);
      }
    }
    if (clicked.length < 25) throw new Error('Too few ribbon buttons were exercised: ' + clicked.length);
    return { clicked: clicked.length, skipped, disabled };
  `));

  await step('Project Explorer nodes open editors', async () => {
    const targets = [
      ['연결', '연결 편집기'],
      ['알람', '알람 편집기'],
      ['트렌드', '트렌드 편집기'],
      ['레시피', '레시피 편집기'],
      ['리소스', '리소스 편집기'],
      ['사용자 및 보안', '사용자 및 보안'],
      ['스크립트', '스크립트'],
      ['검증 센터', '검증 센터']
    ];
    for (const [treeLabel, tabLabel] of targets) {
      const clicked = await clickTreeRoot(window, treeLabel);
      if (!clicked) throw new Error(`Tree node not found: ${treeLabel}`);
      await assertTab(window, tabLabel);
    }
    return { checked: targets.length };
  });

  await step('Screen add, rename, delete and Preview screen navigation work', async () => {
    await executePage(window, `
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const byText = (selector, text) => [...document.querySelectorAll(selector)].find((item) => item.textContent && item.textContent.includes(text));
      byText('.menu-tabs button', '보기')?.click();
      await sleep(120);
      byText('.studio-ribbon .ribbon-tool', '화면 관리자')?.click();
      await sleep(200);
      if (![...document.querySelectorAll('button.tab')].some((tab) => tab.textContent && tab.textContent.includes('화면 관리자'))) {
        throw new Error('Screen Manager tab did not open.');
      }
    `);
    const before = studio.current().screens.length;
    let project = studio.createScreen('Verify Source', 'base');
    const source = project.screens.at(-1)!;
    project = studio.createScreen('Verify Target', 'base');
    const target = project.screens.at(-1)!;
    project = studio.renameScreen(source.id, 'Verify Source Renamed');
    const renamed = project.screens.find((screen) => screen.id === source.id)!;
    project = studio.saveScreen({
      ...renamed,
      elements: [{
        id: 'verify-page-link',
        kind: 'pageLink',
        x: 80,
        y: 80,
        width: 240,
        height: 90,
        label: 'Go Target',
        targetScreenId: target.id
      }],
      updatedAt: Date.now()
    });
    const savedSource = project.screens.find((screen) => screen.id === source.id);
    const link = savedSource?.elements.find((element) => element.id === 'verify-page-link');
    if (project.screens.length !== before + 2) throw new Error('Screen create did not persist.');
    if (savedSource?.name !== 'Verify Source Renamed') throw new Error('Screen rename did not persist.');
    if (link?.targetScreenId !== target.id) throw new Error('Page link target was not saved.');
    project = studio.deleteScreen(source.id);
    project = studio.deleteScreen(target.id);
    if (project.screens.some((screen) => screen.id === source.id || screen.id === target.id)) throw new Error('Screen delete did not persist.');
    runtime.setProject(project);
    await executePage(window, `
      const byText = (selector, text) => [...document.querySelectorAll(selector)].find((item) => item.textContent && item.textContent.includes(text));
      byText('.menu-tabs button', '미리보기')?.click();
      byText('.studio-ribbon .ribbon-tool', '미리보기')?.click();
    `);
    return { before, after: project.screens.length, pageLinkTarget: target.id };
  });

  await step('Screen Editor object add, duplicate, lock, hide, delete and save', async () => {
    await activateTab(window, 'Main');
    return executePage(window, `
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const byText = (selector, text) => [...document.querySelectorAll(selector)].find((item) => item.textContent && item.textContent.includes(text));
      const before = document.querySelectorAll('.object-list-row').length;
      const textTool = byText('.object-tile-grid button', '텍스트');
      if (!textTool) throw new Error('Text object tool was not available.');
      textTool.click();
      await sleep(250);
      const afterAdd = document.querySelectorAll('.object-list-row').length;
      if (afterAdd <= before) throw new Error('Object add did not change the object list.');
      const duplicate = [...document.querySelectorAll('.screen-editor-toolbar button')].find((button) => button.title && button.title.includes('복제'));
      if (!duplicate) throw new Error('Duplicate button was not available.');
      duplicate.click();
      await sleep(250);
      const afterDuplicate = document.querySelectorAll('.object-list-row').length;
      if (afterDuplicate <= afterAdd) throw new Error('Duplicate did not create an object.');
      const selectFirst = () => document.querySelector('.object-list-row:first-child .object-list-main');
      const toggleAt = (index) => [...document.querySelectorAll('.object-list-row:first-child .layer-toggle')][index];
      selectFirst()?.click();
      await sleep(120);
      let lock = toggleAt(0);
      let hide = toggleAt(1);
      if (!lock || !hide) throw new Error('Layer lock/hide buttons were not available.');
      lock.click();
      await sleep(150);
      lock = toggleAt(0);
      if (!lock) throw new Error('Layer lock button disappeared.');
      lock.click();
      await sleep(150);
      hide.click();
      await sleep(150);
      hide = toggleAt(1);
      if (!hide) throw new Error('Layer hide button disappeared.');
      hide.click();
      selectFirst()?.click();
      await sleep(150);
      const save = [...document.querySelectorAll('.screen-editor-toolbar button')].find((button) => button.title && button.title.includes('저장'));
      if (!save) throw new Error('Screen save button was not available.');
      save.click();
      await sleep(350);
      const saved = await window.oryx.screens.get('screen-main');
      if (saved.elements.length < afterDuplicate) throw new Error('Saved screen did not keep added objects.');
      const del = [...document.querySelectorAll('.screen-editor-toolbar button')].find((button) => button.title && button.title.includes('삭제'));
      if (!del) throw new Error('Delete button was not available.');
      del.click();
      await sleep(200);
      const afterDelete = document.querySelectorAll('.object-list-row').length;
      if (afterDelete >= afterDuplicate) throw new Error('Delete did not remove the selected object.');
      return { before, afterAdd, afterDuplicate, afterDelete, saved: saved.elements.length };
    `);
  });

  await step('Tag Browser filters and Cross Reference opens selected object', async () => {
    await activateTab(window, '태그 브라우저');
    return executePage(window, `
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const byText = (selector, text) => [...document.querySelectorAll(selector)].find((item) => item.textContent && item.textContent.includes(text));
      const group = byText('.tag-group-tree button', 'PLC1/PUMP');
      if (!group) throw new Error('PLC1/PUMP group filter was not visible.');
      group.click();
      await sleep(150);
      const tag = byText('.tag-browser-row', 'PUMP_RUNNING');
      if (!tag) throw new Error('PUMP_RUNNING was not visible after group filtering.');
      tag.click();
      await sleep(150);
      const refs = document.querySelectorAll('.xref-inline tbody tr, .xref-inline .reference-row, .xref-inline button').length;
      const cross = byText('button', 'Cross Reference');
      if (!cross) throw new Error('Cross Reference button was not visible.');
      cross.click();
      await sleep(250);
      const tabOpen = [...document.querySelectorAll('button.tab')].some((tab) => tab.textContent && tab.textContent.includes('Cross Reference'));
      if (!tabOpen) throw new Error('Cross Reference tab did not open.');
      return { refs, tabOpen };
    `);
  });

  await step('Recipe, Resource and Security editors persist via IPC', async () => executePage(window, `
    const project = await window.oryx.project.current();
    const recipeId = 'verify-recipe-' + Date.now();
    const resourceId = 'verify-resource-' + Date.now();
    const recipes = [...project.recipes, { id: recipeId, name: 'Verify Recipe', description: 'Workflow E2E', tagNames: ['FLOW_RATE'] }];
    await window.oryx.recipes.save(recipes);
    const withRecipe = await window.oryx.project.current();
    if (!withRecipe.recipes.some((item) => item.id === recipeId)) throw new Error('Recipe save did not persist.');
    await window.oryx.resources.save([...withRecipe.studioResources, { id: resourceId, name: 'Verify Image', type: 'image', path: 'resources/verify.png', updatedAt: Date.now() }]);
    const withResource = await window.oryx.project.current();
    if (!withResource.studioResources.some((item) => item.id === resourceId)) throw new Error('Resource save did not persist.');
    const users = withResource.users.map((user) => user.id === 'user-operator' ? { ...user, displayName: 'Operator Verified' } : user);
    await window.oryx.security.saveUsers(users);
    const withSecurity = await window.oryx.project.current();
    if (!withSecurity.users.some((user) => user.displayName === 'Operator Verified')) throw new Error('Security save did not persist.');
    return { recipeId, resourceId, user: 'Operator Verified' };
  `));

  await step('Validation run and evidence export produce a file path', async () => executePage(window, `
    const run = await window.oryx.validation.run();
    const evidencePath = await window.oryx.validation.exportEvidence();
    if (!evidencePath || !String(evidencePath).includes('artifacts') || !String(evidencePath).endsWith('.md')) throw new Error('Evidence export path was not returned.');
    return { issues: run.issues.length, evidencePath };
  `));

  await writeJsonArtifact(outputDir, 'workflow-summary.json', {
    generatedAt: new Date().toISOString(),
    status: steps.some((item) => item.status === 'failed') ? 'failed' : 'passed',
    steps
  });
  app.exit(steps.some((item) => item.status === 'failed') ? 1 : 0);
}

type FeatureCheckStatus = 'passed' | 'failed' | 'skipped' | 'warning';

interface FeatureCheck {
  name: string;
  status: FeatureCheckStatus;
  detail: string;
}

async function runFeatureVerification(window: BrowserWindow): Promise<void> {
  const outputDir = path.join(process.cwd(), 'artifacts', 'features');
  await fs.mkdir(outputDir, { recursive: true });
  window.show();
  window.focus();
  window.setSize(1440, 900);
  window.center();
  await waitForSelector(window, '.studio-shell');

  const checks: FeatureCheck[] = [];
  const liveXgtProfiles = await loadEnabledXgtProfiles();
  const check = async (name: string, action: () => Promise<unknown>, statusOnSuccess: FeatureCheckStatus = 'passed'): Promise<void> => {
    try {
      const detail = await action();
      let status = statusOnSuccess;
      let detailPayload = detail;
      if (detail && typeof detail === 'object' && '__status' in detail) {
        const { __status, ...rest } = detail as Record<string, unknown> & { __status?: FeatureCheckStatus };
        if (__status) status = __status;
        detailPayload = rest;
      }
      checks.push({ name, status, detail: detailPayload === undefined ? 'OK' : JSON.stringify(detailPayload) });
      console.log(`[features] ${status}: ${name}`);
    } catch (error) {
      checks.push({ name, status: 'failed', detail: error instanceof Error ? error.message : String(error) });
      console.error(`[features] failed: ${name}`);
    }
    await writeJsonArtifact(outputDir, 'feature-summary.partial.json', { generatedAt: new Date().toISOString(), checks });
  };

  await check('Public preload API exposes every documented function', async () => executePage(window, `
    const required = [
      'app.mode',
      'project.current',
      'project.new',
      'project.open',
      'project.save',
      'project.saveAs',
      'project.validate',
      'studio.layout.get',
      'studio.layout.save',
      'studio.layout.reset',
      'studio.commands.list',
      'studio.commands.execute',
      'studio.search.global',
      'editor.preferences.get',
      'editor.preferences.save',
      'editor.library.getPreferences',
      'editor.library.savePreferences',
      'editor.presets.list',
      'editor.presets.apply',
      'deploy.createBundle',
      'license.current',
      'license.verify',
      'connections.list',
      'connections.save',
      'connections.test',
      'tags.list',
      'tags.save',
      'tags.saveGroups',
      'tags.write',
      'tags.subscribe',
      'tags.importCsv',
      'tags.exportCsv',
      'tags.validateAddress',
      'tags.suggestObjects',
      'screens.list',
      'screens.get',
      'screens.save',
      'screens.create',
      'screens.duplicate',
      'screens.rename',
      'screens.delete',
      'screens.setType',
      'symbols.list',
      'symbols.save',
      'symbols.createInstance',
      'symbols.createFromSelection',
      'symbols.createWizardInstance',
      'symbols.favorites.list',
      'symbols.favorites.save',
      'symbols.preview.render',
      'templates.list',
      'templates.apply',
      'validation.run',
      'validation.exportEvidence',
      'recipes.save',
      'resources.save',
      'resources.importFile',
      'scripts.list',
      'scripts.save',
      'security.saveUsers',
      'preview.start',
      'preview.stop',
      'preview.status',
      'runtime.start',
      'runtime.stop',
      'runtime.status',
      'runtime.diagnostics',
      'runtime.health',
      'auth.login',
      'auth.logout',
      'auth.current',
      'auth.changePassword',
      'auth.lockUser',
      'auth.unlockUser',
      'audit.list',
      'audit.export',
      'audit.verify',
      'records.list',
      'records.get',
      'records.export',
      'signatures.list',
      'signatures.sign',
      'alarms.list',
      'alarms.ack',
      'alarms.rules',
      'alarms.saveRules',
      'trends.save',
      'history.query'
    ];
    const missing = required.filter((path) => {
      const value = path.split('.').reduce((target, key) => target && target[key], window.oryx);
      return typeof value !== 'function';
    });
    if (missing.length) throw new Error('Missing API functions: ' + missing.join(', '));
    return { checked: required.length };
  `));

  await check('Studio shell, ribbon, docks, inspector and bottom panel render', async () => executePage(window, `
    const selectors = ['.studio-titlebar', '.menu-tabs', '.studio-ribbon', '.left-dock', '.editor-host', '.properties.inspector-panel', '.output-panel.bottom-dock', '.status-bar'];
    const missing = selectors.filter((selector) => !document.querySelector(selector));
    if (missing.length) throw new Error('Missing shell selectors: ' + missing.join(', '));
    const menuCount = document.querySelectorAll('.menu-tabs button').length;
    const ribbonButtonCount = document.querySelectorAll('.studio-ribbon .ribbon-tool').length;
    const treeCount = document.querySelectorAll('.project-tree .tree-root').length;
    if (menuCount < 10) throw new Error('Expected at least 10 menu tabs, got ' + menuCount);
    if (ribbonButtonCount < 4) throw new Error('Ribbon did not show actionable buttons.');
    if (treeCount < 8) throw new Error('Project tree is too sparse.');
    const language = document.querySelector('.studio-titlebar > .title-right > select');
    if (!language || language.options.length < 2) throw new Error('Language selector is missing.');
    const theme = document.querySelector('.studio-titlebar .theme-select');
    if (!theme || theme.options.length !== 3) throw new Error('Theme selector is missing.');
    return {
      menuCount,
      ribbonButtonCount,
      treeCount,
      languages: [...language.options].map((item) => item.value),
      themes: [...theme.options].map((item) => item.value)
    };
  `));

  await check('Korean localization covers ribbon, connections, inspector tabs and signature meanings', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const language = document.querySelector('.studio-titlebar > .title-right > select');
    if (!language) throw new Error('Language selector is missing.');
    language.value = 'ko';
    language.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(250);
    const menuText = [...document.querySelectorAll('.menu-tabs button')].map((button) => button.textContent.trim()).join('|');
    if (!menuText.includes('프로젝트') || !menuText.includes('도구')) throw new Error('Ribbon menu did not switch to Korean: ' + menuText);
    const inspectorTabContainer = document.querySelector('.properties.inspector-panel .inspector-tabs');
    if (!inspectorTabContainer) throw new Error('Inspector tabs container is missing.');
    const initialTabs = [...inspectorTabContainer.querySelectorAll('button')];
    if (initialTabs.length !== 6) throw new Error('Inspector tab count changed on the screen editor: ' + initialTabs.length);
    const initialParent = inspectorTabContainer.getBoundingClientRect();
    const initiallyClipped = initialTabs.filter((button) => {
      const rect = button.getBoundingClientRect();
      return rect.top < initialParent.top - 1 || rect.bottom > initialParent.bottom + 1 || rect.left < initialParent.left - 1 || rect.right > initialParent.right + 1;
    }).map((button) => button.textContent.trim());
    if (initiallyClipped.length) throw new Error('Inspector tabs are clipped: ' + initiallyClipped.join(', '));
    const initialSecurityTab = initialTabs.find((button) => button.textContent && button.textContent.includes('보안'));
    if (!initialSecurityTab) throw new Error('Korean security tab was not visible.');
    initialSecurityTab.click();
    await sleep(150);
    const initialInspectorText = document.querySelector('.properties.inspector-panel')?.innerText ?? '';
    const initialRawMeanings = ['responsibility', 'approval', 'review', 'acknowledgement', 'authorship'].filter((text) => initialInspectorText.includes(text));
    if (initialRawMeanings.length) throw new Error('Signature meanings still show raw enum values: ' + initialRawMeanings.join(', '));
    const connectionsButton = [...document.querySelectorAll('button')].find((button) => button.textContent && button.textContent.includes('연결'));
    if (!connectionsButton) throw new Error('Korean Connections command was not visible.');
    connectionsButton.click();
    await sleep(350);
    const editorText = document.querySelector('.editor-panel')?.innerText ?? '';
    const forbiddenConnectionText = ['Connections', 'Host', 'Preset', 'not tested'].filter((text) => editorText.includes(text));
    if (forbiddenConnectionText.length) throw new Error('Connections editor still has English chrome: ' + forbiddenConnectionText.join(', '));
    return { menuText, checkedTabs: initialTabs.map((button) => button.textContent.trim()) };
    const mainScreen = document.querySelector('.tree-leaf-main');
    if (mainScreen) mainScreen.click();
    await sleep(300);
    const firstObject = document.querySelector('.object-list-row:first-child .object-list-main');
    if (firstObject) firstObject.click();
    await sleep(150);
    const tabs = initialTabs;
    const parent = document.querySelector('.inspector-tabs')?.getBoundingClientRect();
    if (!parent) throw new Error('Inspector tabs container is missing.');
    const clipped = tabs.filter((button) => {
      const rect = button.getBoundingClientRect();
      return rect.top < parent.top - 1 || rect.bottom > parent.bottom + 1 || rect.left < parent.left - 1 || rect.right > parent.right + 1;
    }).map((button) => button.textContent.trim());
    if (clipped.length) throw new Error('Inspector tabs are clipped: ' + clipped.join(', '));
    const securityTab = tabs.find((button) => button.textContent && button.textContent.includes('보안'));
    if (!securityTab) throw new Error('Korean security tab was not visible.');
    securityTab.click();
    await sleep(150);
    const inspectorText = document.querySelector('.properties.inspector-panel')?.innerText ?? '';
    const rawMeanings = ['responsibility', 'approval', 'review', 'acknowledgement', 'authorship'].filter((text) => inspectorText.includes(text));
    if (rawMeanings.length) throw new Error('Signature meanings still show raw enum values: ' + rawMeanings.join(', '));
    return { menuText, checkedTabs: tabs.map((button) => button.textContent.trim()) };
  `));

  await check('Studio theme selector applies immediately and persists locally', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const mainScreen = document.querySelector('.tree-leaf-main');
    if (mainScreen) {
      mainScreen.click();
      await sleep(250);
    }
    const picker = document.querySelector('.studio-titlebar .theme-select');
    if (!picker) throw new Error('Theme selector was not rendered.');
    const pickerLabel = document.querySelector('.studio-titlebar .theme-picker-label')?.textContent?.trim() ?? '';
    if (!/테마|Theme/.test(pickerLabel)) throw new Error('Theme selector label was not visible: ' + pickerLabel);
    const sidebarResizer = document.querySelector('.sidebar-resizer');
    if (!sidebarResizer) throw new Error('Left sidebar resizer was not rendered.');
    const original = localStorage.getItem('oryx-theme');
    const valid = ['industrial-dark', 'soft-dark', 'light'];
    const restore = valid.includes(original) ? original : 'industrial-dark';
    const apply = async (theme) => {
      picker.value = theme;
      picker.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(90);
      if (document.documentElement.dataset.theme !== theme) throw new Error('Theme dataset did not update to ' + theme);
      if (localStorage.getItem('oryx-theme') !== theme) throw new Error('Theme localStorage did not update to ' + theme);
      const shellColor = getComputedStyle(document.querySelector('.studio-shell')).backgroundColor;
      if (!shellColor) throw new Error('Studio shell theme color could not be read.');
      return shellColor;
    };
    const lightShell = await apply('light');
    const nearBlack = (color) => {
      const match = /rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/.exec(color || '');
      if (!match) return false;
      const luminance = Number(match[1]) * 0.2126 + Number(match[2]) * 0.7152 + Number(match[3]) * 0.0722;
      return luminance < 45;
    };
    const chromeSelectors = ['.screen-canvas-wrap', '.object-list-panel', '.properties.inspector-panel', '.bottom-dock'];
    const darkChrome = chromeSelectors
      .map((selector) => {
        const element = document.querySelector(selector);
        if (!element) throw new Error('Theme verification selector missing: ' + selector);
        return { selector, background: getComputedStyle(element).backgroundColor };
      })
      .filter((item) => nearBlack(item.background));
    if (darkChrome.length) throw new Error('Light theme left near-black Studio chrome: ' + JSON.stringify(darkChrome));
    const rgb = (color) => {
      const match = /rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/.exec(color || '');
      if (!match) return [0, 0, 0];
      return [Number(match[1]), Number(match[2]), Number(match[3])];
    };
    const luminance = ([r, g, b]) => {
      const linear = [r, g, b].map((value) => {
        const channel = value / 255;
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
    };
    const contrast = (a, b) => {
      const high = Math.max(luminance(rgb(a)), luminance(rgb(b)));
      const low = Math.min(luminance(rgb(a)), luminance(rgb(b)));
      return (high + 0.05) / (low + 0.05);
    };
    const sidebarBackground = getComputedStyle(document.querySelector('.left-dock')).backgroundColor;
    const lowContrastSidebar = [...document.querySelectorAll('.left-dock .tree-root, .left-dock .tree-leaf-main, .left-dock .tree-leaf')]
      .filter((element) => element.getBoundingClientRect().width > 0 && element.textContent.trim())
      .slice(0, 12)
      .map((element) => ({ text: element.textContent.trim(), color: getComputedStyle(element).color }))
      .filter((item) => contrast(item.color, sidebarBackground) < 4.5);
    if (lowContrastSidebar.length) throw new Error('Light theme sidebar text contrast is too low: ' + JSON.stringify(lowContrastSidebar.slice(0, 4)));
    const leftDock = document.querySelector('.left-dock');
    const beforeSidebarWidth = leftDock.getBoundingClientRect().width;
    const resizerRect = sidebarResizer.getBoundingClientRect();
    const dragDelta = beforeSidebarWidth > 340 ? -48 : 48;
    sidebarResizer.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: resizerRect.left + 3, clientY: resizerRect.top + 30 }));
    window.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, buttons: 1, clientX: resizerRect.left + 3 + dragDelta, clientY: resizerRect.top + 30 }));
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: resizerRect.left + 3 + dragDelta, clientY: resizerRect.top + 30 }));
    await sleep(120);
    const afterSidebarWidth = leftDock.getBoundingClientRect().width;
    if (Math.abs(afterSidebarWidth - beforeSidebarWidth) < 24) {
      throw new Error('Left sidebar resizer did not change panel width. before=' + beforeSidebarWidth + ' after=' + afterSidebarWidth);
    }
    const backgroundInput = document.querySelector('.screen-background-control input');
    if (!backgroundInput) throw new Error('Screen background color control was not visible.');
    const originalBackground = backgroundInput.value;
    const setInputValue = (input, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter ? setter.call(input, value) : input.value = value;
    };
    setInputValue(backgroundInput, '#f7fafc');
    backgroundInput.dispatchEvent(new Event('input', { bubbles: true }));
    backgroundInput.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(120);
    const canvas = document.querySelector('.screen-canvas-wrap canvas');
    const context = canvas?.getContext?.('2d');
    if (!context) throw new Error('Canvas context was not readable for light theme pixel verification.');
    const pixel = [...context.getImageData(9, 9, 1, 1).data];
    const pixelLuminance = pixel[0] * 0.2126 + pixel[1] * 0.7152 + pixel[2] * 0.0722;
    if (pixelLuminance < 180) throw new Error('Light screen background color did not render brightly: ' + pixel.join(','));
    setInputValue(backgroundInput, originalBackground);
    backgroundInput.dispatchEvent(new Event('input', { bubbles: true }));
    backgroundInput.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(80);
    const softShell = await apply('soft-dark');
    const darkShell = await apply('industrial-dark');
    await apply(restore);
    return { lightShell, softShell, darkShell, restored: restore, pickerLabel, sidebarWidth: afterSidebarWidth, options: [...picker.options].map((item) => item.value) };
  `));

  await check('Vector symbol metadata and library preferences are available', async () => executePage(window, `
    const project = await window.oryx.project.current();
    const preferences = await window.oryx.editor.library.getPreferences();
    const favorites = await window.oryx.symbols.favorites.list();
    const preview = await window.oryx.symbols.preview.render('symbol-3d-centrifugal-pump');
    if (!project.vectorSymbols || project.vectorSymbols.length < 20) throw new Error('Vector symbol metadata is too sparse.');
    if (!preferences.showVectorOnly) throw new Error('Vector-only library preference should be enabled by default.');
    if (!favorites.length) throw new Error('Default favorites are missing.');
    if (!preview?.isVector || preview.thumbnailKind !== 'centrifugalPump') throw new Error('Vector preview metadata is invalid.');
    return { vectorSymbols: project.vectorSymbols.length, favorites: favorites.length, preview };
  `));

  await check('Canvas target resolution does not auto-scale when the app window is resized', async () => {
    await activateTab(window, 'Main Process');
    const measure = () => executePage(window, `
      const canvas = document.querySelector('.screen-canvas-wrap canvas');
      const project = await window.oryx.project.current();
      const screen = project.screens.find((item) => item.id === 'screen-main') ?? project.screens[0];
      if (!canvas || !screen) throw new Error('Canvas or screen was not available.');
      const rect = canvas.getBoundingClientRect();
      return { canvasWidth: Math.round(rect.width), canvasHeight: Math.round(rect.height), screenWidth: screen.width, screenHeight: screen.height };
    `) as Promise<{ canvasWidth: number; canvasHeight: number; screenWidth: number; screenHeight: number }>;
    window.setSize(1440, 900);
    await delay(350);
    const before = await measure();
    window.setSize(1800, 1000);
    await delay(650);
    const after = await measure();
    if (before.canvasWidth !== after.canvasWidth || before.canvasHeight !== after.canvasHeight) {
      throw new Error(`Canvas scaled with window resize: before ${before.canvasWidth}x${before.canvasHeight}, after ${after.canvasWidth}x${after.canvasHeight}.`);
    }
    if (after.canvasWidth !== after.screenWidth || after.canvasHeight !== after.screenHeight) {
      throw new Error(`100% zoom is not 1:1 target resolution: canvas ${after.canvasWidth}x${after.canvasHeight}, screen ${after.screenWidth}x${after.screenHeight}.`);
    }
    window.setSize(1440, 900);
    await delay(250);
    return { before, after };
  });

  await check('Menu tabs and ribbon buttons are clickable or explicitly disabled/skipped', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const isVisible = (element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const nativeDialogHints = ['New', 'Open', 'Save', 'Save As', 'Deploy', 'Package', 'Runtime', '새로', '열기', '저장', '다른 이름', '전송', '패키지'];
    const clicked = [];
    const skipped = [];
    const disabled = [];
    for (const tab of [...document.querySelectorAll('.menu-tabs button')]) {
      tab.click();
      await sleep(100);
      if (!tab.classList.contains('active')) throw new Error('Menu tab did not activate: ' + tab.textContent.trim());
      for (const button of [...document.querySelectorAll('.studio-ribbon .ribbon-tool')].filter(isVisible)) {
        const label = button.textContent.trim();
        if (button.disabled) {
          disabled.push(label || button.title || 'disabled');
          continue;
        }
        if (nativeDialogHints.some((hint) => label.includes(hint) || button.title.includes(hint))) {
          skipped.push(label || button.title);
          continue;
        }
        button.click();
        clicked.push(label || button.title);
        await sleep(130);
      }
    }
    if (clicked.length < 25) throw new Error('Too few ribbon buttons clicked: ' + clicked.length);
    return { clicked: clicked.length, skipped, disabled };
  `));

  await check('Project tree clickable nodes open editor tabs', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const clicked = [];
    for (const button of [...document.querySelectorAll('.project-tree .tree-root')].filter((item) => !item.disabled)) {
      button.click();
      await sleep(130);
      const active = document.querySelector('.tab.active');
      if (!active) throw new Error('No active tab after clicking project tree node: ' + button.textContent.trim());
      clicked.push({ node: button.textContent.trim(), activeTab: active.textContent.trim() });
    }
    if (clicked.length < 8) throw new Error('Too few project tree nodes clicked: ' + clicked.length);
    return { clicked };
  `));

  await check('Dock layout, command registry and global search work', async () => executePage(window, `
    const layout = await window.oryx.studio.layout.get();
    if (!layout.panels || layout.panels.length < 5) throw new Error('Dock layout panels are missing.');
    const saved = await window.oryx.studio.layout.save({ ...layout, name: 'Feature Verification Layout' });
    if (saved.name !== 'Feature Verification Layout') throw new Error('Dock layout save did not echo the change.');
    const reset = await window.oryx.studio.layout.reset();
    if (!reset.panels || reset.panels.length < 5) throw new Error('Dock layout reset failed.');
    const commands = await window.oryx.studio.commands.list();
    const enabled = commands.filter((command) => command.enabled);
    const failedCommands = enabled.filter((command) => !window.oryx.studio.commands.execute(command.id));
    if (commands.length < 25) throw new Error('Command registry is too small.');
    if (failedCommands.length) throw new Error('Enabled commands refused execution: ' + failedCommands.map((item) => item.id).join(', '));
    const search = await window.oryx.studio.search.global('PUMP');
    if (!search.length) throw new Error('Global search did not find PUMP references.');
    return { commands: commands.length, search: search.length };
  `));

  await check('Authoring presets, tag suggestions and symbol wizard APIs work', async () => executePage(window, `
    const preferences = await window.oryx.editor.preferences.get();
    const savedPreferences = await window.oryx.editor.preferences.save({ ...preferences, snapGrid: 8, objectSnap: true, smartGuides: true });
    if (savedPreferences.snapGrid !== 8 || savedPreferences.objectSnap !== true) throw new Error('Editor preferences did not save.');
    const presets = await window.oryx.editor.presets.list();
    if (!presets.some((preset) => preset.id === 'pump-run')) throw new Error('Pump preset is missing.');
    const element = {
      id: 'feature-preset-pump',
      kind: 'pump',
      x: 0,
      y: 0,
      width: 200,
      height: 140,
      label: 'Feature Pump',
      bindings: { stateTag: 'PUMP101.RUN' },
      rules: []
    };
    const withPreset = await window.oryx.editor.presets.apply(element, 'pump-run', 'PUMP101.RUN');
    if (!withPreset.rules?.[0]?.effects?.some((effect) => effect.type === 'rotate')) throw new Error('Pump preset did not create a rotate effect.');
    const original = await window.oryx.project.current();
    const baseConnection = original.connections[0]?.id ?? 'conn-sim';
    const tags = [
      ...original.tags,
      { ...original.tags[0], id: 'feature-pump-run', name: 'PUMP101.RUN', type: 'boolean', dataFormat: 'bool', address: 'P0000', connectionId: baseConnection, writable: true, value: 1, initialValue: 0, updatedAt: Date.now() },
      { ...original.tags[0], id: 'feature-pump-cmd', name: 'PUMP101.CMD', type: 'boolean', dataFormat: 'bool', address: 'P0001', connectionId: baseConnection, writable: true, value: 0, initialValue: 0, updatedAt: Date.now() },
      { ...original.tags[0], id: 'feature-pump-current', name: 'PUMP101.CURRENT', type: 'number', dataFormat: 'real32', address: 'D202', connectionId: baseConnection, writable: false, value: 12.4, initialValue: 0, updatedAt: Date.now() }
    ];
    try {
      await window.oryx.tags.save(tags);
      const suggestions = await window.oryx.tags.suggestObjects(['PUMP101.RUN', 'PUMP101.CMD', 'PUMP101.CURRENT']);
      if (!suggestions.some((item) => item.kind === 'pump')) throw new Error('Pump tag group did not suggest a pump object.');
      let project = await window.oryx.symbols.createWizardInstance({
        screenId: 'screen-main',
        symbolKind: 'pump',
        tagPrefix: 'PUMP101',
        label: 'Feature Pump Wizard',
        x: 80,
        y: 80,
        requireSignature: true
      });
      const screen = project.screens.find((item) => item.id === 'screen-main');
      const added = screen.elements.filter((item) => item.label.includes('Feature Pump Wizard') || item.bindings?.stateTag === 'PUMP101.RUN');
      if (!added.length) throw new Error('Symbol wizard did not add pump elements to the screen.');
      project = await window.oryx.symbols.createFromSelection('screen-main', added.map((item) => item.id), 'Feature Saved Symbol');
      if (!project.symbols.some((symbol) => symbol.name === 'Feature Saved Symbol')) throw new Error('Create symbol from selection failed.');
      return { presets: presets.length, suggestions: suggestions.length, wizardObjects: added.length };
    } finally {
      await window.oryx.tags.save(original.tags);
      await window.oryx.screens.save(original.screens.find((screen) => screen.id === 'screen-main') ?? original.screens[0]);
      await window.oryx.symbols.save(original.symbols);
      await window.oryx.editor.preferences.save(preferences);
    }
  `));

  await check('License verification API reports machine binding status', async () => executePage(window, `
    const result = await window.oryx.license.verify();
    if (!result.machineId || typeof result.machineMatched !== 'boolean') throw new Error('License verification did not include machine status.');
    return { valid: result.valid, signed: result.signed, machineMatched: result.machineMatched };
  `));

  await check('Screen CRUD, screen type, page link target and validation cleanup work', async () => executePage(window, `
    const before = (await window.oryx.screens.list()).length;
    let project = await window.oryx.screens.create('Feature Source', 'base');
    const source = project.screens[project.screens.length - 1];
    project = await window.oryx.screens.create('Feature Target', 'popup');
    const target = project.screens[project.screens.length - 1];
    project = await window.oryx.screens.setType(target.id, 'popup');
    const targetAfterType = project.screens.find((screen) => screen.id === target.id);
    if (!targetAfterType || targetAfterType.screenType !== 'popup' || !targetAfterType.popupOptions) throw new Error('Popup screen type did not persist.');
    project = await window.oryx.screens.rename(source.id, 'Feature Source Renamed');
    const renamed = project.screens.find((screen) => screen.id === source.id);
    if (!renamed || renamed.name !== 'Feature Source Renamed') throw new Error('Screen rename failed.');
    project = await window.oryx.screens.duplicate(source.id);
    const duplicate = project.screens[project.screens.length - 1];
    const linkElement = {
      id: 'feature-page-link',
      kind: 'pageLink',
      x: 40,
      y: 40,
      width: 180,
      height: 52,
      label: 'Feature Page Link',
      targetScreenId: target.id,
      rules: [{
        id: 'feature-nav-rule',
        name: 'Navigate on click',
        enabled: true,
        logic: 'AND',
        conditions: [{ id: 'feature-click', type: 'event', event: 'click' }],
        effects: [],
        actions: [{ id: 'feature-nav-action', type: 'screenNavigate', enabled: true, targetScreenId: target.id }]
      }]
    };
    await window.oryx.screens.save({ ...renamed, elements: [linkElement], updatedAt: Date.now() });
    const issuesWithRefs = await window.oryx.project.validate();
    if (issuesWithRefs.some((issue) => issue.severity === 'error' && String(issue.message).includes('Feature Page Link'))) {
      throw new Error('Valid page link was reported as invalid.');
    }
    await window.oryx.screens.delete(duplicate.id);
    await window.oryx.screens.delete(source.id);
    project = await window.oryx.screens.delete(target.id);
    const after = project.screens.length;
    if (after !== before) throw new Error('Screen cleanup did not return to baseline. before=' + before + ' after=' + after);
    return { before, after, source: source.id, target: target.id, duplicate: duplicate.id };
  `));

  await check('Screen editor UI add, duplicate, delete, inspector geometry edit and save work', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const original = await window.oryx.screens.get('screen-main');
    try {
      const screenLeaf = [...document.querySelectorAll('.tree-leaf-main')].find((item) => item.textContent && item.textContent.includes('Main'));
      if (screenLeaf) screenLeaf.click();
      await sleep(200);
      const tab = [...document.querySelectorAll('button.tab')].find((item) => item.textContent && item.textContent.includes('Main'));
      if (tab) tab.click();
      await sleep(200);
      if (!document.querySelector('.screen-workbench')) throw new Error('Main screen editor did not open.');
      const beforeRows = document.querySelectorAll('.object-list-row').length;
      const beforeIds = new Set(original.elements.map((element) => element.id));
      const tile = document.querySelector('.object-tile-grid button');
      if (!tile) throw new Error('Object library tile was not available.');
      tile.click();
      await sleep(250);
      const basicTab = document.querySelector('.inspector-tabs button');
      if (!basicTab) throw new Error('Inspector basic tab was not available.');
      basicTab.click();
      await sleep(150);
      const inputs = [...document.querySelectorAll('.inspector-section input[type="number"]')];
      if (inputs.length < 5) throw new Error('Inspector geometry inputs were not available.');
      const setValue = (input, value) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, String(value));
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      };
      setValue(inputs[2], 248);
      setValue(inputs[3], 96);
      setValue(inputs[4], 17);
      await sleep(200);
      const duplicate = [...document.querySelectorAll('.screen-editor-toolbar button')].find((button) => button.title.includes('Ctrl+D'));
      if (!duplicate) throw new Error('Duplicate toolbar button was not found.');
      const afterAddRows = document.querySelectorAll('.object-list-row').length;
      duplicate.click();
      await sleep(200);
      const afterDuplicateRows = document.querySelectorAll('.object-list-row').length;
      if (afterDuplicateRows <= afterAddRows) throw new Error('Duplicate toolbar button did not increase the object list.');
      const del = [...document.querySelectorAll('.screen-editor-toolbar button')].find((button) => button.title.includes('Delete'));
      if (!del) throw new Error('Delete toolbar button was not found.');
      const deleteTarget = document.querySelector('.object-list-row:first-child .object-list-main');
      if (!deleteTarget) throw new Error('Object list row was not available for delete selection.');
      deleteTarget.click();
      await sleep(150);
      del.click();
      await sleep(200);
      const afterDeleteRows = document.querySelectorAll('.object-list-row').length;
      if (afterDeleteRows >= afterDuplicateRows) throw new Error('Delete toolbar button did not reduce the object list.');
      const save = document.querySelector('.screen-editor-toolbar .save-screen');
      if (!save) throw new Error('Screen save toolbar button was not found.');
      save.click();
      await sleep(450);
      const saved = await window.oryx.screens.get('screen-main');
      const added = saved.elements.filter((element) => !beforeIds.has(element.id));
      if (added.length < 1) throw new Error('Expected at least one added object after add/duplicate/delete.');
      const edited = added.find((element) => Math.round(element.width) === 248 && Math.round(element.height) === 96 && Math.round(element.rotation ?? 0) === 17);
      if (!edited) {
        throw new Error('Inspector geometry edit did not persist.');
      }
      return { beforeRows, afterAddRows, afterDuplicateRows, afterDeleteRows, added: added.length, edited: edited.id };
    } finally {
      await window.oryx.screens.save(original);
    }
  `));

  await check('Tags save, write, CSV export/import and address validation work', async () => executePage(window, `
    const original = await window.oryx.project.current();
    const baseTag = original.tags[0];
    const featureTag = {
      ...baseTag,
      id: 'feature-tag',
      name: 'FEATURE_TAG',
      address: '%MW998',
      writable: true,
      readable: true,
      simulator: 'manual',
      value: 0,
      initialValue: 0,
      updatedAt: Date.now()
    };
    try {
      await window.oryx.tags.save([...original.tags, featureTag]);
      const written = await window.oryx.tags.write('FEATURE_TAG', 42);
      if (Number(written.value) !== 42) throw new Error('Writable tag value did not update.');
      const csv = await window.oryx.tags.exportCsv();
      if (!csv.includes('FEATURE_TAG')) throw new Error('Tag CSV export does not include the saved tag.');
      const imported = await window.oryx.tags.importCsv('name,type,address,connectionId,writable\\nFEATURE_IMPORTED,number,%MW999,' + baseTag.connectionId + ',true');
      if (!imported.tags.some((tag) => tag.name === 'FEATURE_IMPORTED')) throw new Error('Tag CSV import did not create FEATURE_IMPORTED.');
      const valid = await window.oryx.tags.validateAddress('%MW999', baseTag.connectionId);
      if (!valid.valid) throw new Error('Expected %MW999 to validate. ' + valid.message);
      return { written: written.value, exportedRows: csv.split('\\n').length, imported: true, normalized: valid.normalized };
    } finally {
      await window.oryx.tags.save(original.tags);
    }
  `));

  await check('Tag groups save and Tag Editor exposes tree groups plus address picker', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const original = await window.oryx.project.current();
    const originalPrompt = window.prompt;
    try {
      const projectRibbonTab = [...document.querySelectorAll('.menu-tabs button')].find((button) => button.textContent && (button.textContent.includes('프로젝트') || button.textContent.includes('Project')));
      if (projectRibbonTab) {
        projectRibbonTab.click();
        await sleep(150);
      }
      const tagButton = [...document.querySelectorAll('button')].find((button) => button.textContent && (button.textContent.trim() === '태그' || button.textContent.trim() === 'Tags'));
      if (!tagButton) throw new Error('Tag editor button was not visible.');
      tagButton.click();
      await sleep(350);
      if (!document.querySelector('.tag-group-tree')) throw new Error('Tag group tree was not rendered.');
      window.prompt = () => 'PLC1/FEATURE';
      const addGroupButton = document.querySelector('.tag-group-tree .panel-title button');
      if (!addGroupButton) throw new Error('Tag group add button was not rendered.');
      addGroupButton.click();
      await sleep(450);
      const projectAfterGroup = await window.oryx.project.current();
      if (!projectAfterGroup.tagGroups.some((group) => group.name === 'PLC1/FEATURE')) throw new Error('Tag group was not saved through the editor.');
      if (![...document.querySelectorAll('.tag-group-tree button')].some((button) => button.textContent.includes('PLC1/FEATURE'))) {
        throw new Error('Saved tag group did not appear in the tag tree.');
      }
      const addTagButton = [...document.querySelectorAll('.editor-heading button')].find((button) => button.textContent && (button.textContent.includes('태그 추가') || button.textContent.includes('Add Tag'))) ?? document.querySelector('.editor-heading .heading-actions button');
      if (!addTagButton) throw new Error('Add Tag button was not visible in Tag Editor.');
      addTagButton.click();
      await sleep(350);
      const picker = document.querySelector('.address-cell select');
      if (!picker) throw new Error('Address picker select was not rendered in Tag Editor.');
      const options = [...picker.options].map((option) => option.textContent.trim()).join('|');
      if (!options.includes('D200') && !options.includes('D00000') && !options.includes('40001')) {
        throw new Error('Address picker did not expose PLC address choices: ' + options);
      }
      window.prompt = originalPrompt;
      return { groups: document.querySelectorAll('.tag-group-tree button').length, addressOptions: options };
      {
      const group = { id: 'feature-group-tree', name: 'PLC1/FEATURE', parentId: original.tagGroups[0]?.id };
      await window.oryx.tags.saveGroups([...original.tagGroups.filter((item) => item.id !== group.id), group]);
      const projectRibbonTab = [...document.querySelectorAll('.menu-tabs button')].find((button) => button.textContent && (button.textContent.includes('프로젝트') || button.textContent.includes('Project')));
      if (projectRibbonTab) {
        projectRibbonTab.click();
        await sleep(150);
      }
      const tagButton = [...document.querySelectorAll('button')].find((button) => button.textContent && button.textContent.trim() === '태그');
      if (!tagButton) throw new Error('Korean Tag editor button was not visible.');
      tagButton.click();
      await sleep(350);
      if (!document.querySelector('.tag-group-tree')) throw new Error('Tag group tree was not rendered.');
      if (![...document.querySelectorAll('.tag-group-tree button')].some((button) => button.textContent.includes('PLC1/FEATURE'))) {
        throw new Error('Saved tag group did not appear in the tag tree.');
      }
      const picker = document.querySelector('.address-cell select');
      if (!picker) throw new Error('Address picker select was not rendered in Tag Editor.');
      const options = [...picker.options].map((option) => option.textContent.trim()).join('|');
      if (!options.includes('D200') && !options.includes('D00000') && !options.includes('40001')) {
        throw new Error('Address picker did not expose PLC address choices: ' + options);
      }
      return { groups: document.querySelectorAll('.tag-group-tree button').length, addressOptions: options };
      }
    } finally {
      window.prompt = originalPrompt;
      await window.oryx.tags.saveGroups(original.tagGroups);
      await window.oryx.tags.save(original.tags);
    }
  `));

  await check('Tag Editor XGK sample button creates live tags and enables XGT connection', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const original = await window.oryx.project.current();
    try {
      const projectRibbonTab = [...document.querySelectorAll('.menu-tabs button')].find((button) => button.textContent && (button.textContent.includes('프로젝트') || button.textContent.includes('Project')));
      if (projectRibbonTab) {
        projectRibbonTab.click();
        await sleep(150);
      }
      const cleanTagEditorButton = [...document.querySelectorAll('button')].find((button) => button.textContent && (button.textContent.trim() === '태그' || button.textContent.trim() === 'Tags'));
      if (!cleanTagEditorButton) throw new Error('Tag editor button was not visible.');
      cleanTagEditorButton.click();
      await sleep(250);
      const cleanSampleButton = [...document.querySelectorAll('button')].find((button) => button.textContent && (button.textContent.includes('XGK 샘플') || button.textContent.includes('XGK Sample')));
      if (!cleanSampleButton) throw new Error('XGK sample tag button was not visible.');
      cleanSampleButton.click();
      await sleep(450);
      const cleanProject = await window.oryx.project.current();
      const cleanD200 = cleanProject.tags.find((tag) => tag.name === 'PLC_D200_WORD');
      const cleanD202 = cleanProject.tags.find((tag) => tag.name === 'PLC_D202_REAL');
      const cleanXgt = cleanProject.connections.find((connection) => connection.type === 'xgt-tcp');
      if (!cleanD200 || cleanD200.address !== 'D200' || cleanD200.dataFormat !== 'uint16') throw new Error('D200 sample tag was not created correctly.');
      if (!cleanD202 || cleanD202.address !== 'D202' || cleanD202.dataFormat !== 'real32') throw new Error('D202 REAL sample tag was not created correctly.');
      if (!cleanXgt?.enabled) throw new Error('XGT connection was not enabled by the sample flow.');
      return { d200: cleanD200.address, d202: cleanD202.dataFormat, connection: cleanXgt.id };
      const tagEditorButton = [...document.querySelectorAll('button')].find((button) => button.getAttribute('title') === '태그 편집기');
      if (!tagEditorButton) throw new Error('Tag editor button was not visible in Project Explorer.');
      tagEditorButton.click();
      await sleep(250);
      const sampleButton = [...document.querySelectorAll('button')].find((button) => button.textContent && button.textContent.includes('XGK 샘플 태그'));
      if (!sampleButton) throw new Error('XGK sample tag button was not visible.');
      sampleButton.click();
      await sleep(450);
      const project = await window.oryx.project.current();
      const d200 = project.tags.find((tag) => tag.name === 'PLC_D200_WORD');
      const d202 = project.tags.find((tag) => tag.name === 'PLC_D202_REAL');
      const xgt = project.connections.find((connection) => connection.type === 'xgt-tcp');
      if (!d200 || d200.address !== 'D200' || d200.dataFormat !== 'uint16') throw new Error('D200 sample tag was not created correctly.');
      if (!d202 || d202.address !== 'D202' || d202.dataFormat !== 'real32') throw new Error('D202 REAL sample tag was not created correctly.');
      if (!xgt?.enabled) throw new Error('XGT connection was not enabled by the sample flow.');
      return { d200: d200.address, d202: d202.dataFormat, connection: xgt.id };
    } finally {
      await window.oryx.tags.save(original.tags);
      await window.oryx.connections.save(original.connections);
    }
  `));

  await check('Adding a tag to the screen creates a bound display object', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const originalScreen = await window.oryx.screens.get('screen-main');
    const original = await window.oryx.project.current();
    const dropTag = original.tags.find((tag) => tag.name === 'TANK_LEVEL') || original.tags[0];
    if (!dropTag) throw new Error('No tag was available to place on the screen.');
    try {
      const mainTab = [...document.querySelectorAll('button.tab')].find((button) => button.textContent && (button.textContent.includes('Main Process') || button.textContent.includes('Main')));
      if (mainTab) mainTab.click();
      await sleep(350);
      if (!document.querySelector('.screen-workbench')) {
        const screenButton = [...document.querySelectorAll('button.tree-leaf-main')].find((button) => button.textContent && button.textContent.includes('Main'));
        if (screenButton) screenButton.click();
        await sleep(350);
      }
      if (!document.querySelector('.screen-workbench')) throw new Error('Screen editor was not active for tag placement.');
      const holder = document.querySelector('.hmi-stage-holder');
      if (!holder) throw new Error('HMI canvas holder was not visible.');
      window.dispatchEvent(new CustomEvent('oryx:add-tag', { detail: { tagName: dropTag.name, point: { x: 1750, y: 150 } } }));
      await sleep(450);
      const rows = [...document.querySelectorAll('.object-list-row')].map((row) => row.textContent || '');
      if (!rows.some((text) => text.includes(dropTag.name))) {
        const active = document.querySelector('button.tab.active')?.textContent || '';
        throw new Error('Dropped tag did not create a visible object-list row. active=' + active + ' rows=' + rows.slice(0, 5).join('|'));
      }
      return { tagName: dropTag.name, objectRows: rows.length };
    } finally {
      await window.oryx.screens.save(originalScreen);
    }
  `));

  await check('Connections save/test including simulated, LS skipped and OPC UA planned states work', async () => executePage(window, `
    const original = await window.oryx.project.current();
    const sim = {
      id: 'conn-feature-sim',
      name: 'Feature Simulated',
      type: 'simulated',
      enabled: true,
      scanCycleMs: 500,
      preset: 'generic-modbus',
      settings: {}
    };
    const opc = {
      id: 'conn-feature-opc',
      name: 'Feature OPC UA Planned',
      type: 'opc-ua',
      enabled: true,
      scanCycleMs: 1000,
      settings: {}
    };
    try {
      await window.oryx.connections.save([...original.connections, sim, opc]);
      const simResult = await window.oryx.connections.test(sim.id);
      if (simResult.status !== 'running') throw new Error('Simulated connection test failed: ' + simResult.message);
      const opcResult = await window.oryx.connections.test(opc.id);
      if (opcResult.hardwareStatus !== 'skipped') throw new Error('OPC UA should be planned/skipped in v1.');
      const ls = original.connections.find((connection) => connection.preset && String(connection.preset).includes('ls-xgk'));
      const lsResult = ls ? await window.oryx.connections.test(ls.id) : undefined;
      if (lsResult && !['skipped', 'passed', 'failed'].includes(lsResult.hardwareStatus)) throw new Error('Unexpected LS XGK test status.');
      return { simulated: simResult.status, opc: opcResult.hardwareStatus, ls: lsResult?.hardwareStatus ?? 'not-configured' };
    } finally {
      await window.oryx.connections.save(original.connections);
    }
  `));

  await check('Alarm, trend, historian query and preview start/stop work', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const original = await window.oryx.project.current();
    const baseAlarm = original.alarms[0];
    const alarm = { ...baseAlarm, id: 'alarm-feature', message: 'Feature alarm', threshold: -999, enabled: true };
    const trend = { id: 'trend-feature', name: 'Feature Trend', tagNames: ['FLOW_RATE', 'PRESSURE'], windowMinutes: 5 };
    try {
      await window.oryx.alarms.saveRules([...original.alarms, alarm]);
      await window.oryx.trends.save([...original.trends, trend]);
      await window.oryx.preview.start();
      const status = await window.oryx.preview.status();
      if (status !== 'running') throw new Error('Preview did not start.');
      await sleep(1300);
      const to = Date.now() + 1000;
      const from = to - 6000;
      const history = await window.oryx.history.query(['FLOW_RATE', 'PRESSURE'], from, to);
      if (!history.length) throw new Error('Preview did not create historian samples.');
      const alarms = await window.oryx.alarms.list();
      if (!alarms.some((item) => item.alarmId === 'alarm-feature')) throw new Error('Feature alarm event was not raised.');
      await window.oryx.preview.stop();
      const stopped = await window.oryx.preview.status();
      if (stopped !== 'stopped') throw new Error('Preview did not stop.');
      return { history: history.length, alarmEvents: alarms.length, stopped };
    } finally {
      await window.oryx.preview.stop().catch(() => undefined);
      await window.oryx.alarms.saveRules(original.alarms);
      await window.oryx.trends.save(original.trends);
    }
  `));

  if (liveXgtProfiles.length) {
    await check('Studio Preview scans live LS XGK/XGT tags through the project tag model', async () => executePage(window, `
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const profiles = ${JSON.stringify(liveXgtProfiles)};
      const original = await window.oryx.project.current();
      const base = profiles[0];
      const connection = {
        id: 'conn-feature-live-xgt',
        name: 'Feature Live XGT Preview',
        type: 'xgt-tcp',
        enabled: true,
        scanCycleMs: 500,
        preset: 'ls-xgk-xgt-tcp',
        settings: base.settings
      };
      const liveTags = profiles.map((profile, index) => ({
        id: 'tag-feature-live-xgt-' + index,
        name: 'FEATURE_LIVE_XGT_' + index,
        type: 'number',
        dataFormat: profile.readDataFormat || 'uint16',
        wordOrder: profile.wordOrder || 'low-high',
        connectionId: connection.id,
        address: profile.readAddress || 'D00000',
        scanCycleMs: 500,
        readable: true,
        writable: false,
        initialValue: 0,
        value: 0,
        quality: 'stale',
        diagnostic: '',
        unit: '',
        min: -1000000,
        max: 1000000,
        simulator: 'manual',
        updatedAt: Date.now()
      }));
      try {
        await window.oryx.connections.save([...original.connections.filter((item) => item.id !== connection.id), connection]);
        await window.oryx.tags.save([...original.tags.filter((item) => !item.id.startsWith('tag-feature-live-xgt-')), ...liveTags]);
        await window.oryx.preview.start();
        await sleep(1400);
        const scanned = await window.oryx.tags.list();
        const results = liveTags.map((tag) => scanned.find((item) => item.id === tag.id));
        const bad = results.filter((tag) => !tag || tag.quality !== 'good' || typeof tag.value !== 'number');
        if (bad.length) {
          return {
            __status: 'warning',
            message: 'Live XGT profile exists, but this feature run could not read good-quality PLC values. Run npm run verify:hardware for the dedicated hardware result.',
            bad: bad.map((tag) => tag ? ({ name: tag.name, address: tag.address, dataFormat: tag.dataFormat, quality: tag.quality, diagnostic: tag.diagnostic }) : null)
          };
        }
        return results.map((tag) => ({ name: tag.name, address: tag.address, dataFormat: tag.dataFormat, value: tag.value, quality: tag.quality }));
      } finally {
        await window.oryx.preview.stop().catch(() => undefined);
        await window.oryx.tags.save(original.tags);
        await window.oryx.connections.save(original.connections);
      }
    `));
  } else {
    await check('Studio Preview live LS XGK/XGT scan is skipped without a hardware profile', async () => ({
      profilePath: path.join(process.cwd(), 'config', 'ls-xgk.test.json'),
      message: 'No enabled xgt-tcp entries were found.'
    }), 'skipped');
  }

  await check('Recipes, resources and security editors persist data through IPC', async () => executePage(window, `
    const original = await window.oryx.project.current();
    const recipe = { id: 'recipe-feature', name: 'Feature Recipe', description: 'Feature verification', tagNames: ['FLOW_RATE'] };
    const resource = { id: 'resource-feature', name: 'Feature Resource', type: 'image', path: 'resources/feature.png', updatedAt: Date.now() };
    const users = original.users.map((user) => user.id === 'user-operator' ? { ...user, displayName: 'Operator Feature Verified' } : user);
    try {
      let project = await window.oryx.recipes.save([...original.recipes, recipe]);
      if (!project.recipes.some((item) => item.id === recipe.id)) throw new Error('Recipe save failed.');
      project = await window.oryx.resources.save([...project.studioResources, resource]);
      if (!project.studioResources.some((item) => item.id === resource.id)) throw new Error('Resource save failed.');
      project = await window.oryx.security.saveUsers(users);
      if (!project.users.some((user) => user.displayName === 'Operator Feature Verified')) throw new Error('Security user edit failed.');
      return { recipe: recipe.id, resource: resource.id, user: 'user-operator' };
    } finally {
      await window.oryx.recipes.save(original.recipes);
      await window.oryx.resources.save(original.studioResources);
      await window.oryx.security.saveUsers(original.users);
    }
  `));

  await check('Image resources bind to image objects and survive save/reload', async () => executePage(window, `
    const originalProject = await window.oryx.project.current();
    const originalScreen = await window.oryx.screens.get('screen-main');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="48"><rect width="64" height="48" fill="#37d0c5"/><circle cx="32" cy="24" r="14" fill="#10232f"/></svg>';
    const resource = {
      id: 'resource-feature-svg',
      name: 'feature-symbol.svg',
      type: 'svg',
      path: 'resources/feature-symbol.svg',
      mimeType: 'image/svg+xml',
      dataUrl: 'data:image/svg+xml;base64,' + btoa(svg),
      size: svg.length,
      hash: 'feature-svg',
      updatedAt: Date.now()
    };
    const element = {
      id: 'image-feature-object',
      kind: 'image',
      x: 64,
      y: 64,
      width: 160,
      height: 120,
      label: resource.name,
      resourceId: resource.id,
      resourcePath: resource.path,
      rules: []
    };
    try {
      await window.oryx.resources.save([...originalProject.studioResources.filter((item) => item.id !== resource.id), resource]);
      const savedProject = await window.oryx.screens.save({ ...originalScreen, elements: [...originalScreen.elements.filter((item) => item.id !== element.id), element] });
      const savedScreen = savedProject.screens.find((item) => item.id === originalScreen.id);
      const savedElement = savedScreen?.elements.find((item) => item.id === element.id);
      const savedResource = savedProject.studioResources.find((item) => item.id === resource.id);
      if (!savedResource?.dataUrl) throw new Error('Image resource data URL was not persisted.');
      if (savedElement?.resourceId !== resource.id || savedElement?.resourcePath !== resource.path) throw new Error('Image element did not keep its resource binding.');
      return { resource: savedResource.name, element: savedElement.label, type: savedResource.type };
    } finally {
      await window.oryx.screens.save(originalScreen);
      await window.oryx.resources.save(originalProject.studioResources);
    }
  `));

  await check('Symbols and templates instantiate onto a screen and can be restored', async () => executePage(window, `
    const original = await window.oryx.screens.get('screen-main');
    try {
      const symbols = await window.oryx.symbols.list();
      const templates = await window.oryx.templates.list();
      if (!symbols.length) throw new Error('No symbols are available.');
      if (!templates.length) throw new Error('No templates are available.');
      const before = original.elements.length;
      let project = await window.oryx.symbols.createInstance(symbols[0].id, 'screen-main', 'PUMP101');
      let screen = project.screens.find((item) => item.id === 'screen-main');
      if (!screen || screen.elements.length <= before) throw new Error('Symbol instance did not add elements.');
      const afterSymbol = screen.elements.length;
      project = await window.oryx.templates.apply(templates[0].id, 'screen-main');
      screen = project.screens.find((item) => item.id === 'screen-main');
      if (!screen || screen.elements.length <= afterSymbol) throw new Error('Template application did not add elements.');
      return { symbols: symbols.length, templates: templates.length, before, afterSymbol, afterTemplate: screen.elements.length };
    } finally {
      await window.oryx.screens.save(original);
    }
  `));

  await check('Validation run and evidence export create readable artifacts', async () => {
    const evidencePath = await executePage(window, `
      const run = await window.oryx.validation.run();
      const evidencePath = await window.oryx.validation.exportEvidence();
      if (!run.id || !Array.isArray(run.issues)) throw new Error('Validation run returned an invalid payload.');
      if (!evidencePath || !String(evidencePath).endsWith('.md')) throw new Error('Evidence export did not return a markdown path.');
      return evidencePath;
    `);
    const stat = await fs.stat(String(evidencePath));
    if (stat.size < 200) throw new Error('Evidence file was unexpectedly small.');
    return { evidencePath, bytes: stat.size };
  });

  await check('Scripts save through IPC and are available to object actions', async () => executePage(window, `
    const original = await window.oryx.project.current();
    const script = {
      id: 'feature-script',
      name: 'Feature Object Script',
      description: 'Feature verification script',
      language: 'javascript',
      scope: 'object',
      trigger: 'object-click',
      enabled: true,
      timeoutMs: 250,
      updatedAt: Date.now(),
      code: "object.setColor('#2f8a56'); audit.log('feature script');"
    };
    try {
      const project = await window.oryx.scripts.save([...original.scripts.filter((item) => item.id !== script.id), script]);
      if (!project.scripts.some((item) => item.id === script.id)) throw new Error('Script save failed.');
      const screen = project.screens[0];
      const element = { ...screen.elements[0], rules: [{ id: 'feature-script-rule', name: 'Feature Script', enabled: true, logic: 'AND', conditions: [{ id: 'feature-click', type: 'event', event: 'click' }], effects: [], actions: [{ id: 'feature-action', type: 'script', enabled: true, script: script.id }] }] };
      await window.oryx.screens.save({ ...screen, elements: [element, ...screen.elements.slice(1)] });
      const saved = await window.oryx.project.current();
      const savedElement = saved.screens[0].elements[0];
      if (savedElement.rules[0].actions[0].script !== script.id) throw new Error('Object script action did not persist.');
      return { scripts: saved.scripts.length, actionScript: savedElement.rules[0].actions[0].script };
    } finally {
      await window.oryx.scripts.save(original.scripts);
      await window.oryx.screens.save(original.screens[0]);
    }
  `));

  await check('Ribbon New Project creates a visibly blank untitled project', async () => executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const visibleText = (element) => (element.textContent || element.title || '').trim();
    const projectTab = [...document.querySelectorAll('.menu-tabs button')].find((button) => {
      const text = visibleText(button);
      return text.includes('프로젝트') || text.includes('Project');
    });
    if (!projectTab) throw new Error('Project ribbon tab was not visible.');
    projectTab.click();
    await sleep(150);
    const newButton = [...document.querySelectorAll('.studio-ribbon .ribbon-tool')].find((button) => {
      const text = visibleText(button);
      return text.includes('새로 만들기') || text.includes('New');
    });
    if (!newButton) throw new Error('New Project ribbon button was not visible.');
    newButton.click();
    await sleep(250);
    const discardButton = [...document.querySelectorAll('.confirm-dialog button')].find((button) => visibleText(button).includes('저장 안 함'));
    if (discardButton) {
      discardButton.click();
      await sleep(250);
    }
    const dialog = document.querySelector('.new-project-dialog');
    if (!dialog) throw new Error('New Project wizard was not opened.');
    const driverSelect = [...dialog.querySelectorAll('select')].find((select) => [...select.options].some((option) => option.value === 'none'));
    if (!driverSelect) throw new Error('Driver preset select was not visible.');
    driverSelect.value = 'none';
    driverSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(120);
    const createButton = [...dialog.querySelectorAll('button')].find((button) => visibleText(button).includes('프로젝트 만들기'));
    if (!createButton) throw new Error('Create Project wizard button was not visible.');
    createButton.click();
    await sleep(500);
    const project = await window.oryx.project.current();
    if (!project.manifest.name.includes('Untitled')) throw new Error('New Project did not create an untitled project: ' + project.manifest.name);
    if (project.tags.length !== 0) throw new Error('New Project should start with zero tags, got ' + project.tags.length);
    if (project.connections.length !== 0) throw new Error('New Project should start with zero connections, got ' + project.connections.length);
    if (project.screens.length !== 1 || project.screens[0].elements.length !== 0) {
      throw new Error('New Project should create one blank screen.');
    }
    const titleText = document.querySelector('.title-left')?.textContent ?? '';
    if (!titleText.includes('Untitled Oryx Project')) throw new Error('Title bar did not reflect the new project: ' + titleText);
    return { name: project.manifest.name, screens: project.screens.length, tags: project.tags.length, connections: project.connections.length };
  `));

  await check('File import, runtime recipe apply and native dialogs are explicitly outside automated verification', async () => ({
    fileImport: 'native image import is implemented, but the OS file picker is outside headless automation',
    runtimeRecipeApply: 'planned-disabled placeholder',
    nativeDialogs: ['project.open', 'project.save', 'project.saveAs', 'deploy.createBundle'],
    hardware: 'verify:hardware runs real LS XGK smoke tests only when config/ls-xgk.test.json exists'
  }), 'skipped');

  const failed = checks.filter((item) => item.status === 'failed');
  const summary = {
    generatedAt: new Date().toISOString(),
    status: failed.length ? 'failed' : 'passed',
    totals: {
      passed: checks.filter((item) => item.status === 'passed').length,
      failed: failed.length,
      skipped: checks.filter((item) => item.status === 'skipped').length,
      warning: checks.filter((item) => item.status === 'warning').length,
      total: checks.length
    },
    checks
  };
  await writeJsonArtifact(outputDir, 'feature-summary.json', summary);
  app.exit(failed.length ? 1 : 0);
}

async function runRuntimeE2EVerification(window: BrowserWindow): Promise<void> {
  const outputDir = path.join(process.cwd(), 'artifacts', 'runtime');
  await fs.mkdir(outputDir, { recursive: true });
  window.show();
  window.focus();
  window.setSize(1440, 900);
  window.center();
  await waitForSelector(window, '.runtime-login');
  const result = await executePage(window, `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const summary = { checks: [] };
    const check = async (name, fn) => {
      try {
        const detail = await fn();
        summary.checks.push({ name, status: 'passed', detail });
      } catch (error) {
        summary.checks.push({ name, status: 'failed', detail: error && error.message ? error.message : String(error) });
      }
    };

    await check('Runtime login succeeds', async () => {
      const session = await window.oryx.auth.login('operator', 'operator');
      if (!session || session.username !== 'operator') throw new Error('Operator login failed.');
      return { role: session.role };
    });

    await check('Runtime starts simulated driver', async () => {
      await window.oryx.runtime.start();
      const status = await window.oryx.runtime.status();
      if (status !== 'running') throw new Error('Runtime did not enter running state.');
      const health = await window.oryx.runtime.health();
      if (!Array.isArray(health) || health.length < 1) throw new Error('Runtime health did not report active drivers.');
      return { status, health: health.length };
    });

    await check('Write without signature is blocked', async () => {
      let blocked = false;
      try {
        await window.oryx.tags.write('PUMP_RUNNING', 1);
      } catch {
        blocked = true;
      }
      if (!blocked) throw new Error('Unsigned write was allowed.');
      return { blocked };
    });

    await check('Wrong signature password is blocked', async () => {
      let blocked = false;
      try {
        await window.oryx.tags.write('PUMP_RUNNING', 1, {
          username: 'operator',
          password: 'wrong',
          meaning: 'responsibility',
          reason: 'E2E wrong password'
        });
      } catch {
        blocked = true;
      }
      if (!blocked) throw new Error('Bad signature password was allowed.');
      return { blocked };
    });

    await check('Signed PLC write creates record, signature and audit', async () => {
      const beforeRecords = (await window.oryx.records.list()).length;
      const beforeSignatures = (await window.oryx.signatures.list()).length;
      const tag = await window.oryx.tags.write('PUMP_RUNNING', 1, {
        username: 'operator',
        password: 'operator',
        meaning: 'responsibility',
        reason: 'Runtime E2E signed write'
      });
      if (tag.name !== 'PUMP_RUNNING') throw new Error('Unexpected write tag result.');
      const records = await window.oryx.records.list();
      const signatures = await window.oryx.signatures.list();
      const audits = await window.oryx.audit.list();
      if (records.length <= beforeRecords) throw new Error('Write electronic record was not created.');
      if (signatures.length <= beforeSignatures) throw new Error('Write electronic signature was not created.');
      if (!audits.some((event) => event.action === 'tag.write' && event.result === 'allowed')) throw new Error('Allowed tag write audit event missing.');
      return { records: records.length, signatures: signatures.length, audits: audits.length };
    });

    await check('Alarm acknowledge requires signature and records meaning', async () => {
      const project = await window.oryx.project.current();
      await window.oryx.alarms.saveRules(project.alarms.map((alarm) => alarm.id === 'alarm-pressure-high' ? { ...alarm, threshold: 0, enabled: true, ackRequired: true } : alarm));
      await sleep(1000);
      const alarms = await window.oryx.alarms.list();
      const alarm = alarms.find((item) => item.alarmId === 'alarm-pressure-high');
      if (!alarm) throw new Error('Pressure alarm was not raised.');
      let blocked = false;
      try {
        await window.oryx.alarms.ack(alarm.id, {
          username: 'operator',
          password: 'wrong',
          meaning: 'acknowledgement',
          reason: 'Wrong password ack'
        });
      } catch {
        blocked = true;
      }
      if (!blocked) throw new Error('Bad signature alarm acknowledge was allowed.');
      const acked = await window.oryx.alarms.ack(alarm.id, {
        username: 'operator',
        password: 'operator',
        meaning: 'acknowledgement',
        reason: 'Runtime E2E alarm acknowledge'
      });
      if (!acked.ackAt) throw new Error('Alarm ack timestamp was not set.');
      const signatures = await window.oryx.signatures.list();
      if (!signatures.some((signature) => signature.meaning === 'acknowledgement')) throw new Error('Alarm ack signature meaning was not stored.');
      return { alarmId: alarm.id, ackAt: acked.ackAt };
    });

    await check('Electronic records export contains human-readable signatures', async () => {
      const exported = await window.oryx.records.export('json');
      if (!exported.filePath || exported.recordCount < 1) throw new Error('Records export did not return a populated file.');
      return exported;
    });

    await check('Audit hash chain verifies after signed operations', async () => {
      const result = await window.oryx.audit.verify();
      if (!result.hashChainValid) throw new Error(result.message);
      return { checkedRows: result.checkedRows };
    });

    await check('Account lockout blocks repeated failed logins', async () => {
      await window.oryx.auth.logout();
      for (let index = 0; index < 5; index += 1) await window.oryx.auth.login('operator', 'bad-password');
      const locked = await window.oryx.auth.login('operator', 'operator');
      if (locked) throw new Error('Locked account still logged in.');
      return { locked: true };
    });

    await window.oryx.runtime.stop().catch(() => undefined);
    summary.status = summary.checks.some((item) => item.status === 'failed') ? 'failed' : 'passed';
    return summary;
  `);
  const summary = result as { status?: string; checks?: Array<{ name: string; detail?: { filePath?: string } }> };
  await writeJsonArtifact(outputDir, 'runtime-summary.json', {
    generatedAt: new Date().toISOString(),
    ...summary
  });
  const exportStep = summary.checks?.find((item) => item.name.includes('export'));
  const exportPath = exportStep?.detail?.filePath;
  if (exportPath) {
    const payload = await fs.readFile(exportPath, 'utf8');
    if (!payload.includes('electronic_signature') && !payload.includes('signatures')) throw new Error('Export did not include signature data.');
  }
  app.exit(summary.status === 'failed' ? 1 : 0);
}

async function runRuntimeSoakVerification(): Promise<void> {
  const outputDir = path.join(process.cwd(), 'artifacts', 'soak');
  await fs.mkdir(outputDir, { recursive: true });
  const requestedSeconds = Number(process.env.ORYX_SOAK_SECONDS ?? '60');
  const durationMs = Math.max(5000, requestedSeconds * 1000);
  const startedAt = Date.now();
  const memoryTrend: RuntimeSoakReport['memoryTrend'] = [];
  const latencySamples: number[] = [];
  let failedScansAtStart = runtime.getScanSummary().failedScans;

  await runtime.start();
  const sampler = setInterval(() => {
    const memory = process.memoryUsage();
    memoryTrend.push({ timestamp: Date.now(), rss: memory.rss, heapUsed: memory.heapUsed });
    for (const item of runtime.health()) {
      if (typeof item.latencyMs === 'number') latencySamples.push(item.latencyMs);
    }
  }, 1000);

  await delay(durationMs);
  clearInterval(sampler);
  const summary = runtime.getScanSummary();
  await runtime.stop();

  const completedAt = Date.now();
  const failedScans = Math.max(0, summary.failedScans - failedScansAtStart);
  const maxLatencyMs = latencySamples.length ? Math.max(...latencySamples) : 0;
  const avgLatencyMs = latencySamples.length ? latencySamples.reduce((sum, item) => sum + item, 0) / latencySamples.length : 0;
  const health = runtime.health();
  const report: RuntimeSoakReport = {
    id: `soak-${completedAt}`,
    startedAt,
    completedAt,
    durationMs: completedAt - startedAt,
    scanCount: summary.scanCount,
    failedScans,
    avgLatencyMs: Number(avgLatencyMs.toFixed(2)),
    maxLatencyMs,
    memoryTrend,
    dbSizeBytes: runtime.databaseSizeBytes(),
    alarmCount: runtime.listAlarmEvents().length,
    health,
    status: failedScans === 0 && health.every((item) => item.status !== 'error') ? 'passed' : 'failed',
    message: `Runtime soak completed for ${Math.round((completedAt - startedAt) / 1000)} seconds.`
  };
  await writeJsonArtifact(outputDir, 'runtime-soak-report.json', report);
  app.exit(report.status === 'passed' ? 0 : 1);
}

async function executePage(window: BrowserWindow, body: string): Promise<unknown> {
  return window.webContents.executeJavaScript(`
    (async () => {
      try {
        return await (async () => { ${body} })();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(message);
      }
    })()
  `);
}

async function loadEnabledXgtProfiles(): Promise<Array<{ settings: Record<string, string | number | boolean>; readAddress?: string; readDataFormat?: string; wordOrder?: string }>> {
  const profilePath = path.join(process.cwd(), 'config', 'ls-xgk.test.json');
  try {
    const profile = JSON.parse(await fs.readFile(profilePath, 'utf8')) as {
      connections?: Record<string, {
        enabled?: boolean;
        protocol?: string;
        settings?: Record<string, string | number | boolean>;
        readAddress?: string;
        readDataFormat?: string;
        wordOrder?: string;
      }>;
    };
    return Object.values(profile.connections ?? {})
      .filter((connection) => connection.enabled && (connection.protocol === 'xgt-tcp' || Number(connection.settings?.port) === 2004))
      .map((connection) => ({
        settings: connection.settings ?? {},
        readAddress: connection.readAddress,
        readDataFormat: connection.readDataFormat,
        wordOrder: connection.wordOrder
      }));
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? String((error as NodeJS.ErrnoException).code) : '';
    if (code === 'ENOENT') return [];
    throw error;
  }
}

async function waitForSelector(window: BrowserWindow, selector: string, timeoutMs = 8000): Promise<void> {
  await window.webContents.executeJavaScript(`
    (() => new Promise((resolve, reject) => {
      const deadline = Date.now() + ${timeoutMs};
      const tick = () => {
        if (document.querySelector(${JSON.stringify(selector)})) {
          resolve(true);
          return;
        }
        if (Date.now() > deadline) {
          reject(new Error('Timed out waiting for selector: ${selector.replaceAll("'", "\\'")}'));
          return;
        }
        setTimeout(tick, 100);
      };
      tick();
    }))()
  `);
}

async function assertTab(window: BrowserWindow, text: string): Promise<void> {
  const found = await window.webContents.executeJavaScript(`
    [...document.querySelectorAll('button.tab')].some((item) => item.textContent && item.textContent.includes(${JSON.stringify(text)}))
  `);
  if (!found) throw new Error(`Expected tab was not open: ${text}`);
}

async function writeJsonArtifact(outputDir: string, name: string, payload: unknown): Promise<void> {
  await fs.writeFile(path.join(outputDir, name), JSON.stringify(payload, null, 2), 'utf8');
}

function registerIpc(): void {
  ipcMain.handle('app:mode', () => appMode);

  ipcMain.handle('project:current', () => studio.current());
  ipcMain.handle('project:new', (_event, options?: NewProjectOptions) => {
    const project = studio.newProject(options);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('project:open', async () => {
    const result = await studio.openProject();
    if (result?.project) runtime.setProject(result.project);
    return result;
  });
  ipcMain.handle('project:save', () => studio.saveProject());
  ipcMain.handle('project:saveAs', () => studio.saveProjectAs());
  ipcMain.handle('project:validate', () => studio.validate());
  ipcMain.handle('studio:layout:get', () => studio.getDockLayout());
  ipcMain.handle('studio:layout:save', (_event, layout) => studio.saveDockLayout(layout));
  ipcMain.handle('studio:layout:reset', () => studio.resetDockLayout());
  ipcMain.handle('studio:commands:list', () => studio.listCommands());
  ipcMain.handle('studio:commands:execute', (_event, commandId: string) => studio.executeCommand(commandId));
  ipcMain.handle('studio:search:global', (_event, query: string) => studio.globalSearch(query));
  ipcMain.handle('editor:preferences:get', () => studio.getEditorPreference());
  ipcMain.handle('editor:preferences:save', (_event, preferences) => studio.saveEditorPreference(preferences));
  ipcMain.handle('editor:library:getPreferences', () => studio.getEditorLibraryPreference());
  ipcMain.handle('editor:library:savePreferences', (_event, preferences) => studio.saveEditorLibraryPreference(preferences));
  ipcMain.handle('editor:presets:list', () => studio.listAnimationPresets());
  ipcMain.handle('editor:presets:apply', (_event, element, presetId: string, tagName?: string) => studio.applyAnimationPresetToElement(element, presetId, tagName));
  ipcMain.handle('deploy:createBundle', (_event, profileId: string) => studio.createDeploymentBundle(profileId));

  ipcMain.handle('license:load', () => license.loadFromDialog());
  ipcMain.handle('license:current', () => license.current());
  ipcMain.handle('license:verify', () => license.verifyCurrent());

  ipcMain.handle('connections:list', () => studio.current().connections);
  ipcMain.handle('connections:save', (_event, connections) => {
    const project = studio.saveConnections(connections);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('connections:test', (_event, connectionId: string) => studio.testConnection(connectionId));
  ipcMain.handle('recipes:save', (_event, recipes) => {
    const project = studio.saveRecipes(recipes);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('resources:save', (_event, resources) => {
    const project = studio.saveResources(resources);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('resources:importFile', async () => {
    const project = await studio.importResourceFile();
    if (project) runtime.setProject(project);
    return project;
  });
  ipcMain.handle('scripts:list', () => studio.current().scripts);
  ipcMain.handle('scripts:save', (_event, scripts) => {
    const project = studio.saveScripts(scripts);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('security:saveUsers', (_event, users) => {
    const project = studio.saveUsers(users);
    runtime.setProject(project);
    return project;
  });

  ipcMain.handle('tags:list', () => studio.current().tags);
  ipcMain.handle('tags:save', (_event, tags) => {
    const project = studio.saveTags(tags);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('tags:saveGroups', (_event, groups) => {
    const project = studio.saveTagGroups(groups);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('tags:importCsv', (_event, csv: string) => {
    const project = studio.importTagsCsv(csv);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('tags:exportCsv', () => studio.exportTagsCsv());
  ipcMain.handle('tags:validateAddress', (_event, address: string, connectionId?: string) => studio.validateTagAddress(address, connectionId));
  ipcMain.handle('tags:suggestObjects', (_event, tagNames: string[]) => studio.suggestObjects(tagNames));
  ipcMain.handle('tags:write', (_event, name: string, value: number | string, signature) =>
    appMode === 'runtime' ? runtime.writeTag(name, value, signature) : studio.writeTag(name, value)
  );

  ipcMain.handle('screens:list', () => studio.listScreens());
  ipcMain.handle('screens:get', (_event, id: string) => studio.getScreen(id));
  ipcMain.handle('screens:save', (_event, screen) => {
    const project = studio.saveScreen(screen);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('screens:create', (_event, name: string, screenType) => {
    const project = studio.createScreen(name, screenType);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('screens:duplicate', (_event, screenId: string) => {
    const project = studio.duplicateScreen(screenId);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('screens:rename', (_event, screenId: string, name: string) => {
    const project = studio.renameScreen(screenId, name);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('screens:delete', (_event, screenId: string) => {
    const project = studio.deleteScreen(screenId);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('screens:setType', (_event, screenId: string, screenType) => {
    const project = studio.setScreenType(screenId, screenType);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('symbols:list', () => studio.current().symbols);
  ipcMain.handle('symbols:save', (_event, symbols) => {
    const project = studio.saveSymbols(symbols);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('symbols:createInstance', (_event, symbolId: string, screenId: string, tagPrefix?: string) => {
    const project = studio.createSymbolInstance(symbolId, screenId, tagPrefix);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('symbols:createFromSelection', (_event, screenId: string, elementIds: string[], name: string) => {
    const project = studio.createSymbolFromSelection(screenId, elementIds, name);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('symbols:createWizardInstance', (_event, request) => {
    const project = studio.createWizardInstance(request);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('symbols:favorites:list', () => studio.listSymbolFavorites());
  ipcMain.handle('symbols:favorites:save', (_event, favorites) => {
    const project = studio.saveSymbolFavorites(favorites);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('symbols:preview:render', (_event, symbolId: string) => studio.renderSymbolPreview(symbolId));
  ipcMain.handle('templates:list', () => studio.current().templates);
  ipcMain.handle('templates:apply', (_event, templateId: string, screenId: string) => {
    const project = studio.applyTemplate(templateId, screenId);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('validation:run', () => studio.runValidation());
  ipcMain.handle('validation:exportEvidence', () => studio.exportValidationEvidence());

  ipcMain.handle('preview:start', () => studio.startPreview());
  ipcMain.handle('preview:stop', () => studio.stopPreview());
  ipcMain.handle('preview:status', () => studio.previewStatus());

  ipcMain.handle('runtime:start', () => runtime.start());
  ipcMain.handle('runtime:stop', () => runtime.stop());
  ipcMain.handle('runtime:status', () => runtime.getStatus());
  ipcMain.handle('runtime:diagnostics', () => runtime.diagnostics());
  ipcMain.handle('runtime:health', () => runtime.health());

  ipcMain.handle('auth:login', (_event, username: string, password: string) => runtime.login(username, password));
  ipcMain.handle('auth:logout', () => runtime.logout());
  ipcMain.handle('auth:current', () => runtime.currentSession());
  ipcMain.handle('auth:changePassword', (_event, currentPassword: string, nextPassword: string) => runtime.changePassword(currentPassword, nextPassword));
  ipcMain.handle('auth:lockUser', (_event, userId: string) => runtime.lockUser(userId));
  ipcMain.handle('auth:unlockUser', (_event, userId: string) => runtime.unlockUser(userId));
  ipcMain.handle('audit:list', () => runtime.listAudit());
  ipcMain.handle('audit:export', (_event, format: 'json' | 'csv') => runtime.exportRecords(format));
  ipcMain.handle('audit:verify', () => runtime.verifyAudit());
  ipcMain.handle('records:list', () => runtime.listRecords());
  ipcMain.handle('records:get', (_event, id: string) => runtime.getRecord(id));
  ipcMain.handle('records:export', (_event, format: 'json' | 'csv') => runtime.exportRecords(format));
  ipcMain.handle('signatures:list', () => runtime.listSignatures());
  ipcMain.handle('signatures:sign', (_event, recordId: string, request) => runtime.signRecord(recordId, request));

  ipcMain.handle('alarms:list', () => (appMode === 'runtime' ? runtime.listAlarmEvents() : studio.listAlarmEvents()));
  ipcMain.handle('alarms:ack', (_event, eventId: string, signature) => runtime.ackAlarm(eventId, signature));
  ipcMain.handle('alarms:rules', () => studio.current().alarms);
  ipcMain.handle('alarms:saveRules', (_event, rules) => {
    const project = studio.saveAlarmRules(rules);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('trends:save', (_event, trends) => {
    const project = studio.saveTrends(trends);
    runtime.setProject(project);
    return project;
  });
  ipcMain.handle('history:query', (_event, tagNames: string[], from: number, to: number) =>
    appMode === 'runtime' ? runtime.queryHistory(tagNames, from, to) : studio.queryHistory(tagNames, from, to)
  );
}

app.whenReady().then(async () => {
  await license.loadInstalled();
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  studio.stopPreview();
  void runtime.stop();
  if (process.platform !== 'darwin') app.quit();
});
