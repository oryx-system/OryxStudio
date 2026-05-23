import React from 'react';
import { Download, LogOut, Play, ShieldCheck, Square } from 'lucide-react';
import type { SignRequest } from '../../../shared/types';
import { useStudioStore } from '../../store';
import { HmiCanvas } from '../../widgets/HmiCanvas';

export function RuntimeApp() {
  const {
    project,
    runtimeSession,
    runtimeStatus,
    alarmEvents,
    auditEvents,
    electronicRecords,
    electronicSignatures,
    diagnostics,
    runtimeHealth,
    login,
    logout,
    startRuntime,
    stopRuntime,
    runtimeWriteTag,
    exportRecords,
    refreshPart11
  } = useStudioStore();
  const [username, setUsername] = React.useState('operator');
  const [password, setPassword] = React.useState('operator');
  const [loginFailed, setLoginFailed] = React.useState(false);
  const [pendingWrite, setPendingWrite] = React.useState<{ tagName: string; value: number | string }>();
  const [signaturePassword, setSignaturePassword] = React.useState('');
  const [signatureReason, setSignatureReason] = React.useState('Operator action');
  const [signatureError, setSignatureError] = React.useState('');
  const [activeScreenId, setActiveScreenId] = React.useState<string>();
  const screen = project?.screens.find((item) => item.id === activeScreenId) ?? project?.screens[0];

  React.useEffect(() => {
    if (project?.screens[0]?.id && !activeScreenId) setActiveScreenId(project.screens[0].id);
  }, [activeScreenId, project?.screens]);

  React.useEffect(() => {
    if (runtimeSession) void refreshPart11();
  }, [runtimeSession, refreshPart11]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoginFailed(!(await login(username, password)));
  }

  if (!project || !screen) return <div className="runtime-shell">Loading runtime...</div>;

  if (!runtimeSession) {
    return (
      <main className="runtime-login">
        <form onSubmit={(event) => void submit(event)} className="login-panel">
          <div className="brand-mark">OR</div>
          <h1>Oryx Runtime</h1>
          <p>Sign in to operate this HMI station.</p>
          <label>Username<input value={username} onChange={(event) => setUsername(event.target.value)} /></label>
          <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {loginFailed && <div className="login-error">Login failed.</div>}
          <button type="submit"><ShieldCheck size={17} />Sign in</button>
        </form>
      </main>
    );
  }

  return (
    <div className="runtime-shell">
      <header className="runtime-bar">
        <div>
          <strong>Oryx Runtime</strong>
          <span>{project.manifest.name} - {runtimeSession.username} / {runtimeSession.role}</span>
        </div>
        <div className={`runtime-status ${runtimeStatus}`}>{runtimeStatus}</div>
        <button onClick={() => void (runtimeStatus === 'running' ? stopRuntime() : startRuntime())}>
          {runtimeStatus === 'running' ? <Square size={16} /> : <Play size={16} />}
          {runtimeStatus === 'running' ? 'Stop' : 'Start'}
        </button>
        <button onClick={() => void logout()}><LogOut size={16} />Logout</button>
      </header>
      <main className="runtime-main">
        <section className="runtime-canvas">
          <HmiCanvas
            mode="runtime"
            screen={screen}
            screens={project.screens}
            tags={project.tags}
            resources={project.studioResources}
            scripts={project.scripts}
            onWriteTag={async (tagName, value) => setPendingWrite({ tagName, value })}
            onNavigateScreen={setActiveScreenId}
          />
        </section>
        <aside className="runtime-side">
          <Panel title="Driver Health">
            {runtimeHealth.map((health) => (
              <div key={health.connectionId} className={`health-row ${health.status}`}>
                <span>{health.connectionId}</span>
                <strong>{health.status}</strong>
                <em>{health.latencyMs !== undefined ? `${health.latencyMs} ms` : 'latency -'} · stale {health.staleTags.length} · reconnect {health.reconnectCount}</em>
                {health.lastError && <small>{health.lastError}</small>}
              </div>
            ))}
            {runtimeHealth.length === 0 && <div className="muted-copy">Driver health is not available until Runtime starts.</div>}
          </Panel>
          <Panel title="Tag Quality">
            {project.tags.map((tag) => (
              <div key={tag.id} className={`quality-row ${tag.quality}`}>
                <span>{tag.name}</span>
                <strong>{tag.quality}</strong>
              </div>
            ))}
          </Panel>
          <Panel title="Active Alarms">
            {alarmEvents.slice(0, 6).map((alarm) => <div key={alarm.id} className={`mini-alarm ${alarm.severity}`}>{alarm.message}</div>)}
            {alarmEvents.length === 0 && <div className="muted-copy">No active alarms.</div>}
          </Panel>
          <Panel title="Diagnostics">
            {diagnostics.slice(-6).map((item) => <div key={`${item.connectionId}-${item.timestamp}`} className="diag-line">{item.message}</div>)}
            {diagnostics.length === 0 && <div className="muted-copy">No diagnostics.</div>}
          </Panel>
          <Panel title="Audit">
            {auditEvents.slice(0, 5).map((item) => <div key={item.id} className="diag-line">{item.action} - {item.result}</div>)}
          </Panel>
          <Panel title="Electronic Records">
            <button className="runtime-export" onClick={() => void exportRecords()}><Download size={14} />Export</button>
            {electronicRecords.slice(0, 4).map((record) => <div key={record.id} className="diag-line">{record.type} - {record.recordRef}</div>)}
          </Panel>
          <Panel title="Electronic Signatures">
            {electronicSignatures.slice(0, 4).map((signature) => <div key={signature.id} className="diag-line">{signature.signerUsername} - {signature.meaning}</div>)}
          </Panel>
        </aside>
      </main>
      {pendingWrite && (
        <div className="signature-modal">
          <form className="signature-panel" onSubmit={(event) => {
            event.preventDefault();
            const request: SignRequest = {
              username: runtimeSession.username,
              password: signaturePassword,
              meaning: 'responsibility',
              reason: signatureReason
            };
            void runtimeWriteTag(pendingWrite.tagName, pendingWrite.value, request)
              .then(() => {
                setPendingWrite(undefined);
                setSignaturePassword('');
                setSignatureError('');
              })
              .catch((error) => setSignatureError(error instanceof Error ? error.message : String(error)));
          }}>
            <h2>Electronic Signature</h2>
            <p>Signing PLC write for {pendingWrite.tagName} = {String(pendingWrite.value)}</p>
            <label>Username<input value={runtimeSession.username} disabled /></label>
            <label>Password<input type="password" value={signaturePassword} onChange={(event) => setSignaturePassword(event.target.value)} /></label>
            <label>Reason<input value={signatureReason} onChange={(event) => setSignatureReason(event.target.value)} /></label>
            {signatureError && <div className="login-error">{signatureError}</div>}
            <div className="signature-actions">
              <button type="button" onClick={() => setPendingWrite(undefined)}>Cancel</button>
              <button type="submit"><ShieldCheck size={16} />Sign and Write</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="runtime-panel">
      <div className="panel-title">{title}</div>
      {children}
    </section>
  );
}
