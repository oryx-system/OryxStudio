import type {
  DirectAddressBinding,
  HmiElement,
  HmiEventType,
  HmiScreen,
  ScriptDefinition,
  ScriptExecutionResult,
  ScriptObjectPatch,
  ScriptTagWrite,
  StudioTag
} from './types';
import { directAddressTagName } from './bindingRefs';

type AsyncFunctionConstructor = new (...args: string[]) => (...args: unknown[]) => Promise<unknown>;

export interface ScriptExecutionContext {
  script: ScriptDefinition;
  event: HmiEventType | 'manual';
  element: HmiElement;
  screen: HmiScreen;
  screens: HmiScreen[];
  tags: StudioTag[];
  now?: number;
}

export function validateScriptCode(code: string): string[] {
  const issues: string[] = [];
  if (!code.trim()) issues.push('Script code is empty.');
  if (code.length > 8000) issues.push('Script code is limited to 8,000 characters.');
  const forbidden = [
    ['eval', /\beval\b/],
    ['Function', /\bFunction\b/],
    ['constructor', /\bconstructor\b/],
    ['window', /\bwindow\b/],
    ['document', /\bdocument\b/],
    ['globalThis', /\bglobalThis\b/],
    ['process', /\bprocess\b/],
    ['require', /\brequire\b/],
    ['import', /\bimport\s*(?:\(|[{\w*])/],
    ['fetch', /\bfetch\b/],
    ['XMLHttpRequest', /\bXMLHttpRequest\b/],
    ['WebSocket', /\bWebSocket\b/],
    ['Worker', /\b(?:Worker|SharedWorker)\b/],
    ['localStorage', /\blocalStorage\b/],
    ['sessionStorage', /\bsessionStorage\b/],
    ['indexedDB', /\bindexedDB\b/],
    ['setTimeout', /\bsetTimeout\b/],
    ['setInterval', /\bsetInterval\b/],
    ['for/while/do loop', /\b(?:for|while|do)\b/]
  ] as const;
  for (const [label, pattern] of forbidden) {
    if (pattern.test(code)) issues.push(`${label} is not allowed in Oryx Script v1.`);
  }
  return issues;
}

export async function executeOryxScript(context: ScriptExecutionContext): Promise<ScriptExecutionResult> {
  const startedAt = Date.now();
  const writes: ScriptTagWrite[] = [];
  const patches: ScriptObjectPatch[] = [];
  const auditMessages: string[] = [];
  let navigation: ScriptExecutionResult['navigation'];

  const validation = validateScriptCode(context.script.code);
  if (validation.length) return failedResult(context.script.id, startedAt, validation.join(' '), writes, patches, auditMessages);
  if (!context.script.enabled) return failedResult(context.script.id, startedAt, 'Script is disabled.', writes, patches, auditMessages);

  const tagMap = new Map(context.tags.map((tag) => [tag.name, tag]));
  const screenByIdOrName = new Map<string, HmiScreen>();
  for (const screen of context.screens) {
    screenByIdOrName.set(screen.id, screen);
    screenByIdOrName.set(screen.name, screen);
  }

  const setPatch = (elementId: string, patch: ScriptObjectPatch['patch']) => {
    if (!context.screen.elements.some((element) => element.id === elementId)) throw new Error(`Unknown object: ${elementId}`);
    patches.push({ elementId, patch });
  };

  const api = Object.freeze({
    tags: Object.freeze({
      read: (name: string) => {
        const tag = tagMap.get(name);
        if (!tag) throw new Error(`Unknown tag: ${name}`);
        return tag.value;
      },
      quality: (name: string) => {
        const tag = tagMap.get(name);
        if (!tag) throw new Error(`Unknown tag: ${name}`);
        return tag.quality;
      },
      write: async (name: string, value: number | string | boolean, options?: { requireSignature?: boolean; reason?: string }) => {
        const tag = tagMap.get(name);
        if (!tag) throw new Error(`Unknown tag: ${name}`);
        if (!tag.writable) throw new Error(`Read-only tag: ${name}`);
        writes.push({ tagName: name, value: typeof value === 'boolean' ? Number(value) : value, requireSignature: options?.requireSignature, reason: options?.reason });
        return true;
      }
    }),
    plc: Object.freeze({
      read: (binding: DirectAddressBinding) => {
        const tag = tagMap.get(directAddressTagName(binding));
        if (!tag) throw new Error(`Unknown direct address: ${binding.connectionId}/${binding.address}`);
        return tag.value;
      },
      quality: (binding: DirectAddressBinding) => {
        const tag = tagMap.get(directAddressTagName(binding));
        if (!tag) throw new Error(`Unknown direct address: ${binding.connectionId}/${binding.address}`);
        return tag.quality;
      },
      write: async (binding: DirectAddressBinding, value: number | string | boolean, options?: { requireSignature?: boolean; reason?: string }) => {
        const tagName = directAddressTagName(binding);
        const tag = tagMap.get(tagName);
        if (!tag) throw new Error(`Unknown direct address: ${binding.connectionId}/${binding.address}`);
        if (!tag.writable) throw new Error(`Read-only direct address: ${binding.connectionId}/${binding.address}`);
        writes.push({ tagName, value: typeof value === 'boolean' ? Number(value) : value, requireSignature: options?.requireSignature, reason: options?.reason });
        return true;
      }
    }),
    screen: Object.freeze({
      open: (target: string) => {
        const screen = screenByIdOrName.get(target);
        if (!screen) throw new Error(`Unknown screen: ${target}`);
        navigation = { targetScreenId: screen.id };
      },
      setColor: (elementId: string, color: string) => setPatch(elementId, { color }),
      setText: (elementId: string, label: string) => setPatch(elementId, { label }),
      setVisible: (elementId: string, visible: boolean) => setPatch(elementId, { hidden: !visible }),
      move: (elementId: string, x: number, y: number) => setPatch(elementId, { x: Number(x), y: Number(y) }),
      rotate: (elementId: string, rotation: number) => setPatch(elementId, { rotation: Number(rotation) }),
      flip: (elementId: string, axis: 'horizontal' | 'vertical') => setPatch(elementId, axis === 'horizontal' ? { flipX: true } : { flipY: true })
    }),
    object: Object.freeze({
      id: context.element.id,
      kind: context.element.kind,
      label: context.element.label,
      setColor: (color: string) => setPatch(context.element.id, { color }),
      setText: (label: string) => setPatch(context.element.id, { label }),
      setVisible: (visible: boolean) => setPatch(context.element.id, { hidden: !visible }),
      move: (x: number, y: number) => setPatch(context.element.id, { x: Number(x), y: Number(y) }),
      rotate: (rotation: number) => setPatch(context.element.id, { rotation: Number(rotation) }),
      flip: (axis: 'horizontal' | 'vertical') => setPatch(context.element.id, axis === 'horizontal' ? { flipX: true } : { flipY: true })
    }),
    audit: Object.freeze({
      log: (message: string) => auditMessages.push(String(message).slice(0, 500))
    }),
    runtime: Object.freeze({
      now: context.now ?? Date.now(),
      event: context.event,
      screenId: context.screen.id,
      screenName: context.screen.name
    })
  });

  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as AsyncFunctionConstructor;
    const fn = new AsyncFunction('tags', 'plc', 'screen', 'object', 'audit', 'runtime', '"use strict";\n' + context.script.code);
    await withTimeout(
      fn(api.tags, api.plc, api.screen, api.object, api.audit, api.runtime),
      Math.max(50, Math.min(1000, context.script.timeoutMs || 250)),
      context.script.name
    );
    return { ok: true, scriptId: context.script.id, durationMs: Date.now() - startedAt, writes, patches, navigation, auditMessages };
  } catch (error) {
    return failedResult(context.script.id, startedAt, error instanceof Error ? error.message : String(error), writes, patches, auditMessages);
  }
}

function failedResult(scriptId: string, startedAt: number, error: string, writes: ScriptTagWrite[], patches: ScriptObjectPatch[], auditMessages: string[]): ScriptExecutionResult {
  return { ok: false, scriptId, durationMs: Date.now() - startedAt, writes, patches, auditMessages, error };
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, scriptName: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${scriptName} script timed out after ${timeoutMs} ms.`)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
