import { describe, expect, it } from 'vitest';
import {
  applyTheme,
  normalizeTheme,
  persistTheme,
  readStoredTheme,
  requiredThemeTokenKeys,
  themeDefinitions,
  themeStorageKey
} from './theme';

describe('studio theme settings', () => {
  it('defines every required token for each theme', () => {
    for (const definition of Object.values(themeDefinitions)) {
      for (const key of requiredThemeTokenKeys) {
        expect(definition.tokens[key], `${definition.name}.${key}`).toBeTruthy();
      }
    }
  });

  it('keeps light canvas tokens visibly bright', () => {
    const tokens = themeDefinitions.light.tokens;
    expect(luminance(tokens.canvasChromeBg)).toBeGreaterThan(180);
    expect(luminance(tokens.canvasScreenBg)).toBeGreaterThan(220);
    expect(luminance(tokens.thumbnailBg)).toBeGreaterThan(180);
  });

  it('keeps light theme text readable on panels', () => {
    const tokens = themeDefinitions.light.tokens;
    expect(contrastRatio(tokens.text, tokens.panelBg)).toBeGreaterThan(7);
    expect(contrastRatio(tokens.textMuted, tokens.panelBg)).toBeGreaterThan(7);
    expect(contrastRatio(tokens.textSubtle, tokens.panelBg)).toBeGreaterThan(5);
  });

  it('falls back to industrial dark for invalid stored values', () => {
    expect(normalizeTheme('soft-dark')).toBe('soft-dark');
    expect(normalizeTheme('not-a-theme')).toBe('industrial-dark');
    expect(readStoredTheme({ getItem: () => 'light' })).toBe('light');
    expect(readStoredTheme({ getItem: () => 'broken' })).toBe('industrial-dark');
  });

  it('persists and applies the selected theme', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value)
    };
    const root = { dataset: {} as Record<string, string> };

    persistTheme('light', storage);
    applyTheme('light', root);

    expect(values.get(themeStorageKey)).toBe('light');
    expect(readStoredTheme(storage)).toBe('light');
    expect(root.dataset.theme).toBe('light');
  });
});

function luminance(color: string): number {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex) {
    const value = Number.parseInt(hex[1], 16);
    const red = (value >> 16) & 255;
    const green = (value >> 8) & 255;
    const blue = value & 255;
    return red * 0.2126 + green * 0.7152 + blue * 0.0722;
  }
  const rgba = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(color);
  if (rgba) {
    return Number(rgba[1]) * 0.2126 + Number(rgba[2]) * 0.7152 + Number(rgba[3]) * 0.0722;
  }
  return 0;
}

function contrastRatio(foreground: string, background: string): number {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const high = Math.max(foregroundLuminance, backgroundLuminance);
  const low = Math.min(foregroundLuminance, backgroundLuminance);
  return (high + 0.05) / (low + 0.05);
}

function relativeLuminance(color: string): number {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  const rgb = hex
    ? [
        (Number.parseInt(hex[1], 16) >> 16) & 255,
        (Number.parseInt(hex[1], 16) >> 8) & 255,
        Number.parseInt(hex[1], 16) & 255
      ]
    : [0, 0, 0];
  const [red, green, blue] = rgb.map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}
