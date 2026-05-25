import React from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  BringToFront,
  Copy,
  Crosshair,
  FlipHorizontal,
  FlipVertical,
  Fullscreen,
  Group,
  Home,
  Lock,
  Maximize,
  Minus,
  MousePointer2,
  Move,
  PanelTop,
  Palette,
  Redo2,
  Ruler,
  Save,
  SendToBack,
  Trash2,
  Ungroup,
  Undo2,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import type { HmiElement, HmiScreen, StudioTag, StyleClipboard, TagBindingTarget, TagDropSuggestion } from '../../../shared/types';
import { animationPresets, applyAnimationPreset, applyBulkPropertyPatch, nudgeElement } from '../../../shared/authoring';
import { isCaptionVisibleByDefault } from '../../../shared/hmiDisplay';
import {
  alignRects,
  boundsOfRects,
  clampRectToBounds,
  distributeRects,
  moveRect,
  type AlignMode,
  type DistributeMode,
  type EditorRect,
  type ObjectPlacementTemplate
} from '../../../shared/editorGeometry';
import { useStudioStore } from '../../store';
import { HmiCanvas } from '../../widgets/HmiCanvas';
import { STUDIO_COMMAND_EVENT, type StudioCommandDetail, type StudioCommandId } from '../../studioCommandBus';

const ADD_OBJECT_EVENT = 'oryx:add-object';
const ADD_TAG_EVENT = 'oryx:add-tag';
const OPEN_CONTEXT_EVENT = 'oryx:open-context-menu';
const COPY_OFFSET = 24;
const selectionCommandIds = new Set<StudioCommandId>([
  'edit.cut',
  'edit.copy',
  'edit.duplicate',
  'edit.copyStyle',
  'edit.pasteStyle',
  'object.delete',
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
  'distribute.vertical'
]);
const multiSelectionCommandIds = new Set<StudioCommandId>(['object.group']);
const distributionCommandIds = new Set<StudioCommandId>(['distribute.horizontal', 'distribute.vertical']);

interface SelectionOptions {
  toggle?: boolean;
  additive?: boolean;
}

interface SelectionMoveStart {
  anchorId: string;
  anchor: { x: number; y: number };
  elements: Array<EditorRect & { id: string }>;
}

interface ContextMenuState {
  x: number;
  y: number;
  canvasPoint: { x: number; y: number };
}

interface TagSuggestionState {
  x: number;
  y: number;
  point: { x: number; y: number };
  tagName: string;
  suggestions: TagDropSuggestion[];
}

interface BindingChoiceState {
  x: number;
  y: number;
  elementId: string;
  tagName: string;
}

export function ScreenEditor({ screenId }: { screenId: string }) {
  const project = useStudioStore((state) => state.project);
  const selectedElementId = useStudioStore((state) => state.selectedElementId);
  const setSelectedElement = useStudioStore((state) => state.setSelectedElement);
  const openTab = useStudioStore((state) => state.openTab);
  const saveScreen = useStudioStore((state) => state.saveScreen);
  const updateLocalScreen = useStudioStore((state) => state.updateLocalScreen);
  const createSymbolFromSelection = useStudioStore((state) => state.createSymbolFromSelection);
  const suggestObjects = useStudioStore((state) => state.suggestObjects);
  const pushFeedback = useStudioStore((state) => state.pushFeedback);
  const [clipboard, setClipboard] = React.useState<HmiElement[]>([]);
  const [styleClipboard, setStyleClipboard] = React.useState<StyleClipboard>();
  const [selectedIds, setSelectedIds] = React.useState<string[]>(selectedElementId ? [selectedElementId] : []);
  const [zoom, setZoom] = React.useState(100);
  const [snapGrid, setSnapGrid] = React.useState(16);
  const [showMasterOverlay, setShowMasterOverlay] = React.useState(false);
  const [showAuthoringBadges, setShowAuthoringBadges] = React.useState(false);
  const [contextMenu, setContextMenu] = React.useState<ContextMenuState>();
  const [tagSuggestion, setTagSuggestion] = React.useState<TagSuggestionState>();
  const [bindingChoice, setBindingChoice] = React.useState<BindingChoiceState>();
  const [bulkPrefix, setBulkPrefix] = React.useState('');
  const [bulkPreset, setBulkPreset] = React.useState('pump-run');
  const [commandNotice, setCommandNotice] = React.useState<{ seq: number; message: string }>({ seq: 0, message: '준비' });
  const undoStack = React.useRef<HmiScreen[]>([]);
  const redoStack = React.useRef<HmiScreen[]>([]);
  const canvasEditStart = React.useRef<HmiScreen | undefined>(undefined);
  const selectionMoveStart = React.useRef<SelectionMoveStart | undefined>(undefined);
  const canvasColumnRef = React.useRef<HTMLDivElement>(null);
  const canvasWrapRef = React.useRef<HTMLDivElement>(null);

  const screen = project?.screens.find((item) => item.id === screenId);
  const selectedIdSet = React.useMemo(() => new Set(selectedIds), [selectedIds]);
  const selected = screen?.elements.find((element) => element.id === selectedElementId);
  const selectedElements = React.useMemo(
    () => screen?.elements.filter((element) => selectedIdSet.has(element.id)) ?? [],
    [screen, selectedIdSet]
  );
  const openScreens = project?.screens.slice(0, 4) ?? [];

  const commit = React.useCallback((next: HmiScreen) => {
    if (!screen) return;
    undoStack.current.push(screen);
    redoStack.current = [];
    updateLocalScreen({ ...next, updatedAt: Date.now() });
  }, [screen, updateLocalScreen]);

  const beginCanvasEdit = React.useCallback(() => {
    if (screen && !canvasEditStart.current) canvasEditStart.current = screen;
  }, [screen]);

  const applyCanvasChange = React.useCallback((next: HmiScreen, options?: { transient?: boolean }) => {
    if (!screen) return;
    if (options?.transient) {
      updateLocalScreen({ ...next, updatedAt: Date.now() });
      return;
    }
    undoStack.current.push(canvasEditStart.current ?? screen);
    redoStack.current = [];
    canvasEditStart.current = undefined;
    updateLocalScreen({ ...next, updatedAt: Date.now() });
  }, [screen, updateLocalScreen]);

  React.useEffect(() => {
    setSelectedIds([]);
    setSelectedElement(undefined);
    canvasEditStart.current = undefined;
    selectionMoveStart.current = undefined;
    setContextMenu(undefined);
    setTagSuggestion(undefined);
    setBindingChoice(undefined);
  }, [screenId, setSelectedElement]);

  React.useEffect(() => {
    if (!screen) return;
    setSelectedIds((current) => {
      const valid = current.filter((id) => screen.elements.some((element) => element.id === id));
      if (valid.length !== current.length) {
        setSelectedElement(valid.at(-1));
        return valid;
      }
      return current;
    });
  }, [screen, setSelectedElement]);

  const expandGroupSelection = React.useCallback((id: string) => {
    if (!screen) return [id];
    const element = screen.elements.find((item) => item.id === id);
    if (!element?.groupId) return [id];
    return screen.elements.filter((item) => item.groupId === element.groupId).map((item) => item.id);
  }, [screen]);

  const selectElement = React.useCallback((id?: string, options?: SelectionOptions) => {
    if (!id || !screen) {
      setSelectedIds([]);
      setSelectedElement(undefined);
      return;
    }

    const idsForNormalSelect = options?.toggle || options?.additive ? [id] : expandGroupSelection(id);
    setSelectedIds((current) => {
      let next: string[];
      if (options?.toggle) {
        next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      } else if (options?.additive) {
        next = [...new Set([...current, ...idsForNormalSelect])];
      } else {
        next = idsForNormalSelect;
      }

      const primary = options?.toggle && current.includes(id) ? next.at(-1) : id;
      setSelectedElement(primary);
      return next;
    });
  }, [expandGroupSelection, screen, setSelectedElement]);

  const selectMany = React.useCallback((ids: string[]) => {
    if (!screen) return;
    const expanded = ids.flatMap((id) => expandGroupSelection(id));
    const unique = [...new Set(expanded)].filter((id) => screen.elements.some((element) => element.id === id));
    setSelectedIds(unique);
    setSelectedElement(unique[0]);
  }, [expandGroupSelection, screen, setSelectedElement]);

  const addElement = React.useCallback((template: ObjectPlacementTemplate, point?: { x: number; y: number }) => {
    if (!project || !screen) return;
    const tag = project.tags[0]?.name;
    const baseX = point?.x ?? 160 + (screen.elements.length % 8) * 24;
    const baseY = point?.y ?? 160 + (screen.elements.length % 8) * 24;
    const rect = moveRect(
      { x: baseX, y: baseY, width: template.width, height: template.height },
      { x: baseX, y: baseY },
      { bounds: { width: screen.width, height: screen.height }, snapGrid }
    );
    const unboundKinds = ['text', 'shape', 'image', 'pipe'];
    const writeKinds = ['button', 'switch'];
    const imageResource = template.kind === 'image'
      ? project.studioResources.find((resource) => resource.type === 'image' || resource.type === 'svg')
      : undefined;
    const element: HmiElement = {
      id: `${template.kind}-${Date.now()}`,
      kind: template.kind,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      label: imageResource?.name ?? template.label,
      showCaption: isCaptionVisibleByDefault(template.kind),
      resourceId: imageResource?.id,
      resourcePath: imageResource?.path,
      tagName: unboundKinds.includes(template.kind) ? undefined : tag,
      bindings: writeKinds.includes(template.kind) ? { writeTag: tag } : { valueTag: tag },
      rules: []
    };
    commit({ ...screen, elements: [...screen.elements, element] });
    setSelectedIds([element.id]);
    setSelectedElement(element.id);
  }, [commit, project, screen, setSelectedElement, snapGrid]);

  const dropTag = React.useCallback(async (tagName: string, point: { x: number; y: number }, options?: { autoPlace?: boolean }) => {
    if (!project || !screen) return;
    const tag = project.tags.find((item) => item.name === tagName) ?? fallbackPlacementTag(tagName);
    const target = [...screen.elements].reverse().find(
      (element) =>
        !element.hidden &&
        !element.locked &&
        point.x >= element.x &&
        point.x <= element.x + element.width &&
        point.y >= element.y &&
        point.y <= element.y + element.height
    );

    if (target) {
      setBindingChoice({ ...popoverPosition(point), elementId: target.id, tagName: tag.name });
      setSelectedIds([target.id]);
      setSelectedElement(target.id);
      return;
    }

    const suggestions = await suggestObjects([tag.name]);
    if (suggestions.length > 0) {
      if (options?.autoPlace) {
        const element = createSuggestedElement(suggestions[0], point);
        commit({ ...screen, elements: [...screen.elements, element] });
        setSelectedIds([element.id]);
        setSelectedElement(element.id);
        return;
      }
      setTagSuggestion({ ...popoverPosition(point), point, tagName: tag.name, suggestions });
      return;
    }

    const template = tagTemplate(tag);
    const rect = moveRect(
      { x: point.x - template.width / 2, y: point.y - template.height / 2, width: template.width, height: template.height },
      { x: point.x - template.width / 2, y: point.y - template.height / 2 },
      { bounds: { width: screen.width, height: screen.height }, snapGrid }
    );
    const element: HmiElement = {
      id: `${template.kind}-${Date.now()}`,
      kind: template.kind,
      ...rect,
      label: tag.name,
      showCaption: isCaptionVisibleByDefault(template.kind),
      ...bindTagToElement({ kind: template.kind }, tag.name)
    };
    commit({ ...screen, elements: [...screen.elements, element] });
    setSelectedIds([element.id]);
    setSelectedElement(element.id);
  }, [commit, project, screen, setSelectedElement, snapGrid, suggestObjects]);

  React.useEffect(() => {
    function addFromLibrary(event: Event) {
      const detail = (event as CustomEvent<ObjectPlacementTemplate>).detail;
      if (detail) addElement(detail);
    }
    window.addEventListener(ADD_OBJECT_EVENT, addFromLibrary);
    return () => window.removeEventListener(ADD_OBJECT_EVENT, addFromLibrary);
  }, [addElement]);

  React.useEffect(() => {
    function addFromTagBrowser(event: Event) {
      const detail = (event as CustomEvent<{ tagName?: string; point?: { x: number; y: number } }>).detail;
      if (detail?.tagName) void dropTag(detail.tagName, detail.point ?? { x: 320, y: 220 }, { autoPlace: true });
    }
    window.addEventListener(ADD_TAG_EVENT, addFromTagBrowser);
    return () => window.removeEventListener(ADD_TAG_EVENT, addFromTagBrowser);
  }, [dropTag]);

  React.useEffect(() => {
    function openFromAutomation(event: Event) {
      const detail = (event as CustomEvent<{ x?: number; y?: number; canvasPoint?: { x: number; y: number } }>).detail;
      const rect = canvasWrapRef.current?.getBoundingClientRect();
      const fallbackPoint = detail?.canvasPoint ?? { x: 320, y: 220 };
      setContextMenu({
        x: detail?.x ?? Math.round((rect?.left ?? 0) + fallbackPoint.x * (zoom / 100)),
        y: detail?.y ?? Math.round((rect?.top ?? 0) + fallbackPoint.y * (zoom / 100)),
        canvasPoint: fallbackPoint
      });
    }
    window.addEventListener(OPEN_CONTEXT_EVENT, openFromAutomation);
    return () => window.removeEventListener(OPEN_CONTEXT_EVENT, openFromAutomation);
  }, [zoom]);

  React.useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (!screen) return;
      const target = event.target as HTMLElement;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
      if (event.ctrlKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void saveScreen(screen);
      }
      if (event.ctrlKey && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        undo();
      }
      if (event.ctrlKey && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
      }
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'c') {
        event.preventDefault();
        copyStyle();
      } else if (event.ctrlKey && event.key.toLowerCase() === 'c') {
        event.preventDefault();
        copySelected();
      }
      if (event.ctrlKey && event.key.toLowerCase() === 'x') {
        event.preventDefault();
        cutSelected();
      }
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'v') {
        event.preventDefault();
        pasteStyle();
      } else if (event.ctrlKey && event.key.toLowerCase() === 'v') {
        event.preventDefault();
        paste();
      }
      if (event.ctrlKey && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        duplicateSelected();
      }
      if (event.ctrlKey && event.key.toLowerCase() === 'g') {
        event.preventDefault();
        if (event.shiftKey) ungroupSelection();
        else groupSelection();
      }
      if (event.key === 'Delete') {
        event.preventDefault();
        deleteSelected();
      }
      if (event.ctrlKey && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        selectMany(screen.elements.filter((element) => !element.hidden).map((element) => element.id));
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        setSelectedIds([]);
        setSelectedElement(undefined);
        setContextMenu(undefined);
        setTagSuggestion(undefined);
        setBindingChoice(undefined);
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) && selectedIds.length > 0) {
        event.preventDefault();
        const step = event.shiftKey ? 16 : 1;
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
        nudgeSelection(dx, dy, event.ctrlKey);
      }
      if (event.ctrlKey && (event.key === '+' || event.key === '=')) {
        event.preventDefault();
        setZoom((value) => Math.min(200, value + 10));
      }
      if (event.ctrlKey && event.key === '-') {
        event.preventDefault();
        setZoom((value) => Math.max(10, value - 10));
      }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });

  React.useEffect(() => {
    function commandListener(event: Event) {
      if (!screen) return;
      const id = (event as CustomEvent<StudioCommandDetail>).detail?.id;
      if (id) executeEditorCommand(id);
    }
    window.addEventListener(STUDIO_COMMAND_EVENT, commandListener);
    return () => window.removeEventListener(STUDIO_COMMAND_EVENT, commandListener);
  });

  if (!project || !screen) return null;
  const activeScreen = screen;
  const unlockedSelection = selectedElements.filter((element) => !element.locked);
  const selectedSummary = selectedElements.length > 1 ? `${selectedElements.length}개 선택` : selected?.label;

  function undo() {
    const previous = undoStack.current.pop();
    if (!previous) return;
    redoStack.current.push(activeScreen);
    updateLocalScreen(previous);
  }

  function redo() {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(activeScreen);
    updateLocalScreen(next);
  }

  function copySelected() {
    if (selectedElements.length === 0) return;
    setClipboard(selectedElements.map((element) => ({ ...element })));
    pushFeedback({ severity: 'success', source: '화면 편집기', message: `${selectedElements.length}개 오브젝트를 복사했습니다.`, commandId: 'edit.copy' });
  }

  function copyStyle() {
    const source = selectedElements[0];
    if (!source) return;
    setStyleClipboard({
      color: source.color,
      rotation: source.rotation,
      flipX: source.flipX,
      flipY: source.flipY,
      width: source.width,
      height: source.height,
      bindings: source.bindings ? structuredClone(source.bindings) : undefined,
      rules: source.rules ? structuredClone(source.rules) : undefined
    });
    pushFeedback({ severity: 'success', source: '화면 편집기', message: '선택 오브젝트 스타일을 복사했습니다.', commandId: 'edit.copyStyle' });
  }

  function pasteStyle() {
    if (!styleClipboard || selectedElements.length === 0) return;
    const ids = new Set(unlockedSelection.map((element) => element.id));
    if (ids.size === 0) {
      pushFeedback({ severity: 'warning', source: '화면 편집기', message: '잠긴 오브젝트에는 스타일을 적용할 수 없습니다.', commandId: 'edit.pasteStyle' });
      return;
    }
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((element) =>
        ids.has(element.id)
          ? {
              ...element,
              color: styleClipboard.color ?? element.color,
              rotation: styleClipboard.rotation ?? element.rotation,
              flipX: styleClipboard.flipX ?? element.flipX,
              flipY: styleClipboard.flipY ?? element.flipY,
              width: styleClipboard.width ?? element.width,
              height: styleClipboard.height ?? element.height,
              bindings: styleClipboard.bindings ? structuredClone(styleClipboard.bindings) : element.bindings,
              rules: styleClipboard.rules ? structuredClone(styleClipboard.rules) : element.rules
            }
          : element
      )
    });
    pushFeedback({ severity: 'success', source: '화면 편집기', message: `${ids.size}개 오브젝트에 스타일을 적용했습니다.`, commandId: 'edit.pasteStyle' });
  }

  function paste(point?: { x: number; y: number }) {
    if (clipboard.length === 0) return;
    const now = Date.now();
    const groupMap = new Map<string, string>();
    const clipboardBounds = boundsOfRects(clipboard);
    const pasted = clipboard.map((element, index) => {
      if (element.groupId && !groupMap.has(element.groupId)) groupMap.set(element.groupId, `group-${now}-${groupMap.size}`);
      const baseX = point ? point.x + (element.x - clipboardBounds.x) : element.x + COPY_OFFSET;
      const baseY = point ? point.y + (element.y - clipboardBounds.y) : element.y + COPY_OFFSET;
      const rect = moveRect(
        { x: baseX, y: baseY, width: element.width, height: element.height },
        { x: baseX, y: baseY },
        { bounds: { width: activeScreen.width, height: activeScreen.height }, snapGrid }
      );
      return {
        ...element,
        ...rect,
        id: `${element.kind}-${now}-${index}`,
        label: `${element.label} Copy`,
        groupId: element.groupId ? groupMap.get(element.groupId) : undefined
      };
    });
    commit({ ...activeScreen, elements: [...activeScreen.elements, ...pasted] });
    selectMany(pasted.map((element) => element.id));
  }

  function cutSelected() {
    if (selectedElements.length === 0) return;
    setClipboard(selectedElements.map((element) => ({ ...element })));
    deleteSelected();
  }

  function duplicateSelected() {
    if (selectedElements.length === 0) return;
    const now = Date.now();
    const groupMap = new Map<string, string>();
    const duplicated = selectedElements.map((element, index) => {
      if (element.groupId && !groupMap.has(element.groupId)) groupMap.set(element.groupId, `group-${now}-${groupMap.size}`);
      const rect = moveRect(
        { x: element.x + COPY_OFFSET, y: element.y + COPY_OFFSET, width: element.width, height: element.height },
        { x: element.x + COPY_OFFSET, y: element.y + COPY_OFFSET },
        { bounds: { width: activeScreen.width, height: activeScreen.height }, snapGrid }
      );
      return {
        ...element,
        ...rect,
        id: `${element.kind}-${now}-${index}`,
        label: `${element.label} Copy`,
        groupId: element.groupId ? groupMap.get(element.groupId) : undefined
      };
    });
    commit({ ...activeScreen, elements: [...activeScreen.elements, ...duplicated] });
    selectMany(duplicated.map((element) => element.id));
  }

  function deleteSelected() {
    const deleteIds = new Set(unlockedSelection.map((element) => element.id));
    if (deleteIds.size === 0) return;
    commit({ ...activeScreen, elements: activeScreen.elements.filter((element) => !deleteIds.has(element.id)) });
    setSelectedIds([]);
    setSelectedElement(undefined);
  }

  function updateSelected(patch: Partial<HmiElement>, allowLocked = false) {
    if (selectedElements.length === 0) return;
    const targetIds = new Set(selectedElements.filter((element) => allowLocked || !element.locked).map((element) => element.id));
    if (targetIds.size === 0) {
      pushFeedback({ severity: 'warning', source: '화면 편집기', message: '잠긴 오브젝트는 편집할 수 없습니다.' });
      return;
    }
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((element) => (targetIds.has(element.id) ? { ...element, ...patch } : element))
    });
    pushFeedback({ severity: 'success', source: '화면 편집기', message: `${targetIds.size}개 오브젝트 속성을 변경했습니다.` });
  }

  function applyBulkPatch(patch: Parameters<typeof applyBulkPropertyPatch>[2]) {
    if (selectedElements.length < 2) return;
    commit({
      ...activeScreen,
      elements: applyBulkPropertyPatch(activeScreen.elements, selectedIds, patch)
    });
  }

  function applyBulkPreset() {
    if (selectedElements.length < 2) return;
    const targetIds = new Set(unlockedSelection.map((element) => element.id));
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((element) =>
        targetIds.has(element.id)
          ? applyAnimationPreset(element, bulkPreset, element.bindings?.stateTag ?? element.bindings?.valueTag ?? element.tagName)
          : element
      )
    });
  }

  function matchPrimarySize(axis: 'width' | 'height') {
    const primary = selectedElements.find((element) => element.id === selectedElementId) ?? selectedElements[0];
    if (!primary || selectedElements.length < 2) return;
    const ids = new Set(unlockedSelection.filter((element) => element.id !== primary.id).map((element) => element.id));
    if (ids.size === 0) return;
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((element) => (ids.has(element.id) ? { ...element, [axis]: primary[axis] } : element))
    });
  }

  function rotateSelection90() {
    if (unlockedSelection.length === 0) return;
    const ids = new Set(unlockedSelection.map((element) => element.id));
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((element) => (ids.has(element.id) ? { ...element, rotation: ((element.rotation ?? 0) + 90) % 360 } : element))
    });
  }

  function flipSelection(axis: 'horizontal' | 'vertical') {
    if (unlockedSelection.length === 0) return;
    const ids = new Set(unlockedSelection.map((element) => element.id));
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((element) => {
        if (!ids.has(element.id)) return element;
        return axis === 'horizontal'
          ? { ...element, flipX: !element.flipX }
          : { ...element, flipY: !element.flipY };
      })
    });
    pushFeedback({
      severity: 'success',
      source: '화면 편집기',
      message: axis === 'horizontal' ? '선택 오브젝트를 좌우로 뒤집었습니다.' : '선택 오브젝트를 상하로 뒤집었습니다.',
      commandId: axis === 'horizontal' ? 'object.flipHorizontal' : 'object.flipVertical'
    });
  }

  function alignSelection(mode: AlignMode) {
    const targets = unlockedSelection.map(toRect);
    if (targets.length === 0) return;
    const aligned = alignRects(targets, mode, { width: activeScreen.width, height: activeScreen.height });
    applyRectUpdates(aligned);
  }

  function distributeSelection(mode: DistributeMode) {
    const targets = unlockedSelection.map(toRect);
    if (targets.length < 3) return;
    applyRectUpdates(distributeRects(targets, mode));
  }

  function applyRectUpdates(rects: Array<EditorRect & { id: string }>) {
    const updates = new Map(rects.map((rect) => [rect.id, { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }]));
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((element) => (updates.has(element.id) ? { ...element, ...updates.get(element.id)! } : element))
    });
  }

  function reorderSelected(direction: 'front' | 'back') {
    const targetIds = new Set(unlockedSelection.map((element) => element.id));
    if (targetIds.size === 0) {
      pushFeedback({ severity: 'warning', source: '화면 편집기', message: '잠긴 오브젝트는 순서를 변경할 수 없습니다.' });
      return;
    }
    const moving = activeScreen.elements.filter((element) => targetIds.has(element.id));
    const rest = activeScreen.elements.filter((element) => !targetIds.has(element.id));
    commit({ ...activeScreen, elements: direction === 'front' ? [...rest, ...moving] : [...moving, ...rest] });
    pushFeedback({ severity: 'success', source: '화면 편집기', message: direction === 'front' ? '선택 오브젝트를 앞으로 가져왔습니다.' : '선택 오브젝트를 뒤로 보냈습니다.' });
  }

  function groupSelection() {
    if (selectedElements.length < 2) return;
    const groupId = `group-${Date.now()}`;
    const ids = new Set(selectedElements.map((element) => element.id));
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((element) => (ids.has(element.id) ? { ...element, groupId } : element))
    });
  }

  function ungroupSelection() {
    if (selectedElements.length === 0) return;
    const groupIds = new Set(selectedElements.map((element) => element.groupId).filter(Boolean));
    const ids = new Set(selectedElements.map((element) => element.id));
    if (groupIds.size === 0) return;
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((element) => (ids.has(element.id) || (element.groupId && groupIds.has(element.groupId)) ? { ...element, groupId: undefined } : element))
    });
  }

  function beginSelectionMove(anchorId: string) {
    if (!selectedIds.includes(anchorId) || selectedElements.length < 2) return;
    const anchor = activeScreen.elements.find((element) => element.id === anchorId);
    if (!anchor) return;
    const moving = selectedElements.filter((element) => !element.locked).map(toRect);
    if (moving.length < 2) return;
    selectionMoveStart.current = {
      anchorId,
      anchor: { x: anchor.x, y: anchor.y },
      elements: moving
    };
    beginCanvasEdit();
  }

  function moveSelection(anchorId: string, position: { x: number; y: number }, options?: { transient?: boolean }) {
    const start = selectionMoveStart.current;
    if (!start || start.anchorId !== anchorId) return;
    let dx = position.x - start.anchor.x;
    let dy = position.y - start.anchor.y;
    const selectionBounds = boundsOfRects(start.elements);
    const nextBounds = { ...selectionBounds, x: selectionBounds.x + dx, y: selectionBounds.y + dy };
    if (nextBounds.x < 0) dx -= nextBounds.x;
    if (nextBounds.y < 0) dy -= nextBounds.y;
    if (nextBounds.x + nextBounds.width > activeScreen.width) dx -= nextBounds.x + nextBounds.width - activeScreen.width;
    if (nextBounds.y + nextBounds.height > activeScreen.height) dy -= nextBounds.y + nextBounds.height - activeScreen.height;

    const updates = new Map(start.elements.map((element) => [element.id, { x: Math.round(element.x + dx), y: Math.round(element.y + dy) }]));
    const nextScreen = {
      ...activeScreen,
      elements: activeScreen.elements.map((element) => (updates.has(element.id) ? { ...element, ...updates.get(element.id)! } : element))
    };
    applyCanvasChange(nextScreen, options);
    if (!options?.transient) selectionMoveStart.current = undefined;
  }

  function toggleLockSelection() {
    if (selectedElements.length === 0) return;
    const nextLocked = !selectedElements.every((element) => element.locked);
    updateSelected({ locked: nextLocked }, true);
  }

  function toggleHideSelection() {
    if (selectedElements.length === 0) return;
    const nextHidden = !selectedElements.every((element) => element.hidden);
    updateSelected({ hidden: nextHidden }, true);
  }

  function nudgeSelection(dx: number, dy: number, resize: boolean) {
    const targetIds = new Set(selectedElements.filter((element) => !element.locked).map((element) => element.id));
    if (targetIds.size === 0) return;
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((element) => {
        if (!targetIds.has(element.id)) return element;
        const nudged = nudgeElement(element, dx, dy, resize);
        const rect = clampRectToBounds(nudged, { width: activeScreen.width, height: activeScreen.height });
        return { ...nudged, ...rect };
      })
    });
  }

  function popoverPosition(point: { x: number; y: number }) {
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    const scale = zoom / 100;
    return {
      x: Math.round((rect?.left ?? 0) + point.x * scale + 12),
      y: Math.round((rect?.top ?? 0) + point.y * scale + 12)
    };
  }

  function contextPoint(event: React.MouseEvent) {
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    const scale = zoom / 100;
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(activeScreen.width, (event.clientX - rect.left) / scale)),
      y: Math.max(0, Math.min(activeScreen.height, (event.clientY - rect.top) / scale))
    };
  }

  function openContextMenu(event: React.MouseEvent) {
    event.preventDefault();
    setContextMenu({ x: event.clientX, y: event.clientY, canvasPoint: contextPoint(event) });
    setTagSuggestion(undefined);
    setBindingChoice(undefined);
  }

  function applyBindingChoice(target: TagBindingTarget) {
    if (!bindingChoice) return;
    const element = activeScreen.elements.find((item) => item.id === bindingChoice.elementId);
    if (!element) return;
    const patch = bindTagToElement(element, bindingChoice.tagName, target);
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((item) => (item.id === element.id ? { ...item, ...patch } : item))
    });
    setSelectedIds([element.id]);
    setSelectedElement(element.id);
    setBindingChoice(undefined);
  }

  function createSuggestedElement(suggestion: TagDropSuggestion, point: { x: number; y: number }): HmiElement {
    const rect = moveRect(
      {
        x: point.x - suggestion.width / 2,
        y: point.y - suggestion.height / 2,
        width: suggestion.width,
        height: suggestion.height
      },
      { x: point.x - suggestion.width / 2, y: point.y - suggestion.height / 2 },
      { bounds: { width: activeScreen.width, height: activeScreen.height }, snapGrid }
    );
    const baseElement: HmiElement = {
      id: `${suggestion.kind}-${Date.now()}`,
      kind: suggestion.kind,
      ...rect,
      label: suggestion.tagNames.length === 1 ? `${suggestion.label} (${suggestion.tagNames[0]})` : suggestion.label,
      showCaption: isCaptionVisibleByDefault(suggestion.kind),
      tagName: suggestion.bindings.stateTag ?? suggestion.bindings.valueTag ?? suggestion.bindings.writeTag ?? suggestion.tagNames[0],
      bindings: suggestion.bindings,
      rules: []
    };
    const presetId = suggestion.kind === 'pump' || suggestion.kind === 'motor'
      ? 'pump-run'
      : suggestion.kind === 'tank' || suggestion.kind === 'gauge'
        ? 'tank-level'
        : suggestion.kind === 'valve'
          ? 'valve-open'
          : suggestion.kind === 'lamp'
            ? 'lamp-blink'
            : undefined;
    const element = presetId ? applyAnimationPreset(baseElement, presetId, baseElement.tagName) : baseElement;
    return element;
  }

  function placeSuggestedObject(suggestion: TagDropSuggestion) {
    if (!tagSuggestion) return;
    const element = createSuggestedElement(suggestion, tagSuggestion.point);
    commit({ ...activeScreen, elements: [...activeScreen.elements, element] });
    setSelectedIds([element.id]);
    setSelectedElement(element.id);
    setTagSuggestion(undefined);
  }

  async function saveSelectionAsSymbol() {
    if (selectedIds.length === 0) return;
    const name = window.prompt('사용자 심볼 이름', selectedElements[0]?.label ?? 'User Symbol');
    if (!name?.trim()) return;
    await createSymbolFromSelection(activeScreen.id, selectedIds, name.trim());
    setContextMenu(undefined);
    openTab({ id: 'symbolLibrary', title: '심볼 라이브러리', kind: 'symbolLibrary' });
  }

  function patchOne(id: string, patch: Partial<HmiElement>, allowLocked = true) {
    const element = activeScreen.elements.find((item) => item.id === id);
    if (!element || (element.locked && !allowLocked)) return;
    commit({
      ...activeScreen,
      elements: activeScreen.elements.map((item) => (item.id === id ? { ...item, ...patch } : item))
    });
  }

  function executeEditorCommand(id: StudioCommandId) {
    let handled = true;
    const report = (message: string) => setCommandNotice((current) => ({ seq: current.seq + 1, message }));
    if (selectionCommandIds.has(id) && selectedElements.length === 0) {
      pushFeedback({ severity: 'warning', source: '화면 편집기', message: '먼저 오브젝트를 선택해야 합니다.', commandId: id });
      report('오브젝트 선택 필요');
      return;
    }
    if (multiSelectionCommandIds.has(id) && selectedElements.length < 2) {
      pushFeedback({ severity: 'warning', source: '화면 편집기', message: '이 명령은 두 개 이상의 오브젝트 선택이 필요합니다.', commandId: id });
      report('다중 선택 필요');
      return;
    }
    if (distributionCommandIds.has(id) && selectedElements.length < 3) {
      pushFeedback({ severity: 'warning', source: '화면 편집기', message: '간격 분포에는 세 개 이상의 오브젝트 선택이 필요합니다.', commandId: id });
      report('간격 분포에는 3개 이상 필요');
      return;
    }
    switch (id) {
      case 'edit.undo':
        undo();
        break;
      case 'edit.redo':
        redo();
        break;
      case 'edit.cut':
        cutSelected();
        break;
      case 'edit.copy':
        copySelected();
        break;
      case 'edit.paste':
        paste();
        break;
      case 'edit.duplicate':
        duplicateSelected();
        break;
      case 'edit.copyStyle':
        copyStyle();
        break;
      case 'edit.pasteStyle':
        pasteStyle();
        break;
      case 'object.delete':
        deleteSelected();
        break;
      case 'object.group':
        groupSelection();
        break;
      case 'object.ungroup':
        ungroupSelection();
        break;
      case 'object.bringFront':
        reorderSelected('front');
        break;
      case 'object.sendBack':
        reorderSelected('back');
        break;
      case 'object.lock':
        updateSelected({ locked: true }, true);
        break;
      case 'object.unlock':
        updateSelected({ locked: false }, true);
        break;
      case 'object.show':
        updateSelected({ hidden: false }, true);
        break;
      case 'object.hide':
        updateSelected({ hidden: true }, true);
        break;
      case 'object.sameWidth':
        matchPrimarySize('width');
        break;
      case 'object.sameHeight':
        matchPrimarySize('height');
        break;
      case 'object.rotate90':
        rotateSelection90();
        break;
      case 'object.flipHorizontal':
        flipSelection('horizontal');
        break;
      case 'object.flipVertical':
        flipSelection('vertical');
        break;
      case 'align.left':
        alignSelection('left');
        break;
      case 'align.centerX':
        alignSelection('centerX');
        break;
      case 'align.right':
        alignSelection('right');
        break;
      case 'align.top':
        alignSelection('top');
        break;
      case 'align.centerY':
        alignSelection('centerY');
        break;
      case 'align.bottom':
        alignSelection('bottom');
        break;
      case 'distribute.horizontal':
        distributeSelection('horizontal');
        break;
      case 'distribute.vertical':
        distributeSelection('vertical');
        break;
      case 'grid.toggle':
        setSnapGrid((value) => (value > 1 ? 1 : 16));
        pushFeedback({ severity: 'info', source: '화면 편집기', message: snapGrid > 1 ? '스냅 그리드를 껐습니다.' : '스냅 그리드를 16px로 켰습니다.', commandId: id });
        report(snapGrid > 1 ? '스냅 그리드 끔' : '스냅 그리드 16px');
        break;
      case 'view.fit':
        fitToViewport();
        pushFeedback({ severity: 'info', source: '화면 편집기', message: '캔버스를 화면에 맞췄습니다.', commandId: id });
        report('화면 맞춤');
        break;
      default:
        handled = false;
        break;
    }
    if (handled && id !== 'grid.toggle' && id !== 'view.fit') {
      pushFeedback({ severity: 'info', source: '화면 편집기', message: '편집 명령을 실행했습니다.', commandId: id });
      report(editorCommandNotice(id));
    }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        pushFeedback({ severity: 'info', source: '화면 편집기', message: '전체 화면을 종료했습니다.' });
        return;
      }
      await canvasColumnRef.current?.requestFullscreen();
      pushFeedback({ severity: 'info', source: '화면 편집기', message: '캔버스를 전체 화면으로 전환했습니다.' });
    } catch (error) {
      pushFeedback({
        severity: 'warning',
        source: '화면 편집기',
        message: '전체 화면 전환을 실행하지 못했습니다.',
        detail: error instanceof Error ? error.message : String(error)
      });
    }
  }
  function fitToViewport() {
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    if (!rect) {
      setZoom(100);
      return;
    }
    const nextZoom = Math.floor(Math.min((rect.width - 28) / activeScreen.width, (rect.height - 28) / activeScreen.height) * 100);
    setZoom(Math.max(10, Math.min(200, nextZoom)));
  }

  function updateScreenBackground(backgroundColor: string) {
    commit({ ...activeScreen, backgroundColor });
    pushFeedback({ severity: 'info', source: '화면', message: '화면 배경색을 변경했습니다.' });
  }

  return (
    <section className="screen-workbench canvas-with-list">
      <div className="canvas-column" ref={canvasColumnRef}>
        <div className="screen-tabs-inline" role="tablist" aria-label="열린 화면">
          <button className="home-tab" title="시작 페이지" onClick={() => {
            const firstScreen = project?.screens[0];
            if (firstScreen) openTab({ id: `screen-${firstScreen.id}`, title: firstScreen.name, kind: 'screen', resourceId: firstScreen.id });
          }}>
            <Home size={14} />
            시작 페이지
          </button>
          {openScreens.map((item) => (
            <button key={item.id} className={item.id === screen.id ? 'active' : ''} onClick={() => openTab({ id: `screen-${item.id}`, title: item.name, kind: 'screen', resourceId: item.id })}>
              {item.name}
            </button>
          ))}
        </div>

        <div className="screen-editor-toolbar concept-toolbar">
          <ToolButton label="선택" active icon={<MousePointer2 size={15} />} />
          <ToolButton label="이동" icon={<Move size={15} />} />
          <ToolButton label="가이드" icon={<Crosshair size={15} />} />
          <button className={showAuthoringBadges ? 'active' : ''} title="오브젝트명/태그명 보조표시 - Alt를 누르면 임시 표시" onClick={() => setShowAuthoringBadges((value) => !value)}>보조표시</button>
          <span className="toolbar-separator" />
          <button title="실행 취소 Ctrl+Z" onClick={() => executeEditorCommand('edit.undo')}><Undo2 size={15} /></button>
          <button title="다시 실행 Ctrl+Y" onClick={() => executeEditorCommand('edit.redo')}><Redo2 size={15} /></button>
          <button title="복사 Ctrl+C" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('edit.copy')}><Copy size={15} /></button>
          <button title="복제 Ctrl+D" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('edit.duplicate')}><Copy size={15} /><span>복제</span></button>
          <button title="스타일 복사 Ctrl+Shift+C" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('edit.copyStyle')}>스타일</button>
          <button title="스타일 붙여넣기 Ctrl+Shift+V" disabled={selectedElements.length === 0 || !styleClipboard} onClick={() => executeEditorCommand('edit.pasteStyle')}>적용</button>
          <button title="삭제 Delete" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('object.delete')}><Trash2 size={15} /></button>
          <span className="toolbar-separator" />
          <button title="왼쪽 정렬" disabled={selectedElements.length < 2} onClick={() => executeEditorCommand('align.left')}>L</button>
          <button title="가로 가운데 정렬" disabled={selectedElements.length < 2} onClick={() => executeEditorCommand('align.centerX')}><AlignCenterHorizontal size={15} /></button>
          <button title="오른쪽 정렬" disabled={selectedElements.length < 2} onClick={() => executeEditorCommand('align.right')}>R</button>
          <button title="위쪽 정렬" disabled={selectedElements.length < 2} onClick={() => executeEditorCommand('align.top')}>T</button>
          <button title="세로 가운데 정렬" disabled={selectedElements.length < 2} onClick={() => executeEditorCommand('align.centerY')}><AlignCenterVertical size={15} /></button>
          <button title="아래쪽 정렬" disabled={selectedElements.length < 2} onClick={() => executeEditorCommand('align.bottom')}>B</button>
          <button title="가로 간격 균등" disabled={selectedElements.length < 3} onClick={() => executeEditorCommand('distribute.horizontal')}>간격X</button>
          <button title="세로 간격 균등" disabled={selectedElements.length < 3} onClick={() => executeEditorCommand('distribute.vertical')}>간격Y</button>
          <button title="앞으로 가져오기" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('object.bringFront')}><BringToFront size={15} /></button>
          <button title="뒤로 보내기" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('object.sendBack')}><SendToBack size={15} /></button>
          <button title="그룹 Ctrl+G" disabled={selectedElements.length < 2} onClick={() => executeEditorCommand('object.group')}><Group size={15} /><span>그룹</span></button>
          <button title="그룹 해제 Ctrl+Shift+G" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('object.ungroup')}><Ungroup size={15} /></button>
          <button title="같은 폭" disabled={selectedElements.length < 2} onClick={() => executeEditorCommand('object.sameWidth')}>폭=</button>
          <button title="같은 높이" disabled={selectedElements.length < 2} onClick={() => executeEditorCommand('object.sameHeight')}>높이=</button>
          <button title="90도 회전" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('object.rotate90')}>90°</button>
          <button title="좌우 뒤집기" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('object.flipHorizontal')}><FlipHorizontal size={15} /></button>
          <button title="상하 뒤집기" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('object.flipVertical')}><FlipVertical size={15} /></button>
          <button title="잠금/해제" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('object.lock')}><Lock size={15} /></button>
          <button title="보이기/숨기기" disabled={selectedElements.length === 0} onClick={() => executeEditorCommand('object.hide')}>보기</button>
          <span className="toolbar-separator" />
          <button title={snapGrid > 1 ? '스냅 그리드 끄기' : '스냅 그리드 켜기'} onClick={() => executeEditorCommand('grid.toggle')}><Ruler size={15} /></button>
          <label className="screen-background-control" title="화면 배경색">
            <Palette size={15} />
            <input
              type="color"
              value={screen.backgroundColor ?? '#071119'}
              onChange={(event) => updateScreenBackground(event.target.value)}
            />
          </label>
          <button className={showMasterOverlay ? 'active' : ''} title="마스터 표시" onClick={() => setShowMasterOverlay((value) => !value)}><PanelTop size={15} /></button>
          <button className="save-screen" title="화면 저장 Ctrl+S" onClick={() => void saveScreen(screen)}><Save size={15} /><span>저장</span></button>
          <div className="canvas-toolbar-spacer" />
          <button title="축소" disabled={zoom <= 10} onClick={() => setZoom((value) => Math.max(10, value - 10))}><ZoomOut size={15} /></button>
          <span className="zoom-readout">{zoom}%</span>
          <button title="확대" disabled={zoom >= 200} onClick={() => setZoom((value) => Math.min(200, value + 10))}><ZoomIn size={15} /></button>
          <button title="화면 맞춤" onClick={() => executeEditorCommand('view.fit')}><Maximize size={15} /></button>
        </div>

        <div className="canvas-breadcrumb concept-breadcrumb">
          <span className="breadcrumb-home"><Home size={14} />Oryx Studio</span>
          <span>화면</span>
          <strong>{screen.name}</strong>
          <em>{screen.width} x {screen.height}</em>
          <em>{screen.elements.length}개 오브젝트</em>
          {selectedSummary && <span className="selected-chip">{selectedSummary}</span>}
          <span className="editor-command-notice" aria-live="polite">명령 {commandNotice.seq}: {commandNotice.message}</span>
        </div>

        {selectedElements.length > 1 && (
          <div className="bulk-edit-bar">
            <strong>다중 선택</strong>
            <label>색상<input type="color" defaultValue="#2f8a56" onChange={(event) => applyBulkPatch({ color: event.target.value })} /></label>
            <label>태그 Prefix<input value={bulkPrefix} onChange={(event) => setBulkPrefix(event.target.value)} placeholder="PUMP101" /></label>
            <button disabled={!bulkPrefix.trim()} onClick={() => applyBulkPatch({ tagPrefix: bulkPrefix.trim() })}>Prefix 적용</button>
            <label>Preset
              <select value={bulkPreset} onChange={(event) => setBulkPreset(event.target.value)}>
                {animationPresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
              </select>
            </label>
            <button onClick={applyBulkPreset}>Preset 일괄 적용</button>
            <button onClick={() => updateSelected({ locked: true }, true)}>잠금</button>
            <button onClick={() => updateSelected({ hidden: true }, true)}>숨김</button>
          </div>
        )}

        <div className="screen-canvas-wrap" ref={canvasWrapRef} onContextMenu={openContextMenu}>
          <div className="canvas-ruler horizontal" />
          <div className="canvas-ruler vertical" />
          {showMasterOverlay && <div className="master-screen-overlay">마스터 화면 오버레이</div>}
          <HmiCanvas
            mode="editor"
            screen={screen}
            tags={project.tags}
            resources={project.studioResources}
            selectedId={selectedElementId}
            selectedIds={selectedIds}
            onSelect={selectElement}
            onSelectMany={selectMany}
            onEditStart={beginCanvasEdit}
            onChange={applyCanvasChange}
            onMoveSelectionStart={beginSelectionMove}
            onMoveSelection={moveSelection}
            onDropObject={addElement}
            onDropTag={dropTag}
            zoom={zoom / 100}
            snapGrid={snapGrid}
            showAuthoringBadges={showAuthoringBadges}
          />
        </div>

        {contextMenu && (
          <ContextMenu
            state={contextMenu}
            hasSelection={selectedElements.length > 0}
            hasClipboard={clipboard.length > 0}
            hasStyleClipboard={Boolean(styleClipboard)}
            multiSelection={selectedElements.length > 1}
            onClose={() => setContextMenu(undefined)}
            onCopy={copySelected}
            onPaste={() => paste(contextMenu.canvasPoint)}
            onCopyStyle={copyStyle}
            onPasteStyle={pasteStyle}
            onDuplicate={duplicateSelected}
            onDelete={deleteSelected}
            onGroup={groupSelection}
            onUngroup={ungroupSelection}
            onFront={() => reorderSelected('front')}
            onBack={() => reorderSelected('back')}
            onFlipHorizontal={() => flipSelection('horizontal')}
            onFlipVertical={() => flipSelection('vertical')}
            onLock={toggleLockSelection}
            onHide={toggleHideSelection}
            onBind={() => {
              setContextMenu(undefined);
              openTab({ id: 'tagBrowser', title: '태그 브라우저', kind: 'tagBrowser' });
            }}
            onSaveSymbol={() => void saveSelectionAsSymbol()}
          />
        )}

        {tagSuggestion && (
          <TagSuggestionPopover
            state={tagSuggestion}
            onPick={placeSuggestedObject}
            onFallback={() => {
              const tag = project.tags.find((item) => item.name === tagSuggestion.tagName) ?? fallbackPlacementTag(tagSuggestion.tagName);
              const template = tagTemplate(tag);
              placeSuggestedObject({
                id: 'suggest-fallback',
                label: tag.name,
                kind: template.kind,
                width: template.width,
                height: template.height,
                confidence: 0.5,
                tagNames: [tag.name],
                bindings: bindTagToElement({ kind: template.kind }, tag.name).bindings ?? { valueTag: tag.name },
                reason: '기본 표시 오브젝트로 배치합니다.'
              });
            }}
            onClose={() => setTagSuggestion(undefined)}
          />
        )}

        {bindingChoice && (
          <BindingChoicePopover
            state={bindingChoice}
            onPick={applyBindingChoice}
            onClose={() => setBindingChoice(undefined)}
          />
        )}

        <div className="canvas-zoom-strip">
          <button title="축소" disabled={zoom <= 10} onClick={() => setZoom((value) => Math.max(10, value - 10))}><Minus size={14} /></button>
          <span>{zoom}%</span>
          <input aria-label="화면 확대/축소" type="range" min="10" max="200" step="5" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
          <button title="확대" disabled={zoom >= 200} onClick={() => setZoom((value) => Math.min(200, value + 10))}><ZoomIn size={14} /></button>
          <button title="전체 화면" onClick={() => void toggleFullscreen()}><Fullscreen size={14} /></button>
        </div>
      </div>

      <ObjectListPanel
        elements={screen.elements}
        selectedIds={selectedIds}
        onSelect={selectElement}
        onToggleLock={(element) => patchOne(element.id, { locked: !element.locked }, true)}
        onToggleHidden={(element) => patchOne(element.id, { hidden: !element.hidden }, true)}
      />
    </section>
  );
}

function toRect(element: HmiElement): EditorRect & { id: string } {
  return { id: element.id, x: element.x, y: element.y, width: element.width, height: element.height };
}

function tagTemplate(tag: StudioTag): Pick<ObjectPlacementTemplate, 'kind' | 'width' | 'height'> {
  if (tag.type === 'boolean') return { kind: 'lamp', width: 150, height: 58 };
  if (tag.type === 'string') return { kind: 'string', width: 220, height: 56 };
  if (tag.dataFormat === 'real32') return { kind: 'number', width: 210, height: 82 };
  return { kind: 'number', width: 190, height: 76 };
}

function fallbackPlacementTag(tagName: string): StudioTag {
  return {
    id: `fallback-${tagName}`,
    name: tagName,
    type: 'number',
    dataFormat: 'uint16',
    wordOrder: 'low-high',
    connectionId: '',
    address: '',
    scanCycleMs: 500,
    readable: true,
    writable: false,
    initialValue: 0,
    value: 0,
    quality: 'stale',
    diagnostic: 'Tag was placed before the local tag browser refreshed.',
    unit: '',
    min: 0,
    max: 100,
    simulator: 'manual',
    updatedAt: Date.now()
  };
}

function bindTagToElement(element: Pick<HmiElement, 'kind' | 'bindings'>, tagName: string, target?: TagBindingTarget): Partial<HmiElement> {
  if (target) {
    const next = {
      value: { valueTag: tagName },
      write: { writeTag: tagName },
      state: { stateTag: tagName },
      color: { colorTag: tagName },
      image: { imageTag: tagName }
    }[target];
    return { tagName, bindings: { ...element.bindings, ...next } };
  }
  const writeKinds: HmiElement['kind'][] = ['button', 'switch', 'input'];
  const stateKinds: HmiElement['kind'][] = ['lamp', 'pump', 'valve', 'motor', 'switch'];
  if (writeKinds.includes(element.kind)) {
    return {
      tagName,
      bindings: {
        ...element.bindings,
        writeTag: tagName,
        stateTag: stateKinds.includes(element.kind) ? tagName : element.bindings?.stateTag
      }
    };
  }
  if (stateKinds.includes(element.kind)) {
    return { tagName, bindings: { ...element.bindings, stateTag: tagName, valueTag: tagName } };
  }
  return { tagName, bindings: { ...element.bindings, valueTag: tagName } };
}

function ToolButton({ label, icon, active }: { label: string; icon: React.ReactNode; active?: boolean }) {
  return (
    <button className={active ? 'active' : ''} title={active ? label : `${label} - 준비 중`} onClick={() => undefined} disabled={!active}>
      {icon}
    </button>
  );
}

function ContextMenu({
  state,
  hasSelection,
  hasClipboard,
  hasStyleClipboard,
  multiSelection,
  onClose,
  onCopy,
  onPaste,
  onCopyStyle,
  onPasteStyle,
  onDuplicate,
  onDelete,
  onGroup,
  onUngroup,
  onFront,
  onBack,
  onFlipHorizontal,
  onFlipVertical,
  onLock,
  onHide,
  onBind,
  onSaveSymbol
}: {
  state: ContextMenuState;
  hasSelection: boolean;
  hasClipboard: boolean;
  hasStyleClipboard: boolean;
  multiSelection: boolean;
  onClose: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onFront: () => void;
  onBack: () => void;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onLock: () => void;
  onHide: () => void;
  onBind: () => void;
  onSaveSymbol: () => void;
}) {
  React.useEffect(() => {
    const close = () => onClose();
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [onClose]);

  const run = (action: () => void) => (event: React.MouseEvent) => {
    event.stopPropagation();
    action();
    onClose();
  };

  return (
    <div className="editor-context-menu" style={{ left: state.x, top: state.y }} onClick={(event) => event.stopPropagation()}>
      <button disabled={!hasSelection} onClick={run(onCopy)}>복사</button>
      <button disabled={!hasClipboard} onClick={run(onPaste)}>붙여넣기</button>
      <button disabled={!hasSelection} onClick={run(onCopyStyle)}>스타일 복사</button>
      <button disabled={!hasSelection || !hasStyleClipboard} onClick={run(onPasteStyle)}>스타일 붙여넣기</button>
      <button disabled={!hasSelection} onClick={run(onDuplicate)}>복제</button>
      <button disabled={!hasSelection} onClick={run(onDelete)}>삭제</button>
      <span />
      <button disabled={!multiSelection} onClick={run(onGroup)}>그룹</button>
      <button disabled={!hasSelection} onClick={run(onUngroup)}>그룹 해제</button>
      <button disabled={!hasSelection} onClick={run(onFront)}>앞으로</button>
      <button disabled={!hasSelection} onClick={run(onBack)}>뒤로</button>
      <button disabled={!hasSelection} onClick={run(onFlipHorizontal)}>좌우 뒤집기</button>
      <button disabled={!hasSelection} onClick={run(onFlipVertical)}>상하 뒤집기</button>
      <span />
      <button disabled={!hasSelection} onClick={run(onLock)}>잠금/해제</button>
      <button disabled={!hasSelection} onClick={run(onHide)}>숨김/보기</button>
      <button disabled={!hasSelection} onClick={run(onBind)}>태그 바인딩</button>
      <button disabled={!hasSelection} onClick={run(onSaveSymbol)}>심볼로 저장</button>
    </div>
  );
}

function TagSuggestionPopover({
  state,
  onPick,
  onFallback,
  onClose
}: {
  state: TagSuggestionState;
  onPick: (suggestion: TagDropSuggestion) => void;
  onFallback: () => void;
  onClose: () => void;
}) {
  return (
    <div className="tag-suggestion-popover" style={{ left: state.x, top: state.y }}>
      <header>
        <strong>자동 작화 후보</strong>
        <button onClick={onClose}>닫기</button>
      </header>
      {state.suggestions.slice(0, 5).map((suggestion) => (
        <button key={suggestion.id} onClick={() => onPick(suggestion)}>
          <strong>{suggestion.label}</strong>
          <span>{suggestion.kind} / {Math.round(suggestion.confidence * 100)}%</span>
          <em>{suggestion.reason}</em>
        </button>
      ))}
      <button className="secondary-choice" onClick={onFallback}>기본 표시로 배치</button>
    </div>
  );
}

function BindingChoicePopover({
  state,
  onPick,
  onClose
}: {
  state: BindingChoiceState;
  onPick: (target: TagBindingTarget) => void;
  onClose: () => void;
}) {
  const choices: Array<{ target: TagBindingTarget; label: string; description: string }> = [
    { target: 'value', label: '표시값', description: '숫자, 게이지, 탱크 수위처럼 값을 표시합니다.' },
    { target: 'write', label: '쓰기값', description: '버튼, 스위치, 입력 필드에서 태그에 씁니다.' },
    { target: 'state', label: 'ON/OFF 상태', description: '펌프, 밸브, 램프의 운전/열림 상태입니다.' },
    { target: 'color', label: '색상', description: '태그 값으로 색상이나 알람 표현을 제어합니다.' },
    { target: 'image', label: '이미지', description: '이미지 변경 또는 프레임 전환 바인딩입니다.' }
  ];
  return (
    <div className="binding-choice-popover" style={{ left: state.x, top: state.y }}>
      <header>
        <strong>태그 바인딩</strong>
        <button onClick={onClose}>닫기</button>
      </header>
      <p>태그: {state.tagName}</p>
      {choices.map((choice) => (
        <button key={choice.target} onClick={() => onPick(choice.target)}>
          <strong>{choice.label}</strong>
          <span>{choice.description}</span>
        </button>
      ))}
    </div>
  );
}

function ObjectListPanel({
  elements,
  selectedIds,
  onSelect,
  onToggleLock,
  onToggleHidden
}: {
  elements: HmiElement[];
  selectedIds: string[];
  onSelect: (id?: string, options?: SelectionOptions) => void;
  onToggleLock: (element: HmiElement) => void;
  onToggleHidden: (element: HmiElement) => void;
}) {
  const selectedSet = new Set(selectedIds);
  const layered = elements.map((element, index) => ({ element, layer: index + 1 })).reverse();
  return (
    <aside className="object-list-panel" aria-label="오브젝트 목록">
      <div className="object-list-head">
        <strong>오브젝트 목록</strong>
        <span>{elements.length}</span>
      </div>
      <div className="object-list-help">Ctrl/Shift 클릭으로 다중 선택</div>
      <div className="object-list-scroll">
        {layered.map(({ element, layer }) => (
          <div key={element.id} className={selectedSet.has(element.id) ? 'object-list-row selected' : 'object-list-row'}>
            <button
              className="object-list-main"
              title={element.label}
              onClick={(event) => onSelect(element.id, { toggle: event.ctrlKey || event.shiftKey, additive: event.shiftKey })}
            >
              <span className="object-layer-index">{layer}</span>
              <strong>{element.label}</strong>
              <em>{element.kind}{element.groupId ? ' / 그룹' : ''}</em>
            </button>
            <button className={element.locked ? 'layer-toggle active' : 'layer-toggle'} title="잠금/해제" onClick={() => onToggleLock(element)}>
              {element.locked ? '잠금' : '열림'}
            </button>
            <button className={element.hidden ? 'layer-toggle active' : 'layer-toggle'} title="보이기/숨기기" onClick={() => onToggleHidden(element)}>
              {element.hidden ? '숨김' : '보기'}
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}

function editorCommandNotice(id: StudioCommandId): string {
  const notices: Partial<Record<StudioCommandId, string>> = {
    'edit.undo': '실행 취소',
    'edit.redo': '다시 실행',
    'edit.cut': '잘라내기',
    'edit.copy': '복사',
    'edit.paste': '붙여넣기',
    'edit.duplicate': '복제',
    'edit.copyStyle': '스타일 복사',
    'edit.pasteStyle': '스타일 적용',
    'object.delete': '삭제',
    'object.group': '그룹',
    'object.ungroup': '그룹 해제',
    'object.bringFront': '앞으로 가져오기',
    'object.sendBack': '뒤로 보내기',
    'object.lock': '잠금',
    'object.unlock': '잠금 해제',
    'object.show': '보이기',
    'object.hide': '숨기기',
    'object.sameWidth': '같은 폭',
    'object.sameHeight': '같은 높이',
    'object.rotate90': '90도 회전',
    'object.flipHorizontal': '좌우 뒤집기',
    'object.flipVertical': '상하 뒤집기',
    'align.left': '왼쪽 정렬',
    'align.centerX': '가로 가운데 정렬',
    'align.right': '오른쪽 정렬',
    'align.top': '위쪽 정렬',
    'align.centerY': '세로 가운데 정렬',
    'align.bottom': '아래쪽 정렬',
    'distribute.horizontal': '가로 간격 균등',
    'distribute.vertical': '세로 간격 균등'
  };
  return notices[id] ?? '편집 명령 실행';
}
