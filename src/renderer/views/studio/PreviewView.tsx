import React from 'react';
import { useStudioStore } from '../../store';
import { HmiCanvas } from '../../widgets/HmiCanvas';
import { createTranslator } from '../../i18n';

export function PreviewView() {
  const { project, writeTag, previewRunning, startPreview, stopPreview, selectedElementId } = useStudioStore();
  const t = createTranslator(useStudioStore((state) => state.locale));
  const preferredScreen = project?.screens.find((item) => item.elements.some((element) => element.id === selectedElementId)) ?? project?.screens[0];
  const [screenId, setScreenId] = React.useState(preferredScreen?.id);
  React.useEffect(() => {
    if (preferredScreen?.id && !screenId) setScreenId(preferredScreen.id);
  }, [preferredScreen?.id, screenId]);
  const screen = project?.screens.find((item) => item.id === screenId) ?? preferredScreen;
  if (!project || !screen) return null;

  const enabledConnections = project.connections.filter((connection) => connection.enabled);
  const liveTags = project.tags.filter((tag) => project.connections.some((connection) => connection.id === tag.connectionId && connection.enabled && connection.type !== 'simulated'));
  const badLiveTags = liveTags.filter((tag) => tag.quality !== 'good');

  return (
    <section className="preview-workbench">
      <div className="preview-screen-switcher">
        <span>Preview 화면</span>
        <select value={screen.id} onChange={(event) => setScreenId(event.target.value)}>
          {project.screens.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <div className="preview-status-strip">
          <span className={previewRunning ? 'status-pill good' : 'status-pill'}>{previewRunning ? 'Preview 실행 중' : 'Preview 정지'}</span>
          <span className="status-pill">{enabledConnections.length}개 연결 활성</span>
          {liveTags.length > 0 && <span className={badLiveTags.length ? 'status-pill bad' : 'status-pill good'}>PLC 태그 {liveTags.length - badLiveTags.length}/{liveTags.length} good</span>}
          {previewRunning && <button onClick={() => void stopPreview()}>정지</button>}
        </div>
      </div>
      {!previewRunning && (
        <div className="preview-overlay">
          <button onClick={() => void startPreview()}>{t('startStudioPreview')}</button>
        </div>
      )}
      <div className="screen-canvas-wrap preview-canvas">
        <HmiCanvas
          mode="runtime"
          screen={screen}
          screens={project.screens}
          tags={project.tags}
          resources={project.studioResources}
          scripts={project.scripts}
          onWriteTag={writeTag}
          onNavigateScreen={setScreenId}
        />
      </div>
    </section>
  );
}
