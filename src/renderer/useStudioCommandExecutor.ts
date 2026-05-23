import React from 'react';
import { studioCommandById } from '../shared/commands';
import { dispatchStudioCommand, type StudioCommandId } from './studioCommandBus';
import { useStudioStore } from './store';

const screenCommandIds = new Set<StudioCommandId>([
  'edit.undo',
  'edit.redo',
  'edit.cut',
  'edit.copy',
  'edit.paste',
  'edit.duplicate',
  'object.delete',
  'object.group',
  'object.ungroup',
  'object.bringFront',
  'object.sendBack',
  'object.lock',
  'object.unlock',
  'object.show',
  'object.hide',
  'align.left',
  'align.centerX',
  'align.right',
  'align.top',
  'align.centerY',
  'align.bottom',
  'distribute.horizontal',
  'distribute.vertical',
  'view.fit',
  'grid.toggle'
]);

export function useStudioCommandExecutor() {
  const {
    project,
    tabs,
    activeTabId,
    previewRunning,
    newProject,
    openProject,
    saveProject,
    saveProjectAs,
    validateProject,
    startPreview,
    stopPreview,
    createRuntimeBundle,
    openTab,
    pushFeedback,
    resetDockLayout
  } = useStudioStore();

  return React.useCallback((id: StudioCommandId) => {
    const command = studioCommandById.get(id);
    if (command?.status !== 'enabled') {
      pushFeedback({
        severity: command?.status === 'planned' ? 'info' : 'warning',
        source: command?.category ?? '명령',
        message: command?.disabledReason ?? '이 명령은 현재 사용할 수 없습니다.',
        commandId: id
      });
      return;
    }

    const activeTab = tabs.find((tab) => tab.id === activeTabId);
    if (screenCommandIds.has(id) && activeTab?.kind !== 'screen') {
      const screen = project?.screens[0];
      if (!screen) {
        pushFeedback({
          severity: 'warning',
          source: '화면 편집기',
          message: '이 명령을 실행할 화면이 없습니다.',
          commandId: id
        });
        return;
      }
      openTab({ id: `screen-${screen.id}`, title: screen.name, kind: 'screen', resourceId: screen.id });
      pushFeedback({
        severity: 'info',
        source: '화면 편집기',
        message: '명령 실행을 위해 화면 탭을 열었습니다.',
        commandId: id
      });
      window.setTimeout(() => dispatchStudioCommand(id), 80);
      return;
    }

    switch (id) {
      case 'project.new':
        void newProject();
        break;
      case 'project.open':
        void openProject();
        break;
      case 'project.save':
        void saveProject();
        break;
      case 'project.saveAs':
        void saveProjectAs();
        break;
      case 'layout.reset':
        resetDockLayout();
        break;
      case 'tabs.tags':
        openTab({ id: 'tags', title: '태그 편집기', kind: 'tags' });
        pushFeedback({ severity: 'info', source: '도구', message: '태그 편집기를 열었습니다.', commandId: id });
        break;
      case 'tabs.tagBrowser':
        openTab({ id: 'tagBrowser', title: '태그 브라우저', kind: 'tagBrowser' });
        pushFeedback({ severity: 'info', source: '도구', message: '태그 브라우저를 열었습니다.', commandId: id });
        break;
      case 'tabs.connections':
        openTab({ id: 'connections', title: '연결 편집기', kind: 'connections' });
        pushFeedback({ severity: 'info', source: '도구', message: '연결 편집기를 열었습니다.', commandId: id });
        break;
      case 'tabs.screens':
        openTab({ id: 'screenManager', title: '화면 관리자', kind: 'screenManager' });
        pushFeedback({ severity: 'info', source: '화면', message: '화면 관리자를 열었습니다.', commandId: id });
        break;
      case 'tabs.symbols':
        openTab({ id: 'symbolLibrary', title: '심볼 라이브러리', kind: 'symbolLibrary' });
        pushFeedback({ severity: 'info', source: '도구', message: '심볼 라이브러리를 열었습니다.', commandId: id });
        break;
      case 'tabs.alarms':
        openTab({ id: 'alarms', title: '알람 편집기', kind: 'alarms' });
        pushFeedback({ severity: 'info', source: '도구', message: '알람 편집기를 열었습니다.', commandId: id });
        break;
      case 'tabs.trends':
        openTab({ id: 'trends', title: '트렌드 편집기', kind: 'trends' });
        pushFeedback({ severity: 'info', source: '도구', message: '트렌드 편집기를 열었습니다.', commandId: id });
        break;
      case 'tabs.recipes':
        openTab({ id: 'recipes', title: '레시피 편집기', kind: 'recipes' });
        pushFeedback({ severity: 'info', source: '도구', message: '레시피 편집기를 열었습니다.', commandId: id });
        break;
      case 'tabs.resources':
        openTab({ id: 'resources', title: '리소스 편집기', kind: 'resources' });
        pushFeedback({ severity: 'info', source: '도구', message: '리소스 편집기를 열었습니다.', commandId: id });
        break;
      case 'tabs.security':
        openTab({ id: 'security', title: '사용자 및 보안', kind: 'security' });
        pushFeedback({ severity: 'info', source: '도구', message: '사용자 및 보안 편집기를 열었습니다.', commandId: id });
        break;
      case 'tabs.scripts':
        openTab({ id: 'scripts', title: '스크립트', kind: 'scripts' });
        pushFeedback({ severity: 'info', source: '도구', message: 'Sandboxed JavaScript 스크립트 편집기를 열었습니다.', commandId: id });
        break;
      case 'tabs.validation':
        openTab({ id: 'validationCenter', title: '검증 센터', kind: 'validationCenter' });
        pushFeedback({ severity: 'info', source: '검증', message: '검증 센터를 열었습니다.', commandId: id });
        break;
      case 'tabs.commandPalette':
        openTab({ id: 'commandPalette', title: '명령 팔레트', kind: 'commandPalette' });
        pushFeedback({ severity: 'info', source: '도구', message: '명령 팔레트를 열었습니다.', commandId: id });
        break;
      case 'preview.toggle':
        void (previewRunning ? stopPreview() : startPreview());
        break;
      case 'preview.open':
        openTab({ id: 'preview', title: '미리보기', kind: 'preview' });
        pushFeedback({ severity: 'info', source: '미리보기', message: 'Preview 탭을 열었습니다.', commandId: id });
        break;
      case 'validation.run':
        void validateProject();
        openTab({ id: 'validationCenter', title: '검증 센터', kind: 'validationCenter' });
        break;
      case 'transfer.package':
      case 'transfer.deploy':
        void createRuntimeBundle();
        break;
      default:
        dispatchStudioCommand(id);
    }
  }, [
    activeTabId,
    createRuntimeBundle,
    newProject,
    openProject,
    openTab,
    previewRunning,
    project?.screens,
    pushFeedback,
    resetDockLayout,
    saveProject,
    saveProjectAs,
    startPreview,
    stopPreview,
    tabs,
    validateProject
  ]);
}
