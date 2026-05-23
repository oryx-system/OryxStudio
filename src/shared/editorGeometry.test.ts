import { describe, expect, it } from 'vitest';
import { alignRects, boundsOfRects, clampRectToBounds, distributeRects, moveRect, rectsIntersect, resizeRectFromHandle, rotationFromPointer, snapPoint, snapValue } from './editorGeometry';

const bounds = { width: 500, height: 360 };

describe('editor geometry', () => {
  it('snaps scalar and point values to the grid', () => {
    expect(snapValue(23, 16)).toBe(16);
    expect(snapValue(25, 16)).toBe(32);
    expect(snapPoint({ x: 18, y: 31 }, 16)).toEqual({ x: 16, y: 32 });
  });

  it('clamps moved objects inside the screen bounds', () => {
    expect(moveRect({ x: 0, y: 0, width: 120, height: 80 }, { x: 470, y: 350 }, { bounds, snapGrid: 16 })).toEqual({
      x: 380,
      y: 280,
      width: 120,
      height: 80
    });
  });

  it('resizes from the east handle with min size and grid snapping', () => {
    expect(resizeRectFromHandle({ x: 100, y: 80, width: 120, height: 60 }, 'e', { x: 245, y: 80 }, { bounds, snapGrid: 16 })).toEqual({
      x: 100,
      y: 80,
      width: 140,
      height: 60
    });
  });

  it('resizes from the north-west handle while preserving the opposite corner', () => {
    expect(resizeRectFromHandle({ x: 100, y: 80, width: 120, height: 60 }, 'nw', { x: 72, y: 40 }, { bounds, snapGrid: 8 })).toEqual({
      x: 72,
      y: 40,
      width: 148,
      height: 100
    });
  });

  it('keeps aspect ratio for shift-corner resizing', () => {
    const resized = resizeRectFromHandle(
      { x: 100, y: 80, width: 120, height: 60 },
      'se',
      { x: 260, y: 200 },
      { bounds, snapGrid: 1, keepAspect: true }
    );
    expect(resized.width / resized.height).toBeCloseTo(2);
    expect(resized.x).toBe(100);
    expect(resized.y).toBe(80);
  });

  it('prevents resize results from leaving the screen bounds', () => {
    expect(clampRectToBounds({ x: -50, y: -20, width: 900, height: 600 }, bounds)).toEqual({
      x: 0,
      y: 0,
      width: 500,
      height: 360
    });
  });

  it('calculates snapped rotation from the object center', () => {
    expect(rotationFromPointer({ x: 100, y: 100, width: 100, height: 100 }, { x: 150, y: 50 }, 15)).toBe(0);
    expect(rotationFromPointer({ x: 100, y: 100, width: 100, height: 100 }, { x: 250, y: 150 }, 15)).toBe(90);
  });

  it('detects selection rectangle intersections', () => {
    expect(rectsIntersect({ x: 10, y: 10, width: 40, height: 40 }, { x: 30, y: 30, width: 40, height: 40 })).toBe(true);
    expect(rectsIntersect({ x: 10, y: 10, width: 10, height: 10 }, { x: 40, y: 40, width: 10, height: 10 })).toBe(false);
  });

  it('calculates bounds for multiple objects', () => {
    expect(boundsOfRects([
      { x: 10, y: 20, width: 30, height: 30 },
      { x: 80, y: 12, width: 20, height: 50 }
    ])).toEqual({ x: 10, y: 12, width: 90, height: 50 });
  });

  it('aligns multiple rectangles inside their selection bounds', () => {
    const aligned = alignRects([
      { id: 'a', x: 10, y: 20, width: 30, height: 30 },
      { id: 'b', x: 80, y: 12, width: 20, height: 50 }
    ], 'right');
    expect(aligned.map((rect) => rect.x)).toEqual([70, 80]);
  });

  it('distributes rectangles while preserving first and last positions', () => {
    const distributed = distributeRects([
      { id: 'a', x: 0, y: 0, width: 20, height: 20 },
      { id: 'b', x: 30, y: 0, width: 20, height: 20 },
      { id: 'c', x: 100, y: 0, width: 20, height: 20 }
    ], 'horizontal');
    expect(distributed.map((rect) => rect.x)).toEqual([0, 50, 100]);
  });
});
