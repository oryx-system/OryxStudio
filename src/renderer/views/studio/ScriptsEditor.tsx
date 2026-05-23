import React from 'react';
import { FileCode2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type { ScriptDefinition, ScriptScope, ScriptTrigger } from '../../../shared/types';
import { validateScriptCode } from '../../../shared/oryxScript';
import { useStudioStore } from '../../store';

const scopes: ScriptScope[] = ['object', 'screen', 'global'];
const triggers: ScriptTrigger[] = ['object-click', 'screen-open', 'tag-change', 'preview-tick', 'manual'];

export function ScriptsEditor() {
  const project = useStudioStore((state) => state.project);
  const saveScripts = useStudioStore((state) => state.saveScripts);
  const pushFeedback = useStudioStore((state) => state.pushFeedback);
  const [selectedId, setSelectedId] = React.useState(project?.scripts[0]?.id);
  const scripts = project?.scripts ?? [];
  const selected = scripts.find((script) => script.id === selectedId) ?? scripts[0];
  const issues = selected ? validateScriptCode(selected.code) : [];

  React.useEffect(() => {
    if (!selectedId && scripts[0]) setSelectedId(scripts[0].id);
  }, [scripts, selectedId]);

  if (!project) return <section className="editor-panel">Loading project...</section>;

  function persist(nextScripts: ScriptDefinition[], message?: string) {
    void saveScripts(nextScripts);
    if (message) pushFeedback({ severity: 'info', source: 'Script', message });
  }

  function addScript() {
    const now = Date.now();
    const next: ScriptDefinition = {
      id: `script-${now}`,
      name: `Object Script ${scripts.length + 1}`,
      description: 'JavaScript script that can be selected from every object Action tab.',
      language: 'javascript',
      scope: 'object',
      trigger: 'object-click',
      enabled: true,
      timeoutMs: 250,
      updatedAt: now,
      code: `const value = tags.read('PUMP_RUNNING');\nobject.setColor(value ? '#2f8a56' : '#8f3430');\naudit.log('Script updated object color.');`
    };
    setSelectedId(next.id);
    persist([...scripts, next], `${next.name} script added.`);
  }

  function update(id: string, patch: Partial<ScriptDefinition>) {
    persist(scripts.map((script) => (script.id === id ? { ...script, ...patch, language: 'javascript', updatedAt: Date.now() } : script)));
  }

  function remove(id: string) {
    const script = scripts.find((item) => item.id === id);
    if (!script) return;
    if (!window.confirm(`Delete ${script.name}? Connected object actions will be reported by validation.`)) return;
    const next = scripts.filter((item) => item.id !== id);
    setSelectedId(next[0]?.id);
    persist(next, `${script.name} script deleted.`);
  }

  return (
    <section className="editor-panel scripts-editor">
      <div className="editor-heading">
        <FileCode2 size={18} />
        <h2>Scripts</h2>
        <span className="status-pill good"><ShieldCheck size={13} />Sandboxed JavaScript</span>
        <div className="heading-actions">
          <button onClick={addScript}><Plus size={15} />Add Script</button>
        </div>
      </div>

      <div className="scripts-layout">
        <aside className="script-list">
          {scripts.map((script) => (
            <button key={script.id} className={script.id === selected?.id ? 'active' : ''} onClick={() => setSelectedId(script.id)} title={script.description ?? script.name}>
              <strong>{script.name}</strong>
              <span>{script.scope} / {script.trigger}</span>
              {!script.enabled && <em>Disabled</em>}
            </button>
          ))}
          {scripts.length === 0 && <div className="planned-empty">No scripts yet. Add a script, then select it from any object Action tab.</div>}
        </aside>

        {selected ? (
          <main className="script-detail">
            <div className="script-form-grid">
              <label>Name<input value={selected.name} onChange={(event) => update(selected.id, { name: event.target.value })} /></label>
              <label>Scope
                <select value={selected.scope} onChange={(event) => update(selected.id, { scope: event.target.value as ScriptScope })}>
                  {scopes.map((scope) => <option key={scope} value={scope}>{scope}</option>)}
                </select>
              </label>
              <label>Trigger
                <select value={selected.trigger} onChange={(event) => update(selected.id, { trigger: event.target.value as ScriptTrigger })}>
                  {triggers.map((trigger) => <option key={trigger} value={trigger}>{trigger}</option>)}
                </select>
              </label>
              <label>Timeout ms<input type="number" min={50} max={1000} value={selected.timeoutMs} onChange={(event) => update(selected.id, { timeoutMs: Number(event.target.value) })} /></label>
            </div>
            <label className="script-description">Description<input value={selected.description ?? ''} onChange={(event) => update(selected.id, { description: event.target.value })} /></label>
            <div className="check-row">
              <label><input type="checkbox" checked={selected.enabled} onChange={(event) => update(selected.id, { enabled: event.target.checked })} />Enabled</label>
              <button onClick={() => remove(selected.id)} title="Delete script"><Trash2 size={15} />Delete</button>
            </div>
            <textarea
              className="script-code"
              spellCheck={false}
              value={selected.code}
              onChange={(event) => update(selected.id, { code: event.target.value })}
            />
            <div className={issues.length ? 'script-issues error' : 'script-issues ok'}>
              {issues.length ? issues.map((issue) => <span key={issue}>{issue}</span>) : <span>Validation passed: restricted API only.</span>}
            </div>
            <div className="script-api-help">
              <strong>Allowed API</strong>
              <code>tags.read(name)</code>
              <code>await tags.write(name, value, options)</code>
              <code>object.setColor(color)</code>
              <code>object.setText(text)</code>
              <code>object.setVisible(true)</code>
              <code>screen.open(screenIdOrName)</code>
              <code>screen.setColor(objectId, color)</code>
              <code>audit.log(message)</code>
            </div>
          </main>
        ) : (
          <main className="script-detail empty-state">Add a script to edit it here.</main>
        )}
      </div>
    </section>
  );
}
