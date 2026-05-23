import type { ElementKind } from './types';

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface EditorRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EditorPoint {
  x: number;
  y: number;
}

export interface EditorBounds {
  width: number;
  height: number;
}

export interface ObjectPlacementTemplate {
  kind: ElementKind;
  label: string;
  category: string;
  width: number;
  height: number;
}

export type AlignMode = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom';
export type DistributeMode = 'horizontal' | 'vertical';

export interface ResizeOptions {
  bounds: EditorBounds;
  minWidth?: number;
  minHeight?: number;
  snapGrid?: number;
  keepAspect?: boolean;
}

export const DEFAULT_MIN_SIZE = 24;
export const DEFAULT_SNAP_GRID = 16;
export const ORYX_OBJECT_MIME = 'application/x-oryx-object';
export const ORYX_TAG_MIME = 'application/x-oryx-tag';

export function snapValue(value: number, grid = DEFAULT_SNAP_GRID) {
  if (!Number.isFinite(value) || grid <= 1) return value;
  return Math.round(value / grid) * grid;
}

export function snapPoint(point: EditorPoint, grid = DEFAULT_SNAP_GRID): EditorPoint {
  return { x: snapValue(point.x, grid), y: snapValue(point.y, grid) };
}

export function clampRectToBounds(rect: EditorRect, bounds: EditorBounds, minWidth = DEFAULT_MIN_SIZE, minHeight = DEFAULT_MIN_SIZE): EditorRect {
  const width = Math.min(Math.max(rect.width, minWidth), bounds.width);
  const height = Math.min(Math.max(rect.height, minHeight), bounds.height);
  const x = clamp(rect.x, 0, Math.max(0, bounds.width - width));
  const y = clamp(rect.y, 0, Math.max(0, bounds.height - height));
  return { x, y, width, height };
}

export function moveRect(rect: EditorRect, point: EditorPoint, options: ResizeOptions): EditorRect {
  const grid = options.snapGrid ?? DEFAULT_SNAP_GRID;
  const snapped = snapPoint(point, grid);
  return clampRectToBounds({ ...rect, x: snapped.x, y: snapped.y }, options.bounds, options.minWidth, options.minHeight);
}

export function resizeRectFromHandle(rect: EditorRect, handle: ResizeHandle, point: EditorPoint, options: ResizeOptions): EditorRect {
  const minWidth = options.minWidth ?? DEFAULT_MIN_SIZE;
  const minHeight = options.minHeight ?? DEFAULT_MIN_SIZE;
  const grid = options.snapGrid ?? DEFAULT_SNAP_GRID;
  const snappedPoint = snapPoint(point, grid);
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  let left = rect.x;
  let top = rect.y;
  let nextRight = right;
  let nextBottom = bottom;

  if (handle.includes('w')) left = Math.min(snappedPoint.x, right - minWidth);
  if (handle.includes('e')) nextRight = Math.max(snappedPoint.x, rect.x + minWidth);
  if (handle.includes('n')) top = Math.min(snappedPoint.y, bottom - minHeight);
  if (handle.includes('s')) nextBottom = Math.max(snappedPoint.y, rect.y + minHeight);

  let next: EditorRect = {
    x: left,
    y: top,
    width: nextRight - left,
    height: nextBottom - top
  };

  if (options.keepAspect && isCornerHandle(handle)) {
    next = preserveAspectRatio(rect, handle, next, minWidth, minHeight);
  }

  return clampRectToBounds(next, options.bounds, minWidth, minHeight);
}

export function rotationFromPointer(rect: EditorRect, point: EditorPoint, snapDegrees = 1) {
  const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  const raw = Math.atan2(point.y - center.y, point.x - center.x) * (180 / Math.PI) + 90;
  const normalized = (raw + 360) % 360;
  return snapDegrees > 1 ? snapValue(normalized, snapDegrees) % 360 : Math.round(normalized);
}

export function rectsIntersect(a: EditorRect, b: EditorRect) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function boundsOfRects(rects: EditorRect[]): EditorRect {
  if (rects.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  const left = Math.min(...rects.map((rect) => rect.x));
  const top = Math.min(...rects.map((rect) => rect.y));
  const right = Math.max(...rects.map((rect) => rect.x + rect.width));
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function alignRects<T extends EditorRect & { id: string }>(rects: T[], mode: AlignMode, bounds?: EditorBounds): T[] {
  if (rects.length === 0) return rects;
  const selectionBounds = rects.length === 1 && bounds ? { x: 0, y: 0, width: bounds.width, height: bounds.height } : boundsOfRects(rects);
  return rects.map((rect) => {
    if (mode === 'left') return { ...rect, x: selectionBounds.x };
    if (mode === 'centerX') return { ...rect, x: selectionBounds.x + (selectionBounds.width - rect.width) / 2 };
    if (mode === 'right') return { ...rect, x: selectionBounds.x + selectionBounds.width - rect.width };
    if (mode === 'top') return { ...rect, y: selectionBounds.y };
    if (mode === 'centerY') return { ...rect, y: selectionBounds.y + (selectionBounds.height - rect.height) / 2 };
    return { ...rect, y: selectionBounds.y + selectionBounds.height - rect.height };
  });
}

export function distributeRects<T extends EditorRect & { id: string }>(rects: T[], mode: DistributeMode): T[] {
  if (rects.length < 3) return rects;
  const sorted = [...rects].sort((a, b) => (mode === 'horizontal' ? a.x - b.x : a.y - b.y));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const totalSize = sorted.reduce((sum, rect) => sum + (mode === 'horizontal' ? rect.width : rect.height), 0);
  const span = mode === 'horizontal' ? last.x + last.width - first.x : last.y + last.height - first.y;
  const gap = (span - totalSize) / (sorted.length - 1);
  let cursor = mode === 'horizontal' ? first.x : first.y;
  const updates = new Map<string, number>();
  for (const rect of sorted) {
    updates.set(rect.id, cursor);
    cursor += (mode === 'horizontal' ? rect.width : rect.height) + gap;
  }
  return rects.map((rect) => (mode === 'horizontal' ? { ...rect, x: updates.get(rect.id) ?? rect.x } : { ...rect, y: updates.get(rect.id) ?? rect.y }));
}

function preserveAspectRatio(original: EditorRect, handle: ResizeHandle, rect: EditorRect, minWidth: number, minHeight: number): EditorRect {
  const aspect = original.width / original.height || 1;
  let width = Math.max(rect.width, minWidth);
  let height = Math.max(rect.height, minHeight);

  if (width / height > aspect) {
    height = Math.max(minHeight, width / aspect);
  } else {
    width = Math.max(minWidth, height * aspect);
  }

  const right = original.x + original.width;
  const bottom = original.y + original.height;
  const x = handle.includes('w') ? right - width : original.x;
  const y = handle.includes('n') ? bottom - height : original.y;
  return { x, y, width, height };
}

function isCornerHandle(handle: ResizeHandle) {
  return handle.length === 2;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
