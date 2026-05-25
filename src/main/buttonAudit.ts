import path from 'node:path';
import fs from 'node:fs/promises';
import { app, BrowserWindow } from 'electron';

interface ButtonAuditItem {
  context: string;
  index: number;
  label: string;
  title: string;
  status: 'passed' | 'failed' | 'skipped' | 'disabled' | 'planned';
  reason: string;
  changed?: string[];
}

interface ButtonAuditResult {
  generatedAt: string;
  total: number;
  clicked: number;
  passed: number;
  failed: ButtonAuditItem[];
  skipped: ButtonAuditItem[];
  disabled: ButtonAuditItem[];
  planned: ButtonAuditItem[];
  items: ButtonAuditItem[];
}

export async function runButtonAuditVerification(window: BrowserWindow): Promise<void> {
  const outputDir = path.join(process.cwd(), 'artifacts', 'button-audit');
  await fs.mkdir(outputDir, { recursive: true });
  window.show();
  window.focus();
  window.setSize(1440, 900);
  window.center();
  await waitForSelector(window, '.studio-shell');

  const result = await executePage(window, buttonAuditScript()) as ButtonAuditResult;
  await fs.writeFile(path.join(outputDir, 'button-audit.json'), JSON.stringify(result, null, 2), 'utf8');
  await fs.writeFile(path.join(outputDir, 'button-audit.md'), renderMarkdown(result), 'utf8');
  console.log(`[buttons] total=${result.total} clicked=${result.clicked} passed=${result.passed} failed=${result.failed.length} skipped=${result.skipped.length} disabled=${result.disabled.length} planned=${result.planned.length}`);
  if (result.failed.length) {
    for (const item of result.failed.slice(0, 20)) {
      console.error(`[buttons] failed ${item.context} #${item.index}: ${item.label || item.title} - ${item.reason}`);
    }
  }
  app.exit(result.failed.length ? 1 : 0);
}

function buttonAuditScript(): string {
  return `
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const items = [];
    const promptValues = new Map();
    let promptCounter = 0;
    window.confirm = () => true;
    window.alert = () => undefined;
    window.prompt = (message, defaultValue = '') => {
      const base = String(defaultValue || message || 'Audit').replace(/[^a-zA-Z0-9\\uAC00-\\uD7A3 -]/g, '').trim().slice(0, 32) || 'Audit';
      const next = base + ' ' + (++promptCounter);
      promptValues.set(message, next);
      return next;
    };

    const nativeHints = [
      '새로 만들기', '새 프로젝트', 'New Project', 'New',
      '열기', 'Open', '저장', 'Save', '다른 이름', 'Save As',
      '파일 가져오기', '이미지 파일 가져오기', 'Import file', 'Browse',
      '전송', 'Transfer', '패키지', 'Package', 'Bundle', '번들'
    ];
    const externalDialogTitles = ['project.open', 'project.saveAs', 'transfer.package', 'transfer.deploy'];

    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
    };
    const clean = (value) => String(value || '').replace(/\\s+/g, ' ').trim();
    const descriptor = (button, index, context) => ({
      context,
      index,
      label: clean(button.textContent),
      title: clean(button.getAttribute('title') || button.getAttribute('aria-label') || ''),
      status: 'passed',
      reason: ''
    });
    const hasHint = (item, hints) => {
      const text = (item.label + ' ' + item.title).toLowerCase();
      return hints.some((hint) => text.includes(String(hint).toLowerCase()));
    };
    const isNativeDialogButton = (item) => {
      if (hasHint(item, nativeHints)) return true;
      const text = (item.label + ' ' + item.title).toLowerCase();
      return item.context.includes('ribbon:프로젝트') && (text.includes('열기') || text.includes('open') || text.includes('저장') || text.includes('save'));
    };
    const projectDigest = async () => {
      try {
        const project = await window.oryx.project.current();
        return JSON.stringify({
          name: project.manifest.name,
          screens: project.screens.map((screen) => ({
            id: screen.id,
            name: screen.name,
            type: screen.screenType,
            backgroundColor: screen.backgroundColor,
            elements: screen.elements.map((element) => ({
              id: element.id,
              kind: element.kind,
              x: element.x,
              y: element.y,
              width: element.width,
              height: element.height,
              rotation: element.rotation ?? 0,
              hidden: Boolean(element.hidden),
              locked: Boolean(element.locked),
              label: element.label,
              color: element.color,
              tagName: element.tagName,
              bindings: element.bindings,
              rules: element.rules?.length ?? 0,
              effects: element.effects?.length ?? 0,
              actions: element.actions?.length ?? 0
            }))
          })),
          tags: project.tags.map((tag) => ({ id: tag.id, name: tag.name, address: tag.address, value: tag.value, groupId: tag.groupId })),
          connections: project.connections.map((connection) => ({ id: connection.id, name: connection.name, type: connection.type, enabled: connection.enabled })),
          alarms: project.alarms.length,
          trends: project.trends.length,
          recipes: project.recipes?.length ?? 0,
          resources: project.studioResources?.length ?? 0,
          scripts: project.scripts?.length ?? 0,
          users: project.users?.length ?? 0,
          validationRuns: project.validationRuns?.length ?? 0,
          symbolFavorites: project.symbolFavorites?.map((favorite) => favorite.symbolId).join('|') ?? '',
          libraryFavorites: project.editorLibraryPreference?.favoriteSymbolIds?.join('|') ?? ''
        });
      } catch (error) {
        return 'project-error:' + String(error?.message || error);
      }
    };
    const uiDigest = () => JSON.stringify({
      activeMenu: clean(document.querySelector('.menu-tabs button.active')?.textContent),
      activeTab: clean(document.querySelector('.tab.active')?.textContent),
      activeInspectorTab: clean(document.querySelector('.inspector-tabs button.active')?.textContent),
      activeBottomTab: clean(document.querySelector('.bottom-tabs button.active')?.textContent),
      tabCount: document.querySelectorAll('.tab-strip .tab').length,
      buttonCount: [...document.querySelectorAll('button')].filter(visible).length,
      objectRows: document.querySelectorAll('.object-list-row').length,
      tagRows: document.querySelectorAll('.tag-editor-grid .row-actions').length,
      connectionCards: document.querySelectorAll('.connection-card').length,
      cards: document.querySelectorAll('.studio-card, .rule-block, .connection-card, .trend-card').length,
      popovers: document.querySelectorAll('.editor-context-menu, .tag-suggestion-popover, .binding-choice-popover').length,
      feedback: [...document.querySelectorAll('.log-row')].slice(0, 8).map((row) => clean(row.textContent)).join('|'),
      statusBar: clean(document.querySelector('.status-bar')?.textContent || ''),
      formState: [...document.querySelectorAll('input, select, textarea')].filter(visible).map((field) => ({
        name: clean(field.getAttribute('aria-label') || field.getAttribute('name') || field.closest('label')?.textContent || field.id || field.tagName),
        value: field.type === 'checkbox' ? Boolean(field.checked) : String(field.value ?? ''),
        selectedIndex: typeof field.selectedIndex === 'number' ? field.selectedIndex : undefined
      })),
      bodySlice: clean(document.body.innerText).slice(0, 6000)
    });
    const snapshot = async () => ({ project: await projectDigest(), ui: uiDigest() });
    const changedKeys = (before, after) => {
      const changed = [];
      if (before.project !== after.project) changed.push('project');
      if (before.ui !== after.ui) changed.push('ui');
      return changed;
    };
    const record = (item) => {
      items.push(item);
      return item;
    };
    const auditButton = async (context, button, index, options = {}) => {
      const item = descriptor(button, index, context);
      const commandStatus = button.getAttribute('data-command-status');
      const ariaDisabled = button.getAttribute('aria-disabled') === 'true';
      const disabled = button.disabled;
      if (disabled || ariaDisabled || commandStatus === 'disabled' || commandStatus === 'planned') {
        if (commandStatus === 'planned') {
          button.click();
          await sleep(80);
          return record({ ...item, status: 'planned', reason: '명시적으로 준비 중 상태입니다.' });
        }
        return record({ ...item, status: 'disabled', reason: '명시적으로 비활성 상태입니다.' });
      }
      if (isNativeDialogButton(item) || externalDialogTitles.some((hint) => item.title.includes(hint))) {
        return record({ ...item, status: 'skipped', reason: 'OS 파일/배포 다이얼로그는 자동 클릭 감사에서 제외하고 별도 IPC/E2E로 검증합니다.' });
      }
      const before = await snapshot();
      try {
        button.click();
      } catch (error) {
        return record({ ...item, status: 'failed', reason: '클릭 중 예외: ' + String(error?.message || error) });
      }
      await sleep(options.waitMs ?? 90);
      const after = await snapshot();
      let changes = changedKeys(before, after);
      if (changes.length === 0) {
        await sleep(180);
        const afterSettled = await snapshot();
        changes = changedKeys(before, afterSettled);
      }
      if (changes.length > 0) return record({ ...item, status: 'passed', reason: '클릭 후 상태 변경 확인', changed: changes });
      if (button.classList.contains('active') || button.closest('.active')) return record({ ...item, status: 'passed', reason: '이미 활성화된 idempotent 버튼' });
      if (button.closest('.object-list-row.selected')) return record({ ...item, status: 'passed', reason: '이미 선택된 오브젝트 행입니다.' });
      if (context.includes('project-tree') && (after.ui.includes('태그 브라우저') || after.ui.includes('Tag Browser'))) {
        return record({ ...item, status: 'passed', reason: '이미 열린 탐색/브라우저 대상으로 이동하는 idempotent 버튼' });
      }
      if (options.allowNoChange) return record({ ...item, status: 'passed', reason: options.allowNoChange });
      return record({ ...item, status: 'failed', reason: '클릭했지만 프로젝트/UI/피드백 변화가 없습니다.' });
    };

    const clickVisible = async (selector, matcher, waitMs = 90) => {
      const button = [...document.querySelectorAll(selector)].filter(visible).find((candidate) => matcher(candidate));
      if (!button) throw new Error('Button not found for selector ' + selector);
      button.click();
      await sleep(waitMs);
      return button;
    };
    const openMenu = async (index) => {
      const buttons = [...document.querySelectorAll('.menu-tabs button')];
      const button = buttons[index];
      if (!button) return undefined;
      button.click();
      await sleep(70);
      return button;
    };
    const openRootByHint = async (hints) => {
      const button = [...document.querySelectorAll('.project-tree .tree-root')].filter(visible).find((candidate) => hasHint({ label: clean(candidate.textContent), title: clean(candidate.title) }, hints));
      if (button) {
        button.click();
        await sleep(120);
        return true;
      }
      return false;
    };
    const openFirstScreen = async () => {
      const screenButton = [...document.querySelectorAll('.tree-leaf-main')].filter(visible)[0];
      if (screenButton) {
        screenButton.click();
        await sleep(120);
      }
      const firstObject = [...document.querySelectorAll('.object-list-main')].filter(visible)[0];
      if (firstObject) {
        firstObject.click();
        await sleep(70);
      }
    };
    const auditSelector = async (context, selector, options = {}) => {
      const initial = [...document.querySelectorAll(selector)].filter(visible).map((button, index) => descriptor(button, index, context));
      for (let index = 0; index < initial.length; index += 1) {
        if (options.reopen) await options.reopen();
        const buttons = [...document.querySelectorAll(selector)].filter(visible);
        const button = buttons[index] ?? buttons.find((candidate) => {
          const candidateLabel = clean(candidate.textContent);
          const candidateTitle = clean(candidate.getAttribute('title') || candidate.getAttribute('aria-label') || '');
          return candidateLabel === initial[index].label && candidateTitle === initial[index].title;
        });
        if (!button) {
          record({ ...initial[index], status: 'skipped', reason: '이전 클릭으로 버튼이 사라졌습니다.' });
          continue;
        }
        await auditButton(context, button, index, { waitMs: options.waitMs, allowNoChange: options.allowNoChange });
      }
    };
    const openInspectorTab = async (index) => {
      await openFirstScreen();
      const tabs = [...document.querySelectorAll('.properties.inspector-panel .inspector-tabs button')].filter(visible);
      const tab = tabs[index];
      if (!tab) return false;
      tab.click();
      await sleep(180);
      return true;
    };
    const auditInspectorPanel = async () => {
      await openFirstScreen();
      const tabCount = [...document.querySelectorAll('.properties.inspector-panel .inspector-tabs button')].filter(visible).length;
      for (let index = 0; index < tabCount; index += 1) {
        await openFirstScreen();
        const tab = [...document.querySelectorAll('.properties.inspector-panel .inspector-tabs button')].filter(visible)[index];
        if (!tab) continue;
        await auditButton('inspector-panel:tabs', tab, index, { waitMs: 100 });
      }

      if (await openInspectorTab(2)) {
        await auditSelector('inspector-panel:style', '.properties.inspector-panel .style-swatch-row button', {
          reopen: () => openInspectorTab(2),
          waitMs: 90
        });
      }

      if (await openInspectorTab(3)) {
        await auditSelector('inspector-panel:animation', '.properties.inspector-panel .inspector-section button', {
          reopen: () => openInspectorTab(3),
          waitMs: 110
        });
      }

      if (await openInspectorTab(4)) {
        await auditSelector('inspector-panel:actions', '.properties.inspector-panel .inspector-section button', {
          reopen: () => openInspectorTab(4),
          waitMs: 110
        });
      }
    };

    await sleep(1000);
    const localeSelect = document.querySelector('.title-right > select');
    if (localeSelect) {
      localeSelect.value = 'ko';
      localeSelect.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(120);
    }

    // Menu tabs themselves.
    const menuCount = document.querySelectorAll('.menu-tabs button').length;
    for (let index = 0; index < menuCount; index += 1) {
      const button = await openMenu(index);
      if (!button) continue;
      const item = descriptor(button, index, 'menu-tabs');
      if (!button.classList.contains('active')) record({ ...item, status: 'failed', reason: '메뉴 탭 클릭 후 active 상태가 아닙니다.' });
      else record({ ...item, status: 'passed', reason: '메뉴 탭 활성화 확인', changed: ['ui'] });
    }

    // Ribbon buttons under every menu tab.
    for (let menuIndex = 0; menuIndex < menuCount; menuIndex += 1) {
      const menuButton = await openMenu(menuIndex);
      if (!menuButton) continue;
      const context = 'ribbon:' + clean(document.querySelector('.menu-tabs button.active')?.textContent || menuIndex);
      await auditSelector(context, '.studio-ribbon .ribbon-tool', { reopen: () => openMenu(menuIndex), waitMs: 110 });
    }

    // Project tree and object library dock.
    await openFirstScreen();
    await auditSelector('left-dock:project-tree', '.project-tree button', { waitMs: 110 });
    await openFirstScreen();
    await auditSelector('left-dock:object-library', '.object-library-dock button', { reopen: openFirstScreen, waitMs: 110 });

    // Screen editor, inspector and bottom dock.
    await openFirstScreen();
    await auditSelector('screen-editor:tabs-toolbar-list', '.screen-workbench button', { reopen: openFirstScreen, waitMs: 110 });
    await openFirstScreen();
    await auditInspectorPanel();
    await auditSelector('bottom-dock', '.bottom-dock button', { waitMs: 90 });

    // Open every project node, then audit visible editor buttons per active editor.
    const rootButtons = [...document.querySelectorAll('.project-tree .tree-root')].filter(visible);
    for (let index = 0; index < rootButtons.length; index += 1) {
      const root = [...document.querySelectorAll('.project-tree .tree-root')].filter(visible)[index];
      if (!root || root.disabled) continue;
      const rootLabel = clean(root.textContent || root.title || index);
      root.click();
      await sleep(260);
      await auditSelector('editor:' + rootLabel, '.editor-surface button', {
        waitMs: 120,
        reopen: async () => {
          const current = [...document.querySelectorAll('.project-tree .tree-root')].filter(visible)[index];
          if (current && !current.disabled) {
            current.click();
            await sleep(90);
          }
        }
      });
    }

    // Explicitly verify representative destructive/additive flows that generic sweeps may skip or make disappear.
    await openRootByHint(['화면', 'Screen']);
    const beforeScreens = (await window.oryx.project.current()).screens.length;
    const addScreen = [...document.querySelectorAll('.project-tree button')].filter(visible).find((button) => clean(button.textContent).includes('추가') || clean(button.textContent).includes('Add'));
    if (addScreen) {
      const item = descriptor(addScreen, 0, 'targeted:screen-add');
      addScreen.click();
      await sleep(260);
      const afterScreens = (await window.oryx.project.current()).screens.length;
      record({ ...item, status: afterScreens > beforeScreens ? 'passed' : 'failed', reason: afterScreens > beforeScreens ? '화면 추가 확인' : '화면 수가 증가하지 않았습니다.', changed: afterScreens > beforeScreens ? ['project', 'ui'] : [] });
    }

    await openRootByHint(['연결', 'Connections']);
    const beforeConnections = (await window.oryx.project.current()).connections.length;
    const addConnectionButton = [...document.querySelectorAll('.editor-heading button')].filter(visible).find((button) => {
      const text = clean(button.textContent);
      return text.includes('Sim') || text.includes('XGT') || text.includes('Modbus') || text.includes('연결');
    });
    if (addConnectionButton) {
      const item = descriptor(addConnectionButton, 0, 'targeted:connection-add');
      addConnectionButton.click();
      await sleep(260);
      const afterConnections = (await window.oryx.project.current()).connections.length;
      record({ ...item, status: afterConnections > beforeConnections ? 'passed' : 'failed', reason: afterConnections > beforeConnections ? '연결 추가 확인' : '연결 수가 증가하지 않았습니다.', changed: afterConnections > beforeConnections ? ['project', 'ui'] : [] });
    }

    await openRootByHint(['태그', 'Tags']);
    const beforeTags = (await window.oryx.project.current()).tags.length;
    const addTagButton = [...document.querySelectorAll('.editor-heading button')].filter(visible).find((button) => clean(button.textContent).includes('태그') || clean(button.textContent).includes('Tag'));
    if (addTagButton) {
      const item = descriptor(addTagButton, 0, 'targeted:tag-add');
      addTagButton.click();
      await sleep(260);
      const afterTags = (await window.oryx.project.current()).tags.length;
      record({ ...item, status: afterTags > beforeTags ? 'passed' : 'failed', reason: afterTags > beforeTags ? '태그 추가 확인' : '태그 수가 증가하지 않았습니다.', changed: afterTags > beforeTags ? ['project', 'ui'] : [] });
    }

    const failed = items.filter((item) => item.status === 'failed');
    const skipped = items.filter((item) => item.status === 'skipped');
    const disabled = items.filter((item) => item.status === 'disabled');
    const planned = items.filter((item) => item.status === 'planned');
    const passed = items.filter((item) => item.status === 'passed').length;
    return {
      generatedAt: new Date().toISOString(),
      total: items.length,
      clicked: items.filter((item) => item.status === 'passed' || item.status === 'failed' || item.status === 'planned').length,
      passed,
      failed,
      skipped,
      disabled,
      planned,
      items
    };
  `;
}

function renderMarkdown(result: ButtonAuditResult): string {
  const lines = [
    '# Oryx Studio Button Audit',
    '',
    `- Generated: ${result.generatedAt}`,
    `- Total audited: ${result.total}`,
    `- Clicked/planned exercised: ${result.clicked}`,
    `- Passed: ${result.passed}`,
    `- Failed: ${result.failed.length}`,
    `- Disabled: ${result.disabled.length}`,
    `- Planned: ${result.planned.length}`,
    `- Skipped external/native: ${result.skipped.length}`,
    '',
    '## Failures',
    ''
  ];
  if (result.failed.length === 0) {
    lines.push('No failing buttons were detected.');
  } else {
    for (const item of result.failed) lines.push(`- ${item.context} #${item.index}: ${item.label || item.title} - ${item.reason}`);
  }
  lines.push('', '## Skipped External Dialogs', '');
  for (const item of result.skipped) lines.push(`- ${item.context} #${item.index}: ${item.label || item.title} - ${item.reason}`);
  lines.push('', '## Full Results', '');
  for (const item of result.items) {
    lines.push(`- [${item.status}] ${item.context} #${item.index}: ${item.label || item.title || '(icon)'} - ${item.reason}`);
  }
  return `${lines.join('\n')}\n`;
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

async function waitForSelector(window: BrowserWindow, selector: string, timeoutMs = 20_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const exists = await window.webContents.executeJavaScript(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    if (exists) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${selector}`);
}

