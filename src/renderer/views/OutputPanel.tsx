import React from 'react';
import { AlertTriangle, CheckCircle2, Circle, Info, Search, Tag, Wrench } from 'lucide-react';
import { collectCrossReferences } from '../../shared/crossReference';
import { useStudioStore } from '../store';

type BottomTab = 'output' | 'watch' | 'diagnostics' | 'search';

export function OutputPanel() {
  const [tab, setTab] = React.useState<BottomTab>('output');
  const { project, validationIssues, alarmEvents, previewRunning, selectedElementId, openTab, setSelectedElement, feedbackEvents } = useStudioStore();
  const tags = project?.tags ?? [];
  const screens = project?.screens ?? [];
  const selectedElement = screens.flatMap((screen) => screen.elements.map((element) => ({ screen, element }))).find((item) => item.element.id === selectedElementId);
  const feedbackRows = feedbackEvents.slice(0, 16).map((event) => ({
    time: formatTime(event.timestamp),
    icon: event.severity === 'success' ? 'info' : event.severity,
    source: event.source,
    message: event.detail ? `${event.message} (${event.detail})` : event.message
  }));
  const validationRows = validationIssues.map((issue, index) => ({ time: `V${index + 1}`, icon: issue.severity, source: issue.source, message: issue.message }));
  const rows = [...feedbackRows, ...validationRows].length
    ? [...feedbackRows, ...validationRows]
    : [
        { time: 'Ready', icon: 'info', source: 'Studio', message: previewRunning ? '미리보기가 실행 중입니다.' : '프로젝트가 로드되었습니다.' },
        { time: 'Info', icon: 'info', source: 'Validation', message: '검증을 실행하면 결과가 여기에 표시됩니다.' }
      ];

  return (
    <footer className="output-panel bottom-dock">
      <div className="bottom-tabs">
        <button className={tab === 'output' ? 'active' : ''} onClick={() => setTab('output')}>출력</button>
        <button className={tab === 'watch' ? 'active' : ''} onClick={() => setTab('watch')}>태그 감시</button>
        <button className={tab === 'diagnostics' ? 'active' : ''} onClick={() => setTab('diagnostics')}>진단</button>
        <button className={tab === 'search' ? 'active' : ''} onClick={() => setTab('search')}>검색 결과</button>
        <span className="bottom-tab-spacer" />
        <span title="현재 탭의 표시 항목 수">{tabCount(tab, rows.length, tags.length, selectedElement ? 1 : alarmEvents.length)} 항목 표시</span>
        <Wrench size={14} />
      </div>

      <div className="bottom-grid">
        {tab === 'output' && <LogGrid rows={rows} />}
        {tab === 'watch' && <TagWatchPanel tags={tags} />}
        {tab === 'diagnostics' && <DiagnosticsPanel previewRunning={previewRunning} issues={validationIssues.length} alarms={alarmEvents.length} />}
        {tab === 'search' && (
          <SearchPanel
            selectedElement={selectedElement}
            alarmEvents={alarmEvents}
            onOpen={(screenId, elementId) => {
              const screen = screens.find((item) => item.id === screenId);
              if (!screen) return;
              openTab({ id: `screen-${screen.id}`, title: screen.name, kind: 'screen', resourceId: screen.id });
              setSelectedElement(elementId);
            }}
          />
        )}

        <section className="tag-watch-mini">
          <div className="mini-title"><Tag size={13} />태그 감시</div>
          {tags.slice(0, 7).map((tag) => (
            <div key={tag.id} className="watch-row">
              <span>{tag.name}</span>
              <strong>{formatValue(tag.value, tag.unit)}</strong>
            </div>
          ))}
        </section>

        <section className="search-mini">
          <div className="mini-title"><Search size={13} />검색 결과</div>
          {selectedElement ? (
            <>
              <span>{selectedElement.screen.name}</span>
              <strong>{selectedElement.element.label}</strong>
              <em>{selectedElement.element.tagName ?? '태그 없음'}</em>
            </>
          ) : (
            <>
              <span>{alarmEvents[0]?.state ?? '대기'}</span>
              <strong>{alarmEvents[0]?.message ?? '선택된 오브젝트가 없습니다.'}</strong>
              <em>Cross Reference / Address Search</em>
            </>
          )}
        </section>
      </div>
    </footer>
  );
}

function LogGrid({ rows }: { rows: Array<{ time: string; icon: string; source: string; message: string }> }) {
  return (
    <section className="log-grid">
      <div className="log-head"><span>시간</span><span>항목</span><span>메시지</span></div>
      {rows.map((row) => (
        <div key={`${row.time}-${row.message}`} className={`log-row ${row.icon}`}>
          <span>{row.time}</span>
          <span className="log-source">{iconFor(row.icon)}{row.source}</span>
          <span>{row.message}</span>
        </div>
      ))}
    </section>
  );
}

function TagWatchPanel({ tags }: { tags: NonNullable<ReturnType<typeof useStudioStore.getState>['project']>['tags'] }) {
  return (
    <section className="log-grid">
      <div className="log-head"><span>태그</span><span>품질</span><span>현재값</span></div>
      {tags.map((tag) => (
        <div key={tag.id} className="log-row info">
          <span>{tag.name}</span>
          <span className={`quality ${tag.quality}`}>{tag.quality}</span>
          <span>{formatValue(tag.value, tag.unit)}</span>
        </div>
      ))}
    </section>
  );
}

function DiagnosticsPanel({ previewRunning, issues, alarms }: { previewRunning: boolean; issues: number; alarms: number }) {
  const rows = [
    { label: 'Preview', value: previewRunning ? 'running' : 'stopped', severity: previewRunning ? 'info' : 'warning' },
    { label: 'Validation', value: `${issues} issue(s)`, severity: issues ? 'warning' : 'info' },
    { label: 'Alarms', value: `${alarms} event(s)`, severity: alarms ? 'warning' : 'info' }
  ];
  return (
    <section className="log-grid">
      <div className="log-head"><span>상태</span><span>분류</span><span>내용</span></div>
      {rows.map((row) => (
        <div key={row.label} className={`log-row ${row.severity}`}>
          <span>{row.label}</span>
          <span className="log-source">{iconFor(row.severity)}Diagnostics</span>
          <span>{row.value}</span>
        </div>
      ))}
    </section>
  );
}

function SearchPanel({
  selectedElement,
  alarmEvents,
  onOpen
}: {
  selectedElement?: { screen: { id: string; name: string }; element: { id: string; label: string; kind: string; tagName?: string } };
  alarmEvents: ReturnType<typeof useStudioStore.getState>['alarmEvents'];
  onOpen: (screenId: string, elementId?: string) => void;
}) {
  const project = useStudioStore((state) => state.project);
  const references = selectedElement?.element.tagName && project ? collectCrossReferences(project, selectedElement.element.tagName).slice(0, 12) : [];
  const rows = references.length
    ? references.map((reference) => ({ source: reference.location, label: reference.sourceLabel, detail: reference.detail, screenId: reference.screenId, elementId: reference.elementId }))
    : alarmEvents.slice(0, 5).map((alarm) => ({ source: alarm.state, label: alarm.message, detail: alarm.tagName, screenId: undefined, elementId: undefined }));
  return (
    <section className="log-grid">
      <div className="log-head"><span>위치</span><span>항목</span><span>참조</span></div>
      {rows.map((row) => (
        <button key={`${row.source}-${row.label}-${row.detail}`} className="log-row info clickable-row" onClick={() => row.screenId && onOpen(row.screenId, row.elementId)} disabled={!row.screenId}>
          <span>{row.source}</span>
          <span>{row.label}</span>
          <span>{row.detail}</span>
        </button>
      ))}
    </section>
  );
}

function tabCount(tab: BottomTab, output: number, watch: number, search: number) {
  if (tab === 'watch') return watch;
  if (tab === 'diagnostics') return 3;
  if (tab === 'search') return Math.max(1, search);
  return output;
}

export function StatusBar() {
  const { validationIssues, previewRunning, project, feedbackEvents } = useStudioStore();
  const errors = validationIssues.filter((issue) => issue.severity === 'error').length;
  const warnings = validationIssues.filter((issue) => issue.severity === 'warning').length;
  const infos = validationIssues.filter((issue) => issue.severity === 'info').length || 0;
  const screen = project?.screens[0];
  const latest = feedbackEvents[0];

  return (
    <div className="status-bar">
      <span title={latest?.detail}>{latest ? latest.message : '준비'}</span>
      <span>해상도 {screen?.width ?? 1920} x {screen?.height ?? 1080}</span>
      <span>스크립트 <strong>{project?.scripts.length ?? 0}개</strong></span>
      <span className="progress-meter"><i style={{ width: '12.4%' }} /></span>
      <span className="status-right">검증</span>
      <span className="status-pill warning"><AlertTriangle size={13} />{warnings}</span>
      <span className="status-pill error"><Circle size={12} />{errors}</span>
      <span className="status-pill info"><Info size={13} />{infos}</span>
      <span className={previewRunning ? 'status-ok running' : 'status-ok'}><CheckCircle2 size={14} />{previewRunning ? '미리보기 실행 중' : '오류 없음'}</span>
    </div>
  );
}

function iconFor(severity: string) {
  if (severity === 'error') return <Circle size={11} className="error-icon" />;
  if (severity === 'warning') return <AlertTriangle size={12} className="warning-icon" />;
  return <Info size={12} className="info-icon" />;
}

function formatValue(value: number | string, unit: string) {
  return `${typeof value === 'number' ? value.toFixed(2) : value}${unit ? ` ${unit}` : ''}`;
}

function formatTime(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString('ko-KR', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
