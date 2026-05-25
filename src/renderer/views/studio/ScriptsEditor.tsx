import React from 'react';
import { FileCode2, Play, Plus, ShieldCheck, Trash2, Wand2 } from 'lucide-react';
import type { ScriptDefinition, ScriptScope, ScriptSnippet, ScriptTestResult, ScriptTrigger } from '../../../shared/types';
import { validateScriptCode } from '../../../shared/oryxScript';
import { useStudioStore } from '../../store';

const scopes: ScriptScope[] = ['object', 'screen', 'global'];
const triggers: ScriptTrigger[] = ['object-click', 'screen-open', 'tag-change', 'preview-tick', 'manual'];

export function ScriptsEditor() {
  const project = useStudioStore((state) => state.project);
  const saveScripts = useStudioStore((state) => state.saveScripts);
  const pushFeedback = useStudioStore((state) => state.pushFeedback);
  const locale = useStudioStore((state) => state.locale);
  const labels = scriptLabels(locale);
  const [selectedId, setSelectedId] = React.useState(project?.scripts[0]?.id);
  const [snippets, setSnippets] = React.useState<ScriptSnippet[]>([]);
  const [testResult, setTestResult] = React.useState<ScriptTestResult>();
  const [testing, setTesting] = React.useState(false);
  const scripts = project?.scripts ?? [];
  const selected = scripts.find((script) => script.id === selectedId) ?? scripts[0];
  const issues = selected ? validateScriptCode(selected.code) : [];

  React.useEffect(() => {
    if (!selectedId && scripts[0]) setSelectedId(scripts[0].id);
  }, [scripts, selectedId]);

  React.useEffect(() => {
    void window.oryx.scripts.listSnippets().then(setSnippets).catch((error) => {
      pushFeedback({ severity: 'warning', source: labels.source, message: labels.snippetLoadFailed, detail: error instanceof Error ? error.message : String(error) });
    });
  }, [labels.snippetLoadFailed, labels.source, pushFeedback]);

  if (!project) return <section className="editor-panel">{labels.loading}</section>;

  function persist(nextScripts: ScriptDefinition[], message?: string) {
    void saveScripts(nextScripts);
    if (message) pushFeedback({ severity: 'info', source: labels.source, message });
  }

  function addScript(snippet?: ScriptSnippet) {
    const now = Date.now();
    const next: ScriptDefinition = {
      id: `script-${now}`,
      name: snippet?.name ?? `${labels.objectScript} ${scripts.length + 1}`,
      description: snippet?.description ?? labels.defaultDescription,
      language: 'javascript',
      scope: snippet?.scope ?? 'object',
      trigger: snippet?.trigger ?? 'object-click',
      enabled: true,
      timeoutMs: 250,
      updatedAt: now,
      code: snippet?.code ?? "const value = tags.read('PUMP101.RUN');\nobject.setColor(value ? '#2f8a56' : '#8f3430');\naudit.log('스크립트가 오브젝트 색상을 갱신했습니다.');"
    };
    setSelectedId(next.id);
    setTestResult(undefined);
    persist([...scripts, next], `${next.name} ${labels.added}`);
  }

  function update(id: string, patch: Partial<ScriptDefinition>) {
    setTestResult(undefined);
    persist(scripts.map((script) => (script.id === id ? { ...script, ...patch, language: 'javascript', updatedAt: Date.now() } : script)));
  }

  function remove(id: string) {
    const script = scripts.find((item) => item.id === id);
    if (!script) return;
    if (!window.confirm(labels.deleteConfirm(script.name))) return;
    const next = scripts.filter((item) => item.id !== id);
    setSelectedId(next[0]?.id);
    setTestResult(undefined);
    persist(next, `${script.name} ${labels.deleted}`);
  }

  function insertSnippet(snippet: ScriptSnippet) {
    if (!selected) {
      addScript(snippet);
      return;
    }
    update(selected.id, {
      name: selected.name || snippet.name,
      description: selected.description || snippet.description,
      scope: snippet.scope,
      trigger: snippet.trigger,
      code: snippet.code
    });
  }

  async function testSelected() {
    if (!selected) return;
    setTesting(true);
    try {
      const result = await window.oryx.scripts.test({ script: selected, event: 'manual' });
      setTestResult(result);
      pushFeedback({
        severity: result.ok ? 'success' : 'warning',
        source: labels.source,
        message: result.ok ? labels.testPassed : labels.testFailed,
        detail: result.error
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <section className="editor-panel scripts-editor">
      <div className="editor-heading">
        <FileCode2 size={18} />
        <h2>{labels.title}</h2>
        <span className="status-pill good"><ShieldCheck size={13} />{labels.sandboxed}</span>
        <div className="heading-actions">
          <button onClick={() => addScript()}><Plus size={15} />{labels.addScript}</button>
        </div>
      </div>

      <div className="scripts-layout">
        <aside className="script-list">
          {scripts.map((script) => (
            <button key={script.id} className={script.id === selected?.id ? 'active' : ''} onClick={() => setSelectedId(script.id)} title={script.description ?? script.name}>
              <strong>{script.name}</strong>
              <span>{scopeLabel(script.scope, locale)} / {triggerLabel(script.trigger, locale)}</span>
              {!script.enabled && <em>{labels.disabled}</em>}
            </button>
          ))}
          {scripts.length === 0 && <div className="planned-empty">{labels.empty}</div>}
        </aside>

        {selected ? (
          <main className="script-detail">
            <div className="script-form-grid">
              <label>{labels.name}<input value={selected.name} onChange={(event) => update(selected.id, { name: event.target.value })} /></label>
              <label>{labels.scope}
                <select value={selected.scope} onChange={(event) => update(selected.id, { scope: event.target.value as ScriptScope })}>
                  {scopes.map((scope) => <option key={scope} value={scope}>{scopeLabel(scope, locale)}</option>)}
                </select>
              </label>
              <label>{labels.trigger}
                <select value={selected.trigger} onChange={(event) => update(selected.id, { trigger: event.target.value as ScriptTrigger })}>
                  {triggers.map((trigger) => <option key={trigger} value={trigger}>{triggerLabel(trigger, locale)}</option>)}
                </select>
              </label>
              <label>{labels.timeout}<input type="number" min={50} max={1000} value={selected.timeoutMs} onChange={(event) => update(selected.id, { timeoutMs: Number(event.target.value) })} /></label>
            </div>
            <label className="script-description">{labels.description}<input value={selected.description ?? ''} onChange={(event) => update(selected.id, { description: event.target.value })} /></label>

            <div className="script-snippet-panel">
              <header>
                <strong><Wand2 size={14} />{labels.snippets}</strong>
                <span>{labels.snippetHelp}</span>
              </header>
              <div className="script-snippet-list">
                {snippets.map((snippet) => (
                  <button key={snippet.id} type="button" onClick={() => insertSnippet(snippet)} title={snippet.description}>
                    <strong>{snippet.name}</strong>
                    <span>{scopeLabel(snippet.scope, locale)} / {triggerLabel(snippet.trigger, locale)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="check-row">
              <label><input type="checkbox" checked={selected.enabled} onChange={(event) => update(selected.id, { enabled: event.target.checked })} />{labels.enabled}</label>
              <button onClick={() => void testSelected()} disabled={testing || issues.length > 0}><Play size={15} />{testing ? labels.testing : labels.testRun}</button>
              <button onClick={() => remove(selected.id)} title={labels.deleteScript}><Trash2 size={15} />{labels.delete}</button>
            </div>
            <textarea
              className="script-code"
              spellCheck={false}
              value={selected.code}
              onChange={(event) => update(selected.id, { code: event.target.value })}
            />
            <div className={issues.length ? 'script-issues error' : 'script-issues ok'}>
              {issues.length ? issues.map((issue) => <span key={issue}>{issue}</span>) : <span>{labels.validationPassed}</span>}
            </div>
            {testResult && (
              <div className={testResult.ok ? 'script-test-result ok' : 'script-test-result error'}>
                <strong>{testResult.ok ? labels.testPassed : labels.testFailed}</strong>
                <span>{labels.duration}: {testResult.durationMs} ms</span>
                <span>{labels.writes}: {testResult.writes.length}</span>
                <span>{labels.patches}: {testResult.patches.length}</span>
                {testResult.error && <em>{testResult.error}</em>}
                {testResult.auditMessages.map((message) => <code key={message}>{message}</code>)}
              </div>
            )}
            <div className="script-api-help">
              <strong>{labels.allowedApi}</strong>
              <code>tags.read(name)</code>
              <code>await tags.write(name, value, options)</code>
              <code>plc.read(binding)</code>
              <code>await plc.write(binding, value, options)</code>
              <code>object.setColor(color)</code>
              <code>object.setText(text)</code>
              <code>object.setVisible(true)</code>
              <code>screen.open(screenIdOrName)</code>
              <code>screen.setColor(objectId, color)</code>
              <code>audit.log(message)</code>
            </div>
          </main>
        ) : (
          <main className="script-detail empty-state">{labels.emptyDetail}</main>
        )}
      </div>
    </section>
  );
}

function scopeLabel(scope: ScriptScope, locale: string): string {
  if (locale !== 'ko') return scope;
  if (scope === 'object') return '오브젝트';
  if (scope === 'screen') return '화면';
  return '전역';
}

function triggerLabel(trigger: ScriptTrigger, locale: string): string {
  if (locale !== 'ko') return trigger;
  const labels: Record<ScriptTrigger, string> = {
    'object-click': '오브젝트 클릭',
    'screen-open': '화면 열림',
    'tag-change': '태그 변경',
    'preview-tick': 'Preview 주기',
    manual: '수동 실행'
  };
  return labels[trigger];
}

function scriptLabels(locale: string) {
  const ko = locale === 'ko';
  return {
    title: ko ? '스크립트' : 'Scripts',
    source: ko ? '스크립트' : 'Script',
    sandboxed: ko ? 'Sandboxed JavaScript' : 'Sandboxed JavaScript',
    addScript: ko ? '스크립트 추가' : 'Add Script',
    objectScript: ko ? '오브젝트 스크립트' : 'Object Script',
    defaultDescription: ko ? '모든 오브젝트의 동작 탭에서 선택할 수 있는 JavaScript 스크립트입니다.' : 'JavaScript script that can be selected from every object Action tab.',
    added: ko ? '스크립트를 추가했습니다.' : 'script added.',
    deleted: ko ? '스크립트를 삭제했습니다.' : 'script deleted.',
    disabled: ko ? '비활성' : 'Disabled',
    empty: ko ? '아직 스크립트가 없습니다. 스크립트를 추가하면 모든 오브젝트 동작 탭에서 선택할 수 있습니다.' : 'No scripts yet. Add a script, then select it from any object Action tab.',
    emptyDetail: ko ? '스크립트를 추가하면 여기에서 편집할 수 있습니다.' : 'Add a script to edit it here.',
    name: ko ? '이름' : 'Name',
    scope: ko ? '범위' : 'Scope',
    trigger: ko ? '트리거' : 'Trigger',
    timeout: ko ? '제한 시간 ms' : 'Timeout ms',
    description: ko ? '설명' : 'Description',
    snippets: ko ? '스니펫' : 'Snippets',
    snippetHelp: ko ? '등록 태그, 직접주소, 전자서명 쓰기 예시를 빠르게 넣습니다.' : 'Insert tag, direct address, and signature-write examples.',
    snippetLoadFailed: ko ? '스크립트 스니펫을 불러오지 못했습니다.' : 'Failed to load script snippets.',
    enabled: ko ? '사용' : 'Enabled',
    testRun: ko ? '테스트 실행' : 'Run Test',
    testing: ko ? '테스트 중' : 'Testing',
    delete: ko ? '삭제' : 'Delete',
    deleteScript: ko ? '스크립트 삭제' : 'Delete script',
    deleteConfirm: (name: string) => ko ? `${name} 스크립트를 삭제할까요? 연결된 오브젝트 동작은 검증에서 경고됩니다.` : `Delete ${name}? Connected object actions will be reported by validation.`,
    validationPassed: ko ? '검증 통과: 제한된 API만 사용합니다.' : 'Validation passed: restricted API only.',
    testPassed: ko ? '스크립트 테스트 통과' : 'Script test passed',
    testFailed: ko ? '스크립트 테스트 실패' : 'Script test failed',
    duration: ko ? '실행 시간' : 'Duration',
    writes: ko ? '쓰기 요청' : 'Writes',
    patches: ko ? '오브젝트 변경' : 'Patches',
    allowedApi: ko ? '허용 API' : 'Allowed API',
    loading: ko ? '프로젝트를 불러오는 중입니다...' : 'Loading project...'
  };
}
