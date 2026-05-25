import { describe, expect, it } from 'vitest';
import { elementCaptionText, isCaptionVisibleByDefault, shouldShowAuthoringOverlay, shouldShowElementBindingBadge, shouldShowElementCaption } from './hmiDisplay';
import type { HmiElement } from './types';

function element(kind: HmiElement['kind'], patch: Partial<HmiElement> = {}): HmiElement {
  return { id: kind, kind, x: 0, y: 0, width: 100, height: 60, label: 'Internal Name', ...patch };
}

describe('HMI display policy', () => {
  it('hides process equipment captions by default', () => {
    expect(isCaptionVisibleByDefault('pump')).toBe(false);
    expect(isCaptionVisibleByDefault('tank')).toBe(false);
    expect(isCaptionVisibleByDefault('valve')).toBe(false);
    expect(isCaptionVisibleByDefault('motor')).toBe(false);
    expect(isCaptionVisibleByDefault('pipe')).toBe(false);
    expect(shouldShowElementCaption(element('pump'))).toBe(false);
  });

  it('keeps functional text objects readable by default', () => {
    expect(isCaptionVisibleByDefault('button')).toBe(true);
    expect(isCaptionVisibleByDefault('number')).toBe(true);
    expect(isCaptionVisibleByDefault('alarmView')).toBe(true);
    expect(shouldShowElementCaption(element('button'))).toBe(true);
  });

  it('allows explicit caption and authoring badge overrides', () => {
    expect(shouldShowElementCaption(element('pump', { showCaption: true }))).toBe(true);
    expect(elementCaptionText(element('pump', { caption: 'P-101' }))).toBe('P-101');
    expect(shouldShowElementBindingBadge(element('pump'))).toBe(true);
    expect(shouldShowElementBindingBadge(element('pump', { showBindingBadge: false }))).toBe(false);
  });

  it('shows authoring overlays only in editor with Alt or toolbar toggle', () => {
    expect(shouldShowAuthoringOverlay('editor', false, false)).toBe(false);
    expect(shouldShowAuthoringOverlay('editor', true, false)).toBe(true);
    expect(shouldShowAuthoringOverlay('editor', false, true)).toBe(true);
    expect(shouldShowAuthoringOverlay('runtime', true, true)).toBe(false);
  });
});
