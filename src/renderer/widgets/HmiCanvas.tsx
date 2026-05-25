import React from 'react';
import type Konva from 'konva';
import { Circle, Group, Layer, Line, Rect, Stage, Text } from 'react-konva';
import type { HmiElement, HmiScreen, ObjectSnapGuide, ScriptDefinition, ScriptExecutionResult, StudioResource, StudioTag } from '../../shared/types';
import { collectObjectSnapGuides } from '../../shared/authoring';
import {
  DEFAULT_SNAP_GRID,
  ORYX_OBJECT_MIME,
  ORYX_TAG_MIME,
  moveRect,
  rectsIntersect,
  resizeRectFromHandle,
  rotationFromPointer,
  type EditorRect,
  type ObjectPlacementTemplate,
  type ResizeHandle
} from '../../shared/editorGeometry';
import { getElementActionIntents, resolveElementState } from '../../shared/objectRules';
import { executeOryxScript } from '../../shared/oryxScript';
import { bindingRefLabel, tagNameForRole } from '../../shared/bindingRefs';
import { shouldShowAuthoringOverlay, shouldShowElementBindingBadge } from '../../shared/hmiDisplay';
import { renderElement } from './hmi/renderElement';
import { tagValue, useStudioStore } from '../store';
import { themeDefinitions, type ThemeName } from '../theme';

interface Props {
  mode: 'runtime' | 'editor';
  screen: HmiScreen;
  screens?: HmiScreen[];
  tags: StudioTag[];
  resources?: StudioResource[];
  scripts?: ScriptDefinition[];
  zoom?: number;
  selectedId?: string;
  selectedIds?: string[];
  onSelect?: (id?: string, options?: { toggle?: boolean; additive?: boolean }) => void;
  onSelectMany?: (ids: string[]) => void;
  onChange?: (screen: HmiScreen, options?: { transient?: boolean }) => void;
  onEditStart?: () => void;
  onMoveSelectionStart?: (anchorId: string) => void;
  onMoveSelection?: (anchorId: string, position: { x: number; y: number }, options?: { transient?: boolean }) => void;
  onDropObject?: (template: ObjectPlacementTemplate, point: { x: number; y: number }) => void;
  onDropTag?: (tagName: string, point: { x: number; y: number }) => void;
  onWriteTag?: (name: string, value: number | string) => Promise<void>;
  onNavigateScreen?: (screenId: string) => void;
  snapGrid?: number;
  showAuthoringBadges?: boolean;
}

export function HmiCanvas({
  mode,
  screen,
  screens = [screen],
  tags,
  resources = [],
  scripts = [],
  zoom = 1,
  selectedId,
  selectedIds = selectedId ? [selectedId] : [],
  onSelect,
  onSelectMany,
  onChange,
  onEditStart,
  onMoveSelectionStart,
  onMoveSelection,
  onDropObject,
  onDropTag,
  onWriteTag,
  onNavigateScreen,
  snapGrid = DEFAULT_SNAP_GRID,
  showAuthoringBadges = false
}: Props) {
  const holderRef = React.useRef<HTMLDivElement>(null);
  const stageRef = React.useRef<Konva.Stage>(null);
  const selectionStart = React.useRef<{ x: number; y: number } | undefined>(undefined);
  const [dragOver, setDragOver] = React.useState(false);
  const [selectionBox, setSelectionBox] = React.useState<EditorRect | undefined>();
  const [snapGuides, setSnapGuides] = React.useState<ObjectSnapGuide[]>([]);
  const [altAuthoringBadges, setAltAuthoringBadges] = React.useState(false);
  const studioTheme = useStudioStore((state) => state.theme);
  const canvasTheme: ThemeName = mode === 'editor' ? studioTheme : 'industrial-dark';
  const scale = zoom;
  const [clock, setClock] = React.useState(Date.now());
  const [scriptPatches, setScriptPatches] = React.useState<Record<string, Partial<HmiElement>>>({});
  const effectiveElements = React.useMemo(
    () => mode === 'runtime'
      ? screen.elements.map((element) => ({ ...element, ...(scriptPatches[element.id] ?? {}) }))
      : screen.elements,
    [mode, screen.elements, scriptPatches]
  );

  React.useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 120);
    return () => window.clearInterval(timer);
  }, []);

  React.useEffect(() => {
    if (mode !== 'editor') return undefined;
    function updateAltState(event: KeyboardEvent) {
      setAltAuthoringBadges(event.altKey);
    }
    function clearAltState() {
      setAltAuthoringBadges(false);
    }
    window.addEventListener('keydown', updateAltState);
    window.addEventListener('keyup', updateAltState);
    window.addEventListener('blur', clearAltState);
    return () => {
      window.removeEventListener('keydown', updateAltState);
      window.removeEventListener('keyup', updateAltState);
      window.removeEventListener('blur', clearAltState);
    };
  }, [mode]);

  function updateElement(id: string, update: Partial<HmiElement>, options?: { transient?: boolean }) {
    onChange?.({ ...screen, elements: screen.elements.map((element) => (element.id === id ? { ...element, ...update } : element)) }, options);
  }

  function stagePointFromClient(clientX: number, clientY: number) {
    const container = stageRef.current?.container();
    if (!container) return undefined;
    const rect = container.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale
    };
  }

  function pointerFromStage(event: Konva.KonvaEventObject<MouseEvent>) {
    const pointer = event.target.getStage()?.getPointerPosition();
    return pointer ? { x: pointer.x / scale, y: pointer.y / scale } : undefined;
  }

  function stageMouseDown(event: Konva.KonvaEventObject<MouseEvent>) {
    if (mode !== 'editor' || isElementTarget(event.target)) return;
    const point = pointerFromStage(event);
    if (!point) return;
    selectionStart.current = point;
    setSelectionBox({ x: point.x, y: point.y, width: 0, height: 0 });
    if (!event.evt.shiftKey && !event.evt.ctrlKey) onSelect?.(undefined);
  }

  function stageMouseMove(event: Konva.KonvaEventObject<MouseEvent>) {
    if (!selectionStart.current) return;
    const point = pointerFromStage(event);
    if (!point) return;
    setSelectionBox(normalizeRect(selectionStart.current, point));
  }

  function stageMouseUp(event: Konva.KonvaEventObject<MouseEvent>) {
    if (!selectionStart.current || !selectionBox) return;
    const box = selectionBox;
    selectionStart.current = undefined;
    setSelectionBox(undefined);
    if (Math.abs(box.width) < 4 && Math.abs(box.height) < 4) return;
    const ids = screen.elements
      .filter((element) => !element.hidden && rectsIntersect(box, element))
      .map((element) => element.id);
    const nextIds = event.evt.shiftKey || event.evt.ctrlKey ? [...new Set([...selectedIds, ...ids])] : ids;
    onSelectMany?.(nextIds);
  }

  async function stageClick(event: Konva.KonvaEventObject<MouseEvent>) {
    if (mode !== 'runtime' || isElementTarget(event.target)) return;
    const point = pointerFromStage(event);
    if (!point) return;
    const element = [...effectiveElements]
      .reverse()
      .find((item) => !item.hidden && point.x >= item.x && point.x <= item.x + item.width && point.y >= item.y && point.y <= item.y + item.height);
    if (!element) return;
    const intents = getElementActionIntents(element, tags, 'click');
    for (const intent of intents) {
      if ((intent.type === 'screenNavigate' || intent.type === 'popupOpen') && intent.targetScreenId) {
        onNavigateScreen?.(intent.targetScreenId);
        continue;
      }
      if (intent.type === 'popupClose') continue;
      if (intent.type === 'script') {
        await runObjectScript(element, intent.script, 'click');
        continue;
      }
      const targetTag = tagValue(tags, intent.tagName);
      if (!targetTag?.writable || !intent.tagName) continue;
      let next = intent.value;
      if (intent.type === 'bitToggle') next = Number(!targetTag.value);
      if (intent.type === 'bitSet') next = 1;
      if (intent.type === 'bitReset') next = 0;
      if (intent.type === 'wordAdd') next = Number(targetTag.value) + Number(intent.value ?? 0);
      if (next === undefined) next = element.setValue ?? 1;
      try {
        await onWriteTag?.(intent.tagName, typeof next === 'boolean' ? Number(next) : next);
      } catch (error) {
        console.warn(error instanceof Error ? error.message : String(error));
      }
    }
  }

  async function runObjectScript(element: HmiElement, scriptRef: string | undefined, event: 'click') {
    const script = resolveScript(scriptRef, scripts);
    if (!script) {
      console.warn(scriptRef ? `Script not found: ${scriptRef}` : 'Script action has no script selected.');
      return;
    }
    const result = await executeOryxScript({ script, event, element, screen: { ...screen, elements: effectiveElements }, screens, tags, now: Date.now() });
    await applyScriptResult(result);
  }

  async function applyScriptResult(result: ScriptExecutionResult) {
    if (!result.ok) {
      console.warn(result.error ?? 'Script execution failed.');
      return;
    }
    if (result.patches.length) {
      setScriptPatches((previous) => {
        const next = { ...previous };
        for (const item of result.patches) next[item.elementId] = { ...(next[item.elementId] ?? {}), ...item.patch };
        return next;
      });
    }
    if (result.navigation?.targetScreenId) onNavigateScreen?.(result.navigation.targetScreenId);
    for (const write of result.writes) {
      await onWriteTag?.(write.tagName, write.value);
    }
    for (const message of result.auditMessages) console.info(`[Oryx Script] ${message}`);
  }

  function drop(event: React.DragEvent<HTMLDivElement>) {
    const objectData = event.dataTransfer.getData(ORYX_OBJECT_MIME);
    const tagData = event.dataTransfer.getData(ORYX_TAG_MIME);
    if ((!objectData || !onDropObject) && (!tagData || !onDropTag)) return;
    event.preventDefault();
    setDragOver(false);
    const point = stagePointFromClient(event.clientX, event.clientY);
    if (!point) return;
    if (objectData && onDropObject) {
      const template = JSON.parse(objectData) as ObjectPlacementTemplate;
      onDropObject(template, {
        x: Math.max(0, Math.min(screen.width - template.width, point.x - template.width / 2)),
        y: Math.max(0, Math.min(screen.height - template.height, point.y - template.height / 2))
      });
      return;
    }
    if (tagData && onDropTag) {
      const payload = JSON.parse(tagData) as { name?: string; tagName?: string };
      const tagName = payload.tagName ?? payload.name;
      if (tagName) onDropTag(tagName, { x: Math.max(0, Math.min(screen.width, point.x)), y: Math.max(0, Math.min(screen.height, point.y)) });
    }
  }

  return (
    <div
      ref={holderRef}
      className={dragOver ? 'hmi-stage-holder drag-over' : 'hmi-stage-holder'}
      style={{ width: screen.width * scale, height: screen.height * scale }}
      onDragEnter={(event) => {
        if (hasDragType(event.dataTransfer.types, ORYX_OBJECT_MIME) || hasDragType(event.dataTransfer.types, ORYX_TAG_MIME)) setDragOver(true);
      }}
      onDragOver={(event) => {
        if (hasDragType(event.dataTransfer.types, ORYX_OBJECT_MIME) || hasDragType(event.dataTransfer.types, ORYX_TAG_MIME)) event.preventDefault();
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={drop}
    >
      <Stage
        ref={stageRef}
        width={screen.width * scale}
        height={screen.height * scale}
        scaleX={scale}
        scaleY={scale}
        onMouseDown={stageMouseDown}
        onMouseMove={stageMouseMove}
        onMouseUp={stageMouseUp}
        onClick={(event) => void stageClick(event)}
      >
        <Layer>
          <ScreenChrome screen={screen} theme={canvasTheme} />
          {effectiveElements.map((element) => (
            <ElementNode
              key={element.id}
              element={element}
              tags={tags}
              resources={resources}
              selected={selectedIds.includes(element.id)}
              primarySelected={selectedId === element.id}
              multiSelected={selectedIds.length > 1 && selectedIds.includes(element.id)}
              editor={mode === 'editor'}
              now={clock}
              scale={scale}
              screenBounds={{ width: screen.width, height: screen.height }}
              screenElements={effectiveElements}
              snapGrid={snapGrid}
              onSnapGuides={setSnapGuides}
              onSelect={(options) => onSelect?.(element.id, options)}
              onEditStart={onEditStart}
              onMoveSelectionStart={onMoveSelectionStart}
              onMoveSelection={onMoveSelection}
              onPatch={(patch, options) => updateElement(element.id, patch, options)}
              onWriteTag={onWriteTag}
              onNavigateScreen={onNavigateScreen}
              onRunScript={runObjectScript}
              showAuthoringBadges={shouldShowAuthoringOverlay(mode, showAuthoringBadges, altAuthoringBadges)}
            />
          ))}
          {selectionBox && <Rect {...selectionBox} fill="#64e2cf" opacity={0.12} stroke="#64e2cf" strokeWidth={1.5} dash={[7, 5]} />}
          {snapGuides.map((guide, index) =>
            guide.axis === 'x'
              ? <Line key={`guide-x-${index}`} points={[guide.position, 0, guide.position, screen.height]} stroke="#72e3ff" strokeWidth={1.2} dash={[6, 5]} opacity={0.9} listening={false} />
              : <Line key={`guide-y-${index}`} points={[0, guide.position, screen.width, guide.position]} stroke="#72e3ff" strokeWidth={1.2} dash={[6, 5]} opacity={0.9} listening={false} />
          )}
        </Layer>
      </Stage>
    </div>
  );
}

function normalizeRect(start: { x: number; y: number }, end: { x: number; y: number }): EditorRect {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  return { x, y, width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) };
}

function isElementTarget(target: Konva.Node) {
  let current: Konva.Node | null = target;
  while (current) {
    if (current.name().split(' ').includes('hmi-element')) return true;
    current = current.getParent();
  }
  return false;
}

function hasDragType(types: DOMStringList | readonly string[], mime: string): boolean {
  return Array.from(types).includes(mime);
}

function resolveScript(scriptRef: string | undefined, scripts: ScriptDefinition[]): ScriptDefinition | undefined {
  if (!scriptRef?.trim()) return undefined;
  const existing = scripts.find((script) => script.id === scriptRef || script.name === scriptRef);
  if (existing) return existing;
  if (!/[;\n{}=()]/.test(scriptRef)) return undefined;
  return {
    id: 'inline-script',
    name: 'Inline Script',
    language: 'javascript',
    scope: 'object',
    trigger: 'object-click',
    enabled: true,
    code: scriptRef,
    timeoutMs: 250,
    updatedAt: Date.now()
  };
}

function ScreenChrome({ screen, theme }: { screen: HmiScreen; theme: ThemeName }) {
  const tokens = themeDefinitions[theme].tokens;
  const backgroundColor = screen.backgroundColor ?? tokens.canvasScreenBg;
  return (
    <>
      <Rect width={screen.width} height={screen.height} fill={backgroundColor} stroke={tokens.borderStrong} strokeWidth={2} />
      <Grid width={screen.width} height={screen.height} majorStroke={tokens.canvasGridMajor} minorStroke={tokens.canvasGridMinor} />
    </>
  );
}

function Grid({ width, height, majorStroke, minorStroke }: { width: number; height: number; majorStroke: string; minorStroke: string }) {
  const lines = [];
  for (let x = 0; x <= width; x += 16) lines.push(<Line key={`x-${x}`} points={[x, 0, x, height]} stroke={x % 80 === 0 ? majorStroke : minorStroke} strokeWidth={x % 80 === 0 ? 1.2 : 0.6} />);
  for (let y = 0; y <= height; y += 16) lines.push(<Line key={`y-${y}`} points={[0, y, width, y]} stroke={y % 80 === 0 ? majorStroke : minorStroke} strokeWidth={y % 80 === 0 ? 1.2 : 0.6} />);
  return <>{lines}</>;
}

function ElementNode({
  element,
  tags,
  resources,
  selected,
  primarySelected,
  multiSelected,
  editor,
  now,
  scale,
  screenBounds,
  screenElements,
  snapGrid,
  onSnapGuides,
  onSelect,
  onEditStart,
  onMoveSelectionStart,
  onMoveSelection,
  onPatch,
  onWriteTag,
  onNavigateScreen,
  onRunScript,
  showAuthoringBadges
}: {
  element: HmiElement;
  tags: StudioTag[];
  resources: StudioResource[];
  selected: boolean;
  primarySelected: boolean;
  multiSelected: boolean;
  editor: boolean;
  now: number;
  scale: number;
  screenBounds: { width: number; height: number };
  screenElements: HmiElement[];
  snapGrid: number;
  onSnapGuides?: (guides: ObjectSnapGuide[]) => void;
  onSelect: (options?: { toggle?: boolean; additive?: boolean }) => void;
  onEditStart?: () => void;
  onMoveSelectionStart?: (anchorId: string) => void;
  onMoveSelection?: (anchorId: string, position: { x: number; y: number }, options?: { transient?: boolean }) => void;
  onPatch: (patch: Partial<HmiElement>, options?: { transient?: boolean }) => void;
  onWriteTag?: (name: string, value: number | string) => Promise<void>;
  onNavigateScreen?: (screenId: string) => void;
  onRunScript?: (element: HmiElement, scriptRef: string | undefined, event: 'click') => Promise<void>;
  showAuthoringBadges: boolean;
}) {
  const resizeStart = React.useRef<EditorRect | undefined>(undefined);
  const rotateStart = React.useRef<EditorRect | undefined>(undefined);
  const resolvedState = resolveElementState(element, tags, now);
  const state = editor
    ? {
        ...resolvedState,
        visible: !element.hidden,
        opacity: element.hidden ? 0.35 : 1,
        x: element.x,
        y: element.y,
        width: element.width,
        height: element.height,
        rotation: element.rotation ?? 0
      }
    : resolvedState;
  const renderTarget = { ...element, x: state.x, y: state.y, width: state.width, height: state.height, color: state.fillColor ?? element.color };
  const valueTagName = tagNameForRole(element, 'value');
  const tag = tagValue(tags, valueTagName);
  const active = Boolean(tag?.value);
  const numeric = typeof tag?.value === 'number' ? tag.value : Number(tag?.value ?? 0);
  const elementRect = { x: state.x, y: state.y, width: state.width, height: state.height };

  async function click(event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
    const nativeEvent = event.evt as MouseEvent;
    const shiftKey = 'shiftKey' in nativeEvent ? nativeEvent.shiftKey : false;
    const ctrlKey = 'ctrlKey' in nativeEvent ? nativeEvent.ctrlKey : false;
    onSelect({ toggle: editor && (shiftKey || ctrlKey), additive: editor && shiftKey });
    if (!editor && state.enabled) {
      const intents = getElementActionIntents(element, tags, 'click');
      for (const intent of intents) {
        if ((intent.type === 'screenNavigate' || intent.type === 'popupOpen') && intent.targetScreenId) {
          onNavigateScreen?.(intent.targetScreenId);
          continue;
        }
        if (intent.type === 'popupClose') continue;
        if (intent.type === 'script') {
          await onRunScript?.(element, intent.script, 'click');
          continue;
        }
        const targetTag = tagValue(tags, intent.tagName);
        if (!targetTag?.writable || !intent.tagName) continue;
        let next = intent.value;
        if (intent.type === 'bitToggle') next = Number(!targetTag.value);
        if (intent.type === 'bitSet') next = 1;
        if (intent.type === 'bitReset') next = 0;
        if (intent.type === 'wordAdd') next = Number(targetTag.value) + Number(intent.value ?? 0);
        if (next === undefined) next = element.setValue ?? 1;
        await onWriteTag?.(intent.tagName, typeof next === 'boolean' ? Number(next) : next);
      }
    }
  }

  if (!state.visible && (!editor || !selected)) return null;

  function screenPointer(event: Konva.KonvaEventObject<DragEvent | MouseEvent>) {
    const pointer = event.target.getStage()?.getPointerPosition();
    return pointer ? { x: pointer.x / scale, y: pointer.y / scale } : undefined;
  }

  function boundedPosition(center: { x: number; y: number }) {
    const next = moveRect(elementRect, { x: center.x - state.width / 2, y: center.y - state.height / 2 }, { bounds: screenBounds, snapGrid });
    return { x: next.x + next.width / 2, y: next.y + next.height / 2 };
  }

  function movedRect(center: { x: number; y: number }) {
    return moveRect(elementRect, { x: center.x - state.width / 2, y: center.y - state.height / 2 }, { bounds: screenBounds, snapGrid });
  }

  function patchMove(center: { x: number; y: number }, transient: boolean) {
    const next = movedRect(center);
    onSnapGuides?.(transient ? collectObjectSnapGuides({ ...element, ...next }, screenElements) : []);
    if (multiSelected) {
      onMoveSelection?.(element.id, { x: next.x, y: next.y }, { transient });
    } else {
      onPatch({ x: next.x, y: next.y }, { transient });
    }
  }

  function startResize(event: Konva.KonvaEventObject<DragEvent>, handle: ResizeHandle) {
    event.cancelBubble = true;
    resizeStart.current = elementRect;
    onSelect();
    onEditStart?.();
    event.target.name(handle);
  }

  function resize(event: Konva.KonvaEventObject<DragEvent>, handle: ResizeHandle, transient: boolean) {
    event.cancelBubble = true;
    if (!resizeStart.current || element.locked) return;
    const point = screenPointer(event);
    if (!point) return;
    const next = resizeRectFromHandle(resizeStart.current, handle, point, {
      bounds: screenBounds,
      snapGrid,
      keepAspect: Boolean(event.evt.shiftKey)
    });
    onPatch(next, { transient });
    onSnapGuides?.(transient ? collectObjectSnapGuides({ ...element, ...next }, screenElements) : []);
  }

  function startRotate(event: Konva.KonvaEventObject<DragEvent>) {
    event.cancelBubble = true;
    rotateStart.current = elementRect;
    onSelect();
    onEditStart?.();
  }

  function rotate(event: Konva.KonvaEventObject<DragEvent>, transient: boolean) {
    event.cancelBubble = true;
    if (!rotateStart.current || element.locked) return;
    const point = screenPointer(event);
    if (!point) return;
    onPatch({ rotation: rotationFromPointer(rotateStart.current, point, event.evt.shiftKey ? 15 : 1) }, { transient });
  }

  return (
    <Group
      x={state.x + state.width / 2}
      y={state.y + state.height / 2}
      offsetX={state.width / 2}
      offsetY={state.height / 2}
      width={state.width}
      height={state.height}
      name="hmi-element"
      rotation={state.rotation}
      opacity={state.visible ? state.opacity : 0.35}
      draggable={editor && !element.locked}
      dragBoundFunc={boundedPosition}
      onClick={(event) => void click(event)}
      onTap={(event) => void click(event)}
      onDragStart={() => {
        if (!selected) onSelect();
        onEditStart?.();
        if (multiSelected) onMoveSelectionStart?.(element.id);
      }}
      onDragMove={(event) => patchMove({ x: event.target.x(), y: event.target.y() }, true)}
      onDragEnd={(event) => patchMove({ x: event.target.x(), y: event.target.y() }, false)}
      onMouseDown={(event) => {
        event.cancelBubble = true;
      }}
    >
      <Group
        x={state.width / 2}
        y={state.height / 2}
        offsetX={state.width / 2}
        offsetY={state.height / 2}
        scaleX={element.flipX ? -1 : 1}
        scaleY={element.flipY ? -1 : 1}
      >
        {renderElement(renderTarget, active, numeric, tag, state, resources)}
      </Group>
      {selected && !primarySelected && <SelectionOutline element={renderTarget} locked={Boolean(element.locked)} />}
      {primarySelected && (
        <SelectionOverlay
          element={renderTarget}
          locked={Boolean(element.locked)}
          onResizeStart={startResize}
          onResize={(event, handle) => resize(event, handle, true)}
          onResizeEnd={(event, handle) => resize(event, handle, false)}
          onRotateStart={startRotate}
          onRotate={(event) => rotate(event, true)}
          onRotateEnd={(event) => rotate(event, false)}
        />
      )}
      {showAuthoringBadges && (
        <AuthoringBadges
          element={renderTarget}
          bindingLabel={(valueTagName || element.tagName) && shouldShowElementBindingBadge(element)
            ? bindingRefLabel(element.bindings?.valueRef ?? valueTagName ?? element.tagName)
            : undefined}
        />
      )}
    </Group>
  );
}


function SelectionOutline({ element, locked }: { element: HmiElement; locked: boolean }) {
  return (
    <Rect
      width={element.width}
      height={element.height}
      stroke={locked ? '#73818c' : '#8db7ff'}
      strokeWidth={1.5}
      dash={[4, 4]}
      cornerRadius={7}
      opacity={locked ? 0.65 : 0.9}
    />
  );
}

function SelectionOverlay({
  element,
  locked,
  onResizeStart,
  onResize,
  onResizeEnd,
  onRotateStart,
  onRotate,
  onRotateEnd
}: {
  element: HmiElement;
  locked: boolean;
  onResizeStart: (event: Konva.KonvaEventObject<DragEvent>, handle: ResizeHandle) => void;
  onResize: (event: Konva.KonvaEventObject<DragEvent>, handle: ResizeHandle) => void;
  onResizeEnd: (event: Konva.KonvaEventObject<DragEvent>, handle: ResizeHandle) => void;
  onRotateStart: (event: Konva.KonvaEventObject<DragEvent>) => void;
  onRotate: (event: Konva.KonvaEventObject<DragEvent>) => void;
  onRotateEnd: (event: Konva.KonvaEventObject<DragEvent>) => void;
}) {
  const handles: Array<{ id: ResizeHandle; x: number; y: number; cursor: string }> = [
    { id: 'nw', x: 0, y: 0, cursor: 'nwse-resize' },
    { id: 'n', x: element.width / 2, y: 0, cursor: 'ns-resize' },
    { id: 'ne', x: element.width, y: 0, cursor: 'nesw-resize' },
    { id: 'w', x: 0, y: element.height / 2, cursor: 'ew-resize' },
    { id: 'e', x: element.width, y: element.height / 2, cursor: 'ew-resize' },
    { id: 'sw', x: 0, y: element.height, cursor: 'nesw-resize' },
    { id: 's', x: element.width / 2, y: element.height, cursor: 'ns-resize' },
    { id: 'se', x: element.width, y: element.height, cursor: 'nwse-resize' }
  ];
  return (
    <>
      <Rect width={element.width} height={element.height} stroke="#64e2cf" strokeWidth={2} dash={[5, 4]} cornerRadius={8} />
      {handles.map((handle) => (
        <Rect
          key={handle.id}
          x={handle.x - 5}
          y={handle.y - 5}
          width={10}
          height={10}
          fill={locked ? '#283742' : '#081017'}
          stroke={locked ? '#52636f' : '#64e2cf'}
          strokeWidth={1.5}
          draggable={!locked}
          onMouseEnter={(event) => {
            const container = event.target.getStage()?.container();
            if (container && !locked) container.style.cursor = handle.cursor;
          }}
          onMouseLeave={(event) => {
            const container = event.target.getStage()?.container();
            if (container) container.style.cursor = 'default';
          }}
          onMouseDown={(event) => {
            event.cancelBubble = true;
          }}
          onDragStart={(event) => onResizeStart(event, handle.id)}
          onDragMove={(event) => onResize(event, handle.id)}
          onDragEnd={(event) => onResizeEnd(event, handle.id)}
        />
      ))}
      <Circle
        x={element.width / 2}
        y={-22}
        radius={6}
        fill={locked ? '#52636f' : '#64e2cf'}
        draggable={!locked}
        onMouseEnter={(event) => {
          const container = event.target.getStage()?.container();
          if (container && !locked) container.style.cursor = 'grab';
        }}
        onMouseLeave={(event) => {
          const container = event.target.getStage()?.container();
          if (container) container.style.cursor = 'default';
        }}
        onMouseDown={(event) => {
          event.cancelBubble = true;
        }}
        onDragStart={onRotateStart}
        onDragMove={onRotate}
        onDragEnd={onRotateEnd}
      />
      <Line points={[element.width / 2, -17, element.width / 2, 0]} stroke="#64e2cf" strokeWidth={1} />
    </>
  );
}

function AuthoringBadges({ element, bindingLabel }: { element: HmiElement; bindingLabel?: string }) {
  const nameWidth = Math.min(180, element.label.length * 7 + 18);
  const bindingWidth = bindingLabel ? Math.min(190, bindingLabel.length * 7 + 18) : 0;
  return (
    <>
      <Rect x={0} y={element.height + 6} width={nameWidth} height={20} fill="#172333" stroke="#52657a" cornerRadius={5} opacity={0.96} />
      <Text text={element.label} x={8} y={element.height + 10} fill="#dce8f2" fontSize={10} width={nameWidth - 16} ellipsis />
      {bindingLabel && (
        <>
          <Rect x={0} y={element.height + 30} width={bindingWidth} height={20} fill="#10261f" stroke="#25584f" cornerRadius={5} opacity={0.96} />
          <Text text={bindingLabel} x={8} y={element.height + 34} fill="#65e2cf" fontSize={10} width={bindingWidth - 16} ellipsis />
        </>
      )}
    </>
  );
}

