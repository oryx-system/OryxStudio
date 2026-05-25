import type { ElementKind, HmiElement } from './types';

const captionVisibleByDefault = new Set<ElementKind>([
  'text',
  'string',
  'number',
  'input',
  'button',
  'switch',
  'pageLink',
  'lamp',
  'gauge',
  'trend',
  'alarmView',
  'historyTable',
  'tagWatch',
  'slide',
  'popupWindow'
]);

export function isCaptionVisibleByDefault(kind: ElementKind): boolean {
  return captionVisibleByDefault.has(kind);
}

export function shouldShowElementCaption(element: HmiElement): boolean {
  return element.showCaption ?? isCaptionVisibleByDefault(element.kind);
}

export function elementCaptionText(element: HmiElement): string {
  return element.caption?.trim() || element.label;
}

export function shouldShowElementBindingBadge(element: HmiElement): boolean {
  return element.showBindingBadge !== false;
}

export function shouldShowAuthoringOverlay(mode: 'editor' | 'runtime', toggled: boolean, altPressed: boolean): boolean {
  return mode === 'editor' && (toggled || altPressed);
}
