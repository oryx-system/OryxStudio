import type { BindingRef, BindingRole, DirectAddressBinding, DriverConnection, ElementBindings, HmiElement, HmiScreen, StudioProject, StudioTag, TagDataFormat, TagType, WordOrder } from './types';
import { defaultDataFormat, validateAddress } from './address';

export const directAddressTagPrefix = '@direct';

export function isDirectAddressBinding(ref: BindingRef | undefined): ref is DirectAddressBinding {
  return Boolean(ref && typeof ref === 'object' && ref.kind === 'directAddress');
}

export function bindingRefToTagName(ref: BindingRef | undefined): string | undefined {
  if (!ref) return undefined;
  if (typeof ref === 'string') return ref;
  if (ref.kind === 'tag') return ref.tagName;
  return directAddressTagName(ref);
}

export function directAddressTagName(binding: DirectAddressBinding): string {
  const format = binding.dataFormat ?? defaultDataFormat(binding.dataType);
  const order = binding.wordOrder ?? 'low-high';
  return `${directAddressTagPrefix}:${binding.connectionId}:${binding.address.trim().toUpperCase()}:${format}:${order}`;
}

export function bindingRefLabel(ref: BindingRef | undefined, connections: DriverConnection[] = []): string {
  if (!ref) return '';
  if (typeof ref === 'string') return ref;
  if (ref.kind === 'tag') return ref.tagName;
  const connection = connections.find((item) => item.id === ref.connectionId);
  return ref.label?.trim() || `${connection?.name ?? ref.connectionId} / ${ref.address} / ${ref.dataFormat ?? ref.dataType}`;
}

export function bindingForRole(bindings: ElementBindings | undefined, role: BindingRole): BindingRef | undefined {
  if (!bindings) return undefined;
  switch (role) {
    case 'value':
      return bindings.valueRef ?? bindings.valueTag;
    case 'write':
      return bindings.writeRef ?? bindings.writeTag;
    case 'state':
      return bindings.stateRef ?? bindings.stateTag;
    case 'text':
      return bindings.textRef ?? bindings.textTag;
    case 'color':
      return bindings.colorRef ?? bindings.colorTag;
    case 'image':
      return bindings.imageRef ?? bindings.imageTag;
    case 'alarm':
      return bindings.alarmRef ?? bindings.alarmTag;
    case 'quality':
      return bindings.qualityRef ?? bindings.alarmRef ?? bindings.alarmTag;
    default:
      return undefined;
  }
}

export function tagNameForRole(element: HmiElement, role: BindingRole): string | undefined {
  return bindingRefToTagName(bindingForRole(element.bindings, role)) ?? (role === 'value' || role === 'state' ? element.tagName : undefined);
}

export function setBindingForRole(bindings: ElementBindings | undefined, role: BindingRole, ref: BindingRef | undefined): ElementBindings {
  const next: ElementBindings = { ...(bindings ?? {}) };
  const legacyName = bindingRefToLegacyTagName(ref);
  const refValue = ref && (typeof ref === 'string' ? { kind: 'tag' as const, tagName: ref } : ref);
  switch (role) {
    case 'value':
      next.valueRef = refValue;
      next.valueTag = legacyName;
      break;
    case 'write':
      next.writeRef = refValue;
      next.writeTag = legacyName;
      break;
    case 'state':
      next.stateRef = refValue;
      next.stateTag = legacyName;
      break;
    case 'text':
      next.textRef = refValue;
      next.textTag = legacyName;
      break;
    case 'color':
      next.colorRef = refValue;
      next.colorTag = legacyName;
      break;
    case 'image':
      next.imageRef = refValue;
      next.imageTag = legacyName;
      break;
    case 'alarm':
      next.alarmRef = refValue;
      next.alarmTag = legacyName;
      break;
    case 'quality':
      next.qualityRef = refValue;
      break;
  }
  return next;
}

export function directBindingFromInput(input: {
  connectionId: string;
  address: string;
  dataType?: TagType;
  dataFormat?: TagDataFormat;
  wordOrder?: WordOrder;
  writable?: boolean;
  scale?: number;
  offset?: number;
  label?: string;
}): DirectAddressBinding {
  return {
    kind: 'directAddress',
    connectionId: input.connectionId,
    address: input.address.trim().toUpperCase(),
    dataType: input.dataType ?? inferType(input.dataFormat),
    dataFormat: input.dataFormat,
    wordOrder: input.wordOrder ?? 'low-high',
    writable: Boolean(input.writable),
    scale: input.scale,
    offset: input.offset,
    label: input.label
  };
}

export function collectDirectAddressBindings(project: StudioProject): DirectAddressBinding[] {
  const bindings: DirectAddressBinding[] = [];
  for (const screen of project.screens) collectDirectBindingsFromScreen(screen, bindings);
  return uniqueDirectBindings(bindings);
}

export function collectDirectBindingsFromScreen(screen: HmiScreen, out: DirectAddressBinding[] = []): DirectAddressBinding[] {
  for (const element of screen.elements) {
    collectDirectBindingsFromElement(element, out);
  }
  return uniqueDirectBindings(out);
}

export function collectDirectBindingsFromElement(element: HmiElement, out: DirectAddressBinding[] = []): DirectAddressBinding[] {
  for (const ref of Object.values(element.bindings ?? {})) {
    if (isDirectAddressBinding(ref)) out.push(ref);
  }
  for (const rule of element.rules ?? []) {
    for (const condition of rule.conditions) if (isDirectAddressBinding(condition.tagRef)) out.push(condition.tagRef);
    for (const effect of rule.effects) if (isDirectAddressBinding(effect.tagRef)) out.push(effect.tagRef);
    for (const action of rule.actions) if (isDirectAddressBinding(action.tagRef)) out.push(action.tagRef);
  }
  return uniqueDirectBindings(out);
}

export function directBindingToTag(binding: DirectAddressBinding, connection?: DriverConnection): StudioTag {
  const type = binding.dataType ?? inferType(binding.dataFormat);
  const dataFormat = binding.dataFormat ?? defaultDataFormat(type);
  const validation = validateAddress(binding.address, connection?.preset, type, dataFormat);
  const tagName = directAddressTagName(binding);
  return {
    id: `direct-${hashString(tagName)}`,
    name: tagName,
    type,
    dataFormat,
    wordOrder: binding.wordOrder ?? 'low-high',
    connectionId: binding.connectionId,
    address: connection?.preset === 'ls-xgk-xgt-tcp' ? binding.address : (validation.normalized ?? binding.address),
    scanCycleMs: Number(connection?.scanCycleMs ?? 500),
    readable: true,
    writable: Boolean(binding.writable),
    initialValue: 0,
    value: 0,
    quality: 'stale',
    diagnostic: 'Direct address binding scan target.',
    virtualTag: true,
    systemTag: true,
    unit: '',
    min: -999999,
    max: 999999,
    simulator: 'manual',
    updatedAt: Date.now()
  };
}

export function withDirectAddressTags(project: StudioProject): StudioProject {
  const directTags = collectDirectAddressBindings(project).map((binding) => directBindingToTag(binding, project.connections.find((connection) => connection.id === binding.connectionId)));
  if (directTags.length === 0) return project;
  const directNames = new Set(directTags.map((tag) => tag.name));
  const baseTags = project.tags.filter((tag) => !directNames.has(tag.name));
  const existingByName = new Map(project.tags.map((tag) => [tag.name, tag]));
  const mergedDirectTags = directTags.map((tag) => ({ ...tag, ...(existingByName.get(tag.name) ? pickLiveFields(existingByName.get(tag.name)!, tag) : {}) }));
  return { ...project, tags: [...baseTags, ...mergedDirectTags] };
}

function bindingRefToLegacyTagName(ref: BindingRef | undefined): string | undefined {
  if (!ref) return undefined;
  if (typeof ref === 'string') return ref;
  if (ref.kind === 'tag') return ref.tagName;
  return directAddressTagName(ref);
}

function inferType(dataFormat?: TagDataFormat): TagType {
  if (dataFormat === 'bool') return 'boolean';
  if (dataFormat === 'string') return 'string';
  return 'number';
}

function uniqueDirectBindings(bindings: DirectAddressBinding[]): DirectAddressBinding[] {
  const seen = new Set<string>();
  return bindings.filter((binding) => {
    const key = directAddressTagName(binding);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function pickLiveFields(existing: StudioTag, fallback: StudioTag): Partial<StudioTag> {
  return {
    ...fallback,
    value: existing.value,
    quality: existing.quality,
    diagnostic: existing.diagnostic,
    updatedAt: existing.updatedAt
  };
}

function hashString(value: string): string {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = ((hash << 5) - hash + value.charCodeAt(index)) | 0;
  return Math.abs(hash).toString(36);
}
