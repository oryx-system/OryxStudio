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
    refreshPart11,
    pushFeedback
  } = useStudioStore();
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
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

  async function runRuntimeAction(label: string, action: () => Promise<unknown>) {
    try {
      const result = await action();
      pushFeedback({ severity: 'success', source: 'Runtime', message: `${label} 완료`, detail: JSON.stringify(result).slice(0, 300) });
      await refreshPart11();
    } catch (error) {
      pushFeedback({ severity: 'warning', source: 'Runtime', message: `${label} 실패`, detail: error instanceof Error ? error.message : String(error) });
    }
  }

  if (!project || !screen) return <div className="runtime-shell">Runtime 프로젝트를 불러오는 중입니다...</div>;

  if (!runtimeSession) {
    return (
      <main className="runtime-login">
        <form onSubmit={(event) => void submit(event)} className="login-panel">
          <div className="brand-mark">OR</div>
          <h1>Oryx Runtime</h1>
          <p>HMI 운전과 전자기록 조회를 위해 로그인하세요.</p>
          <label>사용자 ID<input value={username} onChange={(event) => setUsername(event.target.value)} /></label>
          <label>비밀번호<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {loginFailed && <div className="login-error">로그인에 실패했습니다.</div>}
          <button type="submit"><ShieldCheck size={17} />로그인</button>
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
          {runtimeStatus === 'running' ? '정지' : '시작'}
        </button>
        <button onClick={() => void logout()}><LogOut size={16} />로그아웃</button>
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
          <Panel title="드라이버 상태">
            {runtimeHealth.map((health) => (
              <div key={health.connectionId} className={`health-row ${health.status}`}>
                <span>{health.connectionId}</span>
                <strong>{health.status}</strong>
                <em>{health.latencyMs !== undefined ? `${health.latencyMs} ms` : 'latency -'} · stale {health.staleTags.length} · reconnect {health.reconnectCount}</em>
                {health.lastError && <small>{health.lastError}</small>}
              </div>
            ))}
            {runtimeHealth.length === 0 && <div className="muted-copy">Runtime 시작 전에는 드라이버 상태가 없습니다.</div>}
          </Panel>
          <Panel title="태그 품질">
            {project.tags.map((tag) => (
              <div key={tag.id} className={`quality-row ${tag.quality}`}>
                <span>{tag.name}</span>
                <strong>{tag.quality}</strong>
              </div>
            ))}
          </Panel>
          <Panel title="활성 알람">
            {alarmEvents.slice(0, 6).map((alarm) => <div key={alarm.id} className={`mini-alarm ${alarm.severity}`}>{alarm.message}</div>)}
            {alarmEvents.length === 0 && <div className="muted-copy">활성 알람이 없습니다.</div>}
          </Panel>
          <Panel title="진단">
            {diagnostics.slice(-6).map((item) => <div key={`${item.connectionId}-${item.timestamp}`} className="diag-line">{item.message}</div>)}
            {diagnostics.length === 0 && <div className="muted-copy">진단 메시지가 없습니다.</div>}
          </Panel>
          <Panel title="감사 로그">
            {auditEvents.slice(0, 5).map((item) => <div key={item.id} className="diag-line">{item.action} - {item.result}</div>)}
          </Panel>
          <Panel title="전자기록">
            <div className="runtime-panel-actions">
              <button className="runtime-export" onClick={() => void exportRecords()}><Download size={14} />Export</button>
              <button className="runtime-export" onClick={() => void runRuntimeAction('변조 감지 리포트', () => window.oryx.records.exportTamperReport())}><ShieldCheck size={14} />Tamper</button>
              <button className="runtime-export" onClick={() => void runRuntimeAction('DB 백업', () => window.oryx.runtime.backup.create())}><Download size={14} />Backup</button>
              <button className="runtime-export" onClick={() => void runRuntimeAction('감사 검토', () => window.oryx.audit.review('all', 'Runtime audit trail reviewed from operator panel.', 'accepted'))}>Review</button>
            </div>
            {electronicRecords.slice(0, 4).map((record) => <div key={record.id} className="diag-line">{record.type} - {record.recordRef}</div>)}
          </Panel>
          <Panel title="전자서명">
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
            <h2>전자서명</h2>
            <p>PLC 쓰기: {pendingWrite.tagName} = {String(pendingWrite.value)}</p>
            <label>사용자 ID<input value={runtimeSession.username} disabled /></label>
            <label>비밀번호<input type="password" value={signaturePassword} onChange={(event) => setSignaturePassword(event.target.value)} /></label>
            <label>사유<input value={signatureReason} onChange={(event) => setSignatureReason(event.target.value)} /></label>
            {signatureError && <div className="login-error">{signatureError}</div>}
            <div className="signature-actions">
              <button type="button" onClick={() => setPendingWrite(undefined)}>취소</button>
              <button type="submit"><ShieldCheck size={16} />서명 후 쓰기</button>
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
