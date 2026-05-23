import React from 'react';
import { RuntimeApp } from '../runtime/RuntimeApp';
import { ProjectExplorer } from '../ProjectExplorer';
import { EditorHost } from '../EditorHost';
import { PropertiesInspector } from '../PropertiesInspector';
import { OutputPanel, StatusBar } from '../OutputPanel';
import { NewProjectWizard } from '../NewProjectWizard';
import { MenuTabs, Ribbon, StudioTitleBar, type RibbonTab } from './Ribbon';
import { useStudioStore } from '../../store';
import { dockLayoutLimits, type DockLayoutPreference } from '../../dockLayout';

type DockDimension = keyof Pick<DockLayoutPreference, 'leftSidebarWidth' | 'rightInspectorWidth' | 'bottomDockHeight'>;

const resizeLabels = {
  ko: {
    leftSidebarWidth: '좌측 사이드바 너비 조절',
    rightInspectorWidth: '우측 속성 패널 너비 조절',
    bottomDockHeight: '하단 Dock 높이 조절'
  },
  en: {
    leftSidebarWidth: 'Resize left sidebar',
    rightInspectorWidth: 'Resize right inspector',
    bottomDockHeight: 'Resize bottom dock'
  }
} as const;

export function AppShell() {
  const loadInitial = useStudioStore((state) => state.loadInitial);
  const appMode = useStudioStore((state) => state.appMode);
  const locale = useStudioStore((state) => state.locale);
  const layout = useStudioStore((state) => state.dockLayoutPreference);
  const setDockLayoutPreference = useStudioStore((state) => state.setDockLayoutPreference);
  const [activeRibbonTab, setActiveRibbonTab] = React.useState<RibbonTab>('project');

  React.useEffect(() => {
    const dispose = loadInitial();
    return () => {
      void dispose.then((fn) => fn?.());
    };
  }, [loadInitial]);

  if (appMode === 'runtime') return <RuntimeApp />;

  const labels = resizeLabels[locale];
  const workspaceStyle = {
    '--left-sidebar-width': `${layout.leftSidebarWidth}px`,
    '--right-inspector-width': `${layout.rightInspectorWidth}px`,
    '--bottom-dock-height': `${layout.bottomDockHeight}px`
  } as React.CSSProperties;

  function updateLayoutValue(key: DockDimension, value: number) {
    setDockLayoutPreference({ [key]: value });
  }

  function beginResize(key: DockDimension, event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const startValue = layout[key];
    let latestValue = startValue;

    const handleMove = (moveEvent: PointerEvent) => {
      const delta = key === 'bottomDockHeight'
        ? startY - moveEvent.clientY
        : key === 'rightInspectorWidth'
          ? startX - moveEvent.clientX
          : moveEvent.clientX - startX;
      latestValue = startValue + delta;
      setDockLayoutPreference({ [key]: latestValue });
    };
    const handleUp = () => {
      setDockLayoutPreference({ [key]: latestValue });
      document.body.classList.remove(key === 'bottomDockHeight' ? 'resizing-row' : 'resizing-sidebar');
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    document.body.classList.add(key === 'bottomDockHeight' ? 'resizing-row' : 'resizing-sidebar');
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp, { once: true });
  }

  function handleResizeKeyDown(key: DockDimension, event: React.KeyboardEvent<HTMLDivElement>) {
    const horizontal = key !== 'bottomDockHeight';
    const positiveKey = horizontal ? 'ArrowRight' : 'ArrowUp';
    const negativeKey = horizontal ? 'ArrowLeft' : 'ArrowDown';
    if (event.key !== positiveKey && event.key !== negativeKey) return;
    event.preventDefault();
    const step = event.shiftKey ? 32 : 16;
    const direction = event.key === positiveKey ? 1 : -1;
    const signedDirection = key === 'rightInspectorWidth' ? -direction : direction;
    updateLayoutValue(key, layout[key] + signedDirection * step);
  }

  function separator(
    key: DockDimension,
    className: string,
    orientation: 'vertical' | 'horizontal'
  ) {
    const limits = dockLayoutLimits[key];
    return (
      <div
        className={className}
        role="separator"
        aria-label={labels[key]}
        aria-orientation={orientation}
        aria-valuemin={limits.min}
        aria-valuemax={limits.max}
        aria-valuenow={layout[key]}
        tabIndex={0}
        title={labels[key]}
        onPointerDown={(event) => beginResize(key, event)}
        onKeyDown={(event) => handleResizeKeyDown(key, event)}
      />
    );
  }

  return (
    <div className="studio-shell">
      <StudioTitleBar />
      <MenuTabs activeTab={activeRibbonTab} onChange={setActiveRibbonTab} />
      <Ribbon activeTab={activeRibbonTab} />
      <div className="studio-workspace" style={workspaceStyle}>
        <ProjectExplorer />
        {separator('leftSidebarWidth', 'sidebar-resizer', 'vertical')}
        <EditorHost />
        {separator('rightInspectorWidth', 'right-sidebar-resizer', 'vertical')}
        <PropertiesInspector />
        {separator('bottomDockHeight', 'bottom-dock-resizer', 'horizontal')}
        <OutputPanel />
      </div>
      <NewProjectWizard />
      <StatusBar />
    </div>
  );
}
