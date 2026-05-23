export interface DockLayoutPreference {
  leftSidebarWidth: number;
  rightInspectorWidth: number;
  bottomDockHeight: number;
  leftDockProjectHeight: number;
}

export const dockLayoutStorageKeys = {
  leftSidebarWidth: 'oryx-left-sidebar-width',
  rightInspectorWidth: 'oryx-right-inspector-width',
  bottomDockHeight: 'oryx-bottom-dock-height',
  leftDockProjectHeight: 'oryx-left-dock-project-height'
} as const;

export const defaultDockLayoutPreference: DockLayoutPreference = {
  leftSidebarWidth: 270,
  rightInspectorWidth: 400,
  bottomDockHeight: 178,
  leftDockProjectHeight: 360
};

export const dockLayoutLimits = {
  leftSidebarWidth: { min: 220, max: 430 },
  rightInspectorWidth: { min: 300, max: 560 },
  bottomDockHeight: { min: 120, max: 360 },
  leftDockProjectHeight: { min: 180, max: 900 }
} as const;

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function clampDockLayoutPreference(input: Partial<DockLayoutPreference>): DockLayoutPreference {
  return {
    leftSidebarWidth: clamp(input.leftSidebarWidth, dockLayoutLimits.leftSidebarWidth, defaultDockLayoutPreference.leftSidebarWidth),
    rightInspectorWidth: clamp(input.rightInspectorWidth, dockLayoutLimits.rightInspectorWidth, defaultDockLayoutPreference.rightInspectorWidth),
    bottomDockHeight: clamp(input.bottomDockHeight, dockLayoutLimits.bottomDockHeight, defaultDockLayoutPreference.bottomDockHeight),
    leftDockProjectHeight: clamp(input.leftDockProjectHeight, dockLayoutLimits.leftDockProjectHeight, defaultDockLayoutPreference.leftDockProjectHeight)
  };
}

export function readDockLayoutPreference(storage: StorageLike | undefined = globalThis.localStorage): DockLayoutPreference {
  try {
    if (!storage) return defaultDockLayoutPreference;
    return clampDockLayoutPreference({
      leftSidebarWidth: readNumber(storage, dockLayoutStorageKeys.leftSidebarWidth),
      rightInspectorWidth: readNumber(storage, dockLayoutStorageKeys.rightInspectorWidth),
      bottomDockHeight: readNumber(storage, dockLayoutStorageKeys.bottomDockHeight),
      leftDockProjectHeight: readNumber(storage, dockLayoutStorageKeys.leftDockProjectHeight)
    });
  } catch {
    return defaultDockLayoutPreference;
  }
}

export function persistDockLayoutPreference(preference: DockLayoutPreference, storage: StorageLike | undefined = globalThis.localStorage): DockLayoutPreference {
  const next = clampDockLayoutPreference(preference);
  try {
    storage?.setItem(dockLayoutStorageKeys.leftSidebarWidth, String(next.leftSidebarWidth));
    storage?.setItem(dockLayoutStorageKeys.rightInspectorWidth, String(next.rightInspectorWidth));
    storage?.setItem(dockLayoutStorageKeys.bottomDockHeight, String(next.bottomDockHeight));
    storage?.setItem(dockLayoutStorageKeys.leftDockProjectHeight, String(next.leftDockProjectHeight));
  } catch {
    // Layout preferences are best-effort and should never block Studio rendering.
  }
  return next;
}

export function resetDockLayoutPreference(storage: StorageLike | undefined = globalThis.localStorage): DockLayoutPreference {
  try {
    storage?.removeItem(dockLayoutStorageKeys.leftSidebarWidth);
    storage?.removeItem(dockLayoutStorageKeys.rightInspectorWidth);
    storage?.removeItem(dockLayoutStorageKeys.bottomDockHeight);
    storage?.removeItem(dockLayoutStorageKeys.leftDockProjectHeight);
  } catch {
    // Ignore storage errors.
  }
  return defaultDockLayoutPreference;
}

function readNumber(storage: StorageLike, key: string): number | undefined {
  const value = Number.parseInt(storage.getItem(key) ?? '', 10);
  return Number.isFinite(value) ? value : undefined;
}

function clamp(value: number | undefined, limits: { min: number; max: number }, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(limits.max, Math.max(limits.min, Math.round(value!)));
}
