import React from 'react';
import { Copy, Palette, Plus, Trash2 } from 'lucide-react';
import type { ScreenType } from '../../../shared/types';
import { useStudioStore } from '../../store';
import { createTranslator } from '../../i18n';

const screenTypes: Array<{ value: ScreenType; labelKey: 'baseScreen' | 'popupScreen' | 'frameScreen' | 'masterScreen' | 'imageScreen' }> = [
  { value: 'base', labelKey: 'baseScreen' },
  { value: 'popup', labelKey: 'popupScreen' },
  { value: 'frame', labelKey: 'frameScreen' },
  { value: 'master', labelKey: 'masterScreen' },
  { value: 'image', labelKey: 'imageScreen' }
];

const resolutionPresets = [
  { label: '1280 x 720 HD', width: 1280, height: 720 },
  { label: '1366 x 768 WXGA', width: 1366, height: 768 },
  { label: '1440 x 900', width: 1440, height: 900 },
  { label: '1600 x 900 HD+', width: 1600, height: 900 },
  { label: '1920 x 1080 Full HD', width: 1920, height: 1080 },
  { label: '1920 x 1200 WUXGA', width: 1920, height: 1200 }
];

export function ScreenManager() {
  const { project, createScreen, duplicateScreen, renameScreen, deleteScreen, setScreenType, saveScreen, openTab } = useStudioStore();
  const t = createTranslator(useStudioStore((state) => state.locale));
  const [name, setName] = React.useState('New Screen');
  const [type, setType] = React.useState<ScreenType>('base');
  if (!project) return null;

  function applyResolution(screenId: string, width: number, height: number) {
    const screen = project?.screens.find((item) => item.id === screenId);
    if (!screen || width < 320 || height < 240) return;
    void saveScreen({ ...screen, width: Math.round(width), height: Math.round(height) });
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>{t('screenManager')}</h2>
        <div className="heading-actions screen-create">
          <input value={name} onChange={(event) => setName(event.target.value)} />
          <select value={type} onChange={(event) => setType(event.target.value as ScreenType)}>
            {screenTypes.map((item) => <option key={item.value} value={item.value}>{t(item.labelKey)}</option>)}
          </select>
          <button onClick={() => void createScreen(name, type)}><Plus size={16} />{t('createScreen')}</button>
        </div>
      </div>
      <div className="studio-card-grid">
        {project.screens.map((screen) => (
          <article key={screen.id} className="studio-card">
            <div>
              <input
                className="screen-name-input"
                defaultValue={screen.name}
                onBlur={(event) => {
                  const next = event.target.value.trim();
                  if (next && next !== screen.name) void renameScreen(screen.id, next);
                  if (!next) event.target.value = screen.name;
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                }}
              />
              <span>{screen.width} x {screen.height} · {screen.elements.length} {t('objects')}</span>
            </div>
            <select value={screen.screenType ?? 'base'} onChange={(event) => void setScreenType(screen.id, event.target.value as ScreenType)}>
              {screenTypes.map((item) => <option key={item.value} value={item.value}>{t(item.labelKey)}</option>)}
            </select>
            <label className="screen-color-row">
              <Palette size={14} />
              <span>배경색</span>
              <input
                type="color"
                value={screen.backgroundColor ?? '#f7fafc'}
                onChange={(event) => void saveScreen({ ...screen, backgroundColor: event.target.value })}
              />
            </label>
            <div className="resolution-controls">
              <select
                value={`${screen.width}x${screen.height}`}
                onChange={(event) => {
                  const [width, height] = event.target.value.split('x').map(Number);
                  if (Number.isFinite(width) && Number.isFinite(height)) applyResolution(screen.id, width, height);
                }}
              >
                <option value={`${screen.width}x${screen.height}`}>현재 {screen.width} x {screen.height}</option>
                {resolutionPresets.map((preset) => (
                  <option key={`${preset.width}x${preset.height}`} value={`${preset.width}x${preset.height}`}>{preset.label}</option>
                ))}
              </select>
              <input
                key={`width-${screen.id}-${screen.width}`}
                type="number"
                min={320}
                defaultValue={screen.width}
                aria-label={`${screen.name} width`}
                onBlur={(event) => applyResolution(screen.id, Number(event.target.value), screen.height)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                }}
              />
              <input
                key={`height-${screen.id}-${screen.height}`}
                type="number"
                min={240}
                defaultValue={screen.height}
                aria-label={`${screen.name} height`}
                onBlur={(event) => applyResolution(screen.id, screen.width, Number(event.target.value))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                }}
              />
            </div>
            <div className="card-actions">
              <button onClick={() => openTab({ id: `screen-${screen.id}`, title: screen.name, kind: 'screen', resourceId: screen.id })}>{t('open')}</button>
              <button onClick={() => void duplicateScreen(screen.id)}><Copy size={14} />{t('duplicate')}</button>
              <button disabled={project.screens.length <= 1} onClick={() => {
                if (window.confirm(`${screen.name} 화면을 삭제할까요?`)) void deleteScreen(screen.id);
              }}><Trash2 size={14} />삭제</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
