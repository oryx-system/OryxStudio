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
  'edit.copyStyle',
  'edit.pasteStyle',
  'object.delete',
  'object.group',
  'object.ungroup',
  'object.bringFront',
  'object.sendBack',
  'object.lock',
  'object.unlock',
  'object.show',
  'object.hide',
  'object.sameWidth',
  'object.sameHeight',
  'object.rotate90',
  'object.flipHorizontal',
  'object.flipVertical',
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
        pushFeedback({ severity: 'warning', source: '화면 편집기', message: '이 명령을 실행할 화면이 없습니다.', commandId: id });
        return;
      }
      openTab({ id: `screen-${screen.id}`, title: screen.name, kind: 'screen', resourceId: screen.id });
      pushFeedback({ severity: 'info', source: '화면 편집기', message: '명령 실행을 위해 화면 탭을 열었습니다.', commandId: id });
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
        openEditorTab('tags', '태그 편집기', 'tags', '태그 편집기를 열었습니다.');
        break;
      case 'tabs.tagBrowser':
        openEditorTab('tagBrowser', '태그 브라우저', 'tagBrowser', '태그 브라우저를 열었습니다.');
        break;
      case 'tabs.connections':
        openEditorTab('connections', '연결 편집기', 'connections', '연결 편집기를 열었습니다.');
        break;
      case 'tabs.screens':
        openEditorTab('screenManager', '화면 관리자', 'screenManager', '화면 관리자를 열었습니다.');
        break;
      case 'tabs.symbols':
        openEditorTab('symbolLibrary', '심볼 라이브러리', 'symbolLibrary', '심볼 라이브러리를 열었습니다.');
        break;
      case 'tabs.templates':
        openEditorTab('symbolLibrary', '템플릿 라이브러리', 'symbolLibrary', '템플릿 라이브러리를 열었습니다.');
        break;
      case 'tabs.alarms':
        openEditorTab('alarms', '알람 편집기', 'alarms', '알람 편집기를 열었습니다.');
        break;
      case 'tabs.trends':
        openEditorTab('trends', '트렌드 편집기', 'trends', '트렌드 편집기를 열었습니다.');
        break;
      case 'tabs.recipes':
        openEditorTab('recipes', '레시피 편집기', 'recipes', '레시피 편집기를 열었습니다.');
        break;
      case 'tabs.resources':
        openEditorTab('resources', '리소스 편집기', 'resources', '리소스 편집기를 열었습니다.');
        break;
      case 'tabs.security':
        openEditorTab('security', '사용자 및 보안', 'security', '사용자 및 보안 편집기를 열었습니다.');
        break;
      case 'tabs.scripts':
        openEditorTab('scripts', '스크립트', 'scripts', 'Sandboxed JavaScript 스크립트 편집기를 열었습니다.');
        break;
      case 'tabs.validation':
        openEditorTab('validationCenter', '검증 센터', 'validationCenter', '검증 센터를 열었습니다.');
        break;
      case 'tabs.commandPalette':
        openEditorTab('commandPalette', '명령 팔레트', 'commandPalette', '명령 팔레트를 열었습니다.');
        break;
      case 'preview.toggle':
        void (previewRunning ? stopPreview() : startPreview());
        break;
      case 'preview.open':
        openEditorTab('preview', '미리보기', 'preview', 'Preview 탭을 열었습니다.', '미리보기');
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

    function openEditorTab(
      tabId: string,
      title: string,
      kind: Parameters<typeof openTab>[0]['kind'],
      message: string,
      source = '도구'
    ) {
      openTab({ id: tabId, title, kind });
      pushFeedback({ severity: 'info', source, message, commandId: id });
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
