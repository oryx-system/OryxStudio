export type ThemeName = 'industrial-dark' | 'soft-dark' | 'light';

export type ThemeTokenKey =
  | 'appBg'
  | 'panelBg'
  | 'panelRaised'
  | 'panelSunken'
  | 'border'
  | 'borderStrong'
  | 'text'
  | 'textMuted'
  | 'textSubtle'
  | 'accent'
  | 'accentSoft'
  | 'buttonBg'
  | 'buttonHover'
  | 'inputBg'
  | 'canvasChromeBg'
  | 'canvasScreenBg'
  | 'canvasGridMajor'
  | 'canvasGridMinor'
  | 'canvasRulerBg'
  | 'canvasShadow'
  | 'thumbnailBg';

export interface ThemeDefinition {
  name: ThemeName;
  label: string;
  tokens: Record<ThemeTokenKey, string>;
}

export const themeStorageKey = 'oryx-theme';

export const requiredThemeTokenKeys: ThemeTokenKey[] = [
  'appBg',
  'panelBg',
  'panelRaised',
  'panelSunken',
  'border',
  'borderStrong',
  'text',
  'textMuted',
  'textSubtle',
  'accent',
  'accentSoft',
  'buttonBg',
  'buttonHover',
  'inputBg',
  'canvasChromeBg',
  'canvasScreenBg',
  'canvasGridMajor',
  'canvasGridMinor',
  'canvasRulerBg',
  'canvasShadow',
  'thumbnailBg'
];

export const themeDefinitions: Record<ThemeName, ThemeDefinition> = {
  'industrial-dark': {
    name: 'industrial-dark',
    label: 'Dark',
    tokens: {
      appBg: '#0a1016',
      panelBg: '#0f171e',
      panelRaised: '#141e26',
      panelSunken: '#0b1218',
      border: '#263642',
      borderStrong: '#345164',
      text: '#dce8ef',
      textMuted: '#9fb0be',
      textSubtle: '#788c9b',
      accent: '#4bb7ff',
      accentSoft: '#172733',
      buttonBg: '#101a22',
      buttonHover: '#1d2c37',
      inputBg: '#0b1218',
      canvasChromeBg: '#081017',
      canvasScreenBg: '#071119',
      canvasGridMajor: '#17303d',
      canvasGridMinor: '#0d1b25',
      canvasRulerBg: '#131f28',
      canvasShadow: 'rgba(0, 0, 0, 0.42)',
      thumbnailBg: '#0d1821'
    }
  },
  'soft-dark': {
    name: 'soft-dark',
    label: 'Soft',
    tokens: {
      appBg: '#16202a',
      panelBg: '#202c36',
      panelRaised: '#273541',
      panelSunken: '#19242d',
      border: '#3d4f5c',
      borderStrong: '#587084',
      text: '#edf4f7',
      textMuted: '#becbd4',
      textSubtle: '#93a5b0',
      accent: '#7cc7d9',
      accentSoft: '#223c49',
      buttonBg: '#263642',
      buttonHover: '#314858',
      inputBg: '#18242d',
      canvasChromeBg: '#101a22',
      canvasScreenBg: '#14202a',
      canvasGridMajor: '#2f4a5a',
      canvasGridMinor: '#223440',
      canvasRulerBg: '#1d2b35',
      canvasShadow: 'rgba(0, 0, 0, 0.34)',
      thumbnailBg: '#1b2933'
    }
  },
  light: {
    name: 'light',
    label: 'Light',
    tokens: {
      appBg: '#e8edf1',
      panelBg: '#f6f8fa',
      panelRaised: '#ffffff',
      panelSunken: '#eef3f6',
      border: '#c7d2da',
      borderStrong: '#9eb1bf',
      text: '#17212b',
      textMuted: '#33485a',
      textSubtle: '#4f6475',
      accent: '#126fb3',
      accentSoft: '#dceefa',
      buttonBg: '#edf3f7',
      buttonHover: '#dceaf3',
      inputBg: '#ffffff',
      canvasChromeBg: '#e6edf2',
      canvasScreenBg: '#f7fafc',
      canvasGridMajor: '#c5d5df',
      canvasGridMinor: '#e4edf3',
      canvasRulerBg: '#d6e2ea',
      canvasShadow: 'rgba(100, 119, 134, 0.24)',
      thumbnailBg: '#eef4f8'
    }
  }
};

export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && value in themeDefinitions;
}

export function normalizeTheme(value: unknown): ThemeName {
  return isThemeName(value) ? value : 'industrial-dark';
}

export function readStoredTheme(storage?: Pick<Storage, 'getItem'>): ThemeName {
  try {
    const target = storage ?? globalThis.localStorage;
    return normalizeTheme(target?.getItem(themeStorageKey));
  } catch {
    return 'industrial-dark';
  }
}

export function persistTheme(theme: ThemeName, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const target = storage ?? globalThis.localStorage;
    target?.setItem(themeStorageKey, theme);
  } catch {
    // Theme persistence should never block Studio startup.
  }
}

export function applyTheme(theme: ThemeName, root?: Pick<HTMLElement, 'dataset'>): void {
  const target = root ?? (typeof document !== 'undefined' ? document.documentElement : undefined);
  if (target) target.dataset.theme = theme;
}
