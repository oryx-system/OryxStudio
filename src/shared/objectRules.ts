import type {
  ElementActionIntent,
  ElementCondition,
  ElementEffect,
  HmiElement,
  HmiEventType,
  ResolvedElementState,
  StudioTag,
  ValidationIssue
} from './types';
import { bindingRefToTagName, tagNameForRole } from './bindingRefs';

export function resolveElementState(element: HmiElement, tags: StudioTag[], now = Date.now()): ResolvedElementState {
  const state: ResolvedElementState = {
    visible: !element.hidden,
    enabled: !element.locked,
    opacity: 1,
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
    rotation: element.rotation ?? 0,
    fillColor: element.color,
    strokeColor: undefined,
    textColor: undefined,
    invert: false
  };

  for (const rule of element.rules ?? []) {
    if (!rule.enabled || !ruleMatches(rule.conditions, rule.logic, tags)) continue;
    for (const effect of rule.effects.filter((item) => item.enabled)) applyEffect(state, effect, element, tags, now);
  }

  return state;
}

export function getElementActionIntents(element: HmiElement, tags: StudioTag[], event: HmiEventType): ElementActionIntent[] {
  const intents: ElementActionIntent[] = [];
  for (const rule of element.rules ?? []) {
    if (!rule.enabled || !ruleMatches(rule.conditions, rule.logic, tags, event)) continue;
    for (const action of rule.actions.filter((item) => item.enabled)) {
      if (action.type === 'script') {
        intents.push({
          type: action.type,
          script: action.script,
          requireSignature: action.requireSignature ?? element.security?.requireSignature
        });
        continue;
      }
      intents.push({
        type: action.type,
        tagName: bindingRefToTagName(action.tagRef) ?? action.tagName ?? tagNameForRole(element, 'write') ?? element.tagName,
        value: action.value,
        targetScreenId: action.targetScreenId,
        requireSignature: action.requireSignature ?? element.security?.requireSignature
      });
    }
  }

  const defaultWriteTag = tagNameForRole(element, 'write') ?? element.tagName;
  if (intents.length === 0 && ['button', 'switch'].includes(element.kind) && defaultWriteTag) {
    const tag = tagByName(tags, defaultWriteTag);
    const next = tag?.type === 'boolean' ? Number(!tag.value) : element.setValue ?? 1;
    intents.push({ type: 'tagWrite', tagName: defaultWriteTag, value: next, requireSignature: element.security?.requireSignature });
  }

  if (intents.length === 0 && element.kind === 'pageLink' && element.targetScreenId) {
    intents.push({ type: 'screenNavigate', targetScreenId: element.targetScreenId });
  }

  return intents;
}

export function validateElementRules(element: HmiElement, tagNames: Set<string>, screenName: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const rule of element.rules ?? []) {
    if (rule.conditions.length > 8) issues.push({ severity: 'warning', source: screenName, message: `${element.label} rule "${rule.name}" has more than 8 conditions.` });
    for (const condition of rule.conditions) {
      const tagName = bindingRefToTagName(condition.tagRef) ?? condition.tagName;
      if (tagName && !tagNames.has(tagName)) issues.push({ severity: 'error', source: screenName, message: `${element.label} condition references missing tag ${tagName}.` });
    }
    for (const effect of rule.effects) {
      const tagName = bindingRefToTagName(effect.tagRef) ?? effect.tagName;
      if (tagName && !tagNames.has(tagName)) issues.push({ severity: 'error', source: screenName, message: `${element.label} effect references missing tag ${tagName}.` });
    }
    for (const action of rule.actions) {
      const tagName = bindingRefToTagName(action.tagRef) ?? action.tagName;
      if (tagName && !tagNames.has(tagName)) issues.push({ severity: 'error', source: screenName, message: `${element.label} action references missing tag ${tagName}.` });
      if (action.type === 'script' && !action.script?.trim()) issues.push({ severity: 'warning', source: screenName, message: `${element.label} script action has no script selected.` });
    }
  }
  return issues;
}

function ruleMatches(conditions: ElementCondition[], logic: 'AND' | 'OR', tags: StudioTag[], event?: HmiEventType): boolean {
  if (conditions.length === 0) return true;
  const results = conditions.map((condition) => conditionMatches(condition, tags, event));
  return logic === 'OR' ? results.some(Boolean) : results.every(Boolean);
}

function conditionMatches(condition: ElementCondition, tags: StudioTag[], event?: HmiEventType): boolean {
  if (condition.type === 'always') return true;
  if (condition.type === 'event') return condition.event === event;
  if (condition.type === 'schedule') return true;
  const tag = tagByName(tags, bindingRefToTagName(condition.tagRef) ?? condition.tagName);
  if (!tag) return false;
  if (condition.type === 'bit') {
    const active = Boolean(Number(tag.value));
    if (condition.bitMode === 'off') return !active;
    return active;
  }
  if (condition.type === 'word') {
    const left = toNumber(tag.value);
    const right = toNumber(condition.value);
    const second = toNumber(condition.secondValue);
    if (condition.operator === '>=') return left >= right;
    if (condition.operator === '<') return left < right;
    if (condition.operator === '<=') return left <= right;
    if (condition.operator === '=') return left === right;
    if (condition.operator === '!=') return left !== right;
    if (condition.operator === 'between') return left >= right && left <= second;
    return left > right;
  }
  const left = String(tag.value);
  const right = String(condition.value ?? '');
  if (condition.operator === 'notEquals') return left !== right;
  if (condition.operator === 'contains') return left.includes(right);
  if (condition.operator === 'startsWith') return left.startsWith(right);
  if (condition.operator === 'endsWith') return left.endsWith(right);
  return left === right;
}

function applyEffect(state: ResolvedElementState, effect: ElementEffect, element: HmiElement, tags: StudioTag[], now: number): void {
  const value = effectValue(effect, tags);
  if (effect.type === 'visibility') state.visible = Boolean(value);
  if (effect.type === 'enabled') state.enabled = Boolean(value);
  if (effect.type === 'blink') state.opacity = blinkOn(effect.periodMs ?? 700, now) ? 1 : 0.28;
  if (effect.type === 'invert') state.invert = Boolean(value ?? true);
  if (effect.type === 'fillColor') state.fillColor = effect.color ?? String(value ?? element.color ?? '#35d0ba');
  if (effect.type === 'strokeColor') state.strokeColor = effect.color ?? String(value ?? '#8ea2b4');
  if (effect.type === 'textColor') state.textColor = effect.color ?? String(value ?? '#f5f8fb');
  if (effect.type === 'moveX') state.x = resolveNumericEffect(effect, tags, element.x);
  if (effect.type === 'moveY') state.y = resolveNumericEffect(effect, tags, element.y);
  if (effect.type === 'width') state.width = Math.max(4, resolveNumericEffect(effect, tags, element.width));
  if (effect.type === 'height') state.height = Math.max(4, resolveNumericEffect(effect, tags, element.height));
  if (effect.type === 'rotate') state.rotation = resolveRotation(effect, tags, now);
  if (effect.type === 'slideFrame') state.slideFrame = Math.max(0, Math.round(resolveNumericEffect(effect, tags, 0)));
  if (effect.type === 'trackMove' && effect.points?.length) {
    const index = Math.abs(Math.floor(now / Math.max(100, effect.periodMs ?? 500))) % effect.points.length;
    const point = effect.points[index];
    state.x = effect.coordinateMode === 'relative' ? element.x + point.x : point.x;
    state.y = effect.coordinateMode === 'relative' ? element.y + point.y : point.y;
  }
}

function effectValue(effect: ElementEffect, tags: StudioTag[]) {
  const tagName = bindingRefToTagName(effect.tagRef) ?? effect.tagName;
  return tagName ? tagByName(tags, tagName)?.value : effect.value;
}

function resolveNumericEffect(effect: ElementEffect, tags: StudioTag[], fallback: number): number {
  const raw = effectValue(effect, tags);
  const numeric = toNumber(raw, fallback);
  if (!effect.scale) return numeric;
  const { inputMin, inputMax, outputMin, outputMax } = effect.scale;
  if (inputMax === inputMin) return outputMin;
  const ratio = Math.max(0, Math.min(1, (numeric - inputMin) / (inputMax - inputMin)));
  return outputMin + ratio * (outputMax - outputMin);
}

function resolveRotation(effect: ElementEffect, tags: StudioTag[], now: number): number {
  if (bindingRefToTagName(effect.tagRef) ?? effect.tagName) return resolveNumericEffect(effect, tags, 0);
  const start = toNumber(effect.value, 0);
  const end = toNumber(effect.secondValue, 359);
  const period = Math.max(100, effect.periodMs ?? 1000);
  const ratio = (now % period) / period;
  if (effect.cycleMode === 'end-begin') return end - (end - start) * ratio;
  if (effect.cycleMode === 'ping-pong' || effect.cycleMode === 'reverse-ping-pong') {
    const ping = ratio < 0.5 ? ratio * 2 : 2 - ratio * 2;
    return start + (end - start) * ping;
  }
  return start + (end - start) * ratio;
}

function blinkOn(periodMs: number, now: number): boolean {
  return Math.floor(now / Math.max(100, periodMs)) % 2 === 0;
}

function tagByName(tags: StudioTag[], name?: string): StudioTag | undefined {
  return name ? tags.find((tag) => tag.name === name) : undefined;
}

function toNumber(value: unknown, fallback = 0): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}
