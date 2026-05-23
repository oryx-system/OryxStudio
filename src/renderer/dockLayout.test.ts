import { describe, expect, it } from 'vitest';
import {
  clampDockLayoutPreference,
  defaultDockLayoutPreference,
  dockLayoutStorageKeys,
  persistDockLayoutPreference,
  readDockLayoutPreference,
  resetDockLayoutPreference
} from './dockLayout';

describe('dock layout preferences', () => {
  it('clamps each resizable panel to the supported range', () => {
    expect(clampDockLayoutPreference({
      leftSidebarWidth: 10,
      rightInspectorWidth: 9999,
      bottomDockHeight: 1,
      leftDockProjectHeight: 9999
    })).toEqual({
      leftSidebarWidth: 220,
      rightInspectorWidth: 560,
      bottomDockHeight: 120,
      leftDockProjectHeight: 900
    });
  });

  it('persists, reads, and resets local layout values', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key)
    };

    persistDockLayoutPreference({
      leftSidebarWidth: 310,
      rightInspectorWidth: 450,
      bottomDockHeight: 240,
      leftDockProjectHeight: 420
    }, storage);

    expect(readDockLayoutPreference(storage)).toEqual({
      leftSidebarWidth: 310,
      rightInspectorWidth: 450,
      bottomDockHeight: 240,
      leftDockProjectHeight: 420
    });

    expect(resetDockLayoutPreference(storage)).toEqual(defaultDockLayoutPreference);
    for (const key of Object.values(dockLayoutStorageKeys)) expect(values.has(key)).toBe(false);
  });
});
