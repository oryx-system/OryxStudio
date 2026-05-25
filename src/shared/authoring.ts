import type {
  AnimationPreset,
  BindingRef,
  BindingRole,
  BulkPropertyPatch,
  ElementAction,
  ElementBindings,
  ElementEffect,
  ElementKind,
  ElementRule,
  EditorPreference,
  HmiElement,
  ObjectSnapGuide,
  StudioTag,
  SymbolWizardRequest,
  TagDropSuggestion
} from './types';
import { bindingForRole, bindingRefToTagName, setBindingForRole } from './bindingRefs';
import { isCaptionVisibleByDefault } from './hmiDisplay';

export const defaultEditorPreference: EditorPreference = {
  snapGrid: 16,
  objectSnap: true,
  smartGuides: true,
  showRulers: true,
  defaultTagDrop: 'suggest'
};

export const animationPresets: AnimationPreset[] = [
  {
    id: 'pump-run',
    name: '펌프 운전 회전',
    category: 'animation',
    description: 'RUN 태그가 ON이면 펌프/회전기를 회전시키고 운전색으로 강조합니다.',
    targetKinds: ['pump', 'motor', 'rotatingIndicator', 'centrifugalPump', 'verticalPump', 'compressor', 'blower', 'fan', 'conveyor', 'robotArm'],
    createRule: 'pump-run'
  },
  {
    id: 'valve-open',
    name: '밸브 열림 색상',
    category: 'animation',
    description: 'OPEN 태그가 ON이면 밸브를 열림 색상으로 표시합니다.',
    targetKinds: ['valve', 'switch', 'actuator'],
    createRule: 'valve-open'
  },
  {
    id: 'tank-level',
    name: '탱크 수위',
    category: 'animation',
    description: '아날로그 수위 태그를 탱크 fill 또는 값 색상에 연결합니다.',
    targetKinds: ['tank', 'gauge', 'mixer', 'reactor', 'silo', 'separator', 'flowMeter'],
    createRule: 'tank-level'
  },
  {
    id: 'lamp-blink',
    name: '램프 점멸',
    category: 'animation',
    description: '상태/알람 태그가 ON이면 램프를 점멸합니다.',
    targetKinds: ['lamp'],
    createRule: 'lamp-blink'
  },
  {
    id: 'pipe-flow',
    name: '배관 유동',
    category: 'animation',
    description: 'FLOW/RUN 태그가 ON이면 배관 유동감을 표시합니다.',
    targetKinds: ['pipe'],
    createRule: 'pipe-flow'
  },
  {
    id: 'alarm-color',
    name: '고/저 알람 색상',
    category: 'animation',
    description: '임계값 이상이면 오브젝트 색상을 경고색으로 바꿉니다.',
    targetKinds: ['number', 'gauge', 'tank'],
    createRule: 'alarm-color'
  },
  {
    id: 'number-threshold',
    name: '숫자 임계값 색상',
    category: 'animation',
    description: '숫자 표시가 기준값을 넘으면 문자 색상을 바꿉니다.',
    targetKinds: ['number', 'string'],
    createRule: 'number-threshold'
  }
];

export function suggestObjectsForTags(tags: StudioTag[]): TagDropSuggestion[] {
  if (tags.length === 0) return [];
  const names = tags.map((tag) => tag.name);
  const joined = names.join(' ').toUpperCase();
  const primary = tags[0];
  const suggestions: TagDropSuggestion[] = [];

  if (hasAny(joined, ['PUMP', 'MOTOR', '.RUN', '_RUN', 'CURRENT'])) {
    const run = pickTag(tags, ['RUN', 'RUNNING', 'STATE']) ?? primary;
    const cmd = pickTag(tags, ['CMD', 'START', 'STOP']) ?? run;
    const current = pickTag(tags, ['CURRENT', 'AMP', 'A']);
    suggestions.push({
      id: 'suggest-pump',
      label: '펌프 심볼',
      kind: 'pump',
      width: 280,
      height: 190,
      confidence: 0.96,
      tagNames: compact([run.name, cmd.name, current?.name]),
      bindings: { stateTag: run.name, valueTag: current?.name, writeTag: cmd.name },
      reason: 'RUN/CMD/CURRENT 계열 태그가 감지되었습니다.'
    });
  }

  if (hasAny(joined, ['TANK', 'LEVEL', 'LVL'])) {
    const level = pickTag(tags, ['LEVEL', 'LVL']) ?? primary;
    suggestions.push({
      id: 'suggest-tank',
      label: '탱크 수위',
      kind: 'tank',
      width: 250,
      height: 430,
      confidence: 0.94,
      tagNames: [level.name],
      bindings: { valueTag: level.name },
      reason: 'LEVEL 계열 아날로그 태그가 감지되었습니다.'
    });
  }

  if (hasAny(joined, ['VALVE', 'OPEN', 'MV', 'XV'])) {
    const state = pickTag(tags, ['OPEN', 'STATE', 'RUN']) ?? primary;
    suggestions.push({
      id: 'suggest-valve',
      label: '밸브',
      kind: 'valve',
      width: 190,
      height: 140,
      confidence: 0.9,
      tagNames: [state.name],
      bindings: { stateTag: state.name, writeTag: state.writable ? state.name : undefined },
      reason: '밸브/OPEN 상태 태그가 감지되었습니다.'
    });
  }

  if (primary.type === 'boolean') {
    suggestions.push({
      id: 'suggest-lamp',
      label: '상태 램프',
      kind: 'lamp',
      width: 150,
      height: 58,
      confidence: 0.82,
      tagNames: [primary.name],
      bindings: { stateTag: primary.name, valueTag: primary.name },
      reason: 'BOOL 태그는 램프/스위치 상태 표시에 적합합니다.'
    });
  } else {
    suggestions.push({
      id: 'suggest-number',
      label: '숫자 표시',
      kind: primary.dataFormat === 'real32' ? 'gauge' : 'number',
      width: primary.dataFormat === 'real32' ? 190 : 180,
      height: primary.dataFormat === 'real32' ? 150 : 76,
      confidence: 0.8,
      tagNames: [primary.name],
      bindings: { valueTag: primary.name },
      reason: '아날로그/워드 태그는 숫자 표시 또는 게이지에 적합합니다.'
    });
  }

  return uniqueSuggestions(suggestions).sort((a, b) => b.confidence - a.confidence);
}

export function applyAnimationPreset(element: HmiElement, presetId: string, tagRef?: BindingRef): HmiElement {
  const preset = animationPresets.find((item) => item.id === presetId);
  if (!preset) return element;
  const tag = tagRef ?? bindingForRole(element.bindings, 'state') ?? bindingForRole(element.bindings, 'value') ?? element.tagName;
  const tagName = bindingRefToTagName(tag);
  const rule = createPresetRule(preset, tag, element.kind);
  return {
    ...element,
    tagName: element.tagName ?? tagName,
    bindings: tag ? ensureRoleBindings(element.bindings, tag) : element.bindings,
    rules: [rule, ...(element.rules ?? []).filter((item) => item.id !== rule.id)]
  };
}

export function createPresetRule(preset: AnimationPreset, tagRef: BindingRef | undefined, kind: ElementKind): ElementRule {
  const effects: ElementEffect[] = [];
  const actions: ElementAction[] = [];
  const tagName = bindingRefToTagName(tagRef);
  const refPatch = typeof tagRef === 'object' ? { tagRef } : {};
  const conditionType = tagName ? (preset.createRule === 'alarm-color' || preset.createRule === 'number-threshold' || preset.createRule === 'tank-level' ? 'word' : 'bit') : 'always';
  const conditions = conditionType === 'always'
    ? [{ id: `${preset.id}-always`, type: 'always' as const }]
    : conditionType === 'word'
      ? [{ id: `${preset.id}-word`, type: 'word' as const, tagName, ...refPatch, operator: preset.createRule === 'tank-level' ? '>=' as const : '>' as const, value: preset.createRule === 'tank-level' ? 0 : 80 }]
      : [{ id: `${preset.id}-bit`, type: 'bit' as const, tagName, ...refPatch, bitMode: 'on' as const }];

  if (preset.createRule === 'pump-run') {
    effects.push(effect('rotate', { value: 0, secondValue: 359, periodMs: 900, cycleMode: 'begin-end' }));
    effects.push(effect('fillColor', { color: '#5bc879' }));
  }
  if (preset.createRule === 'valve-open') effects.push(effect('fillColor', { color: '#6ccf63' }));
  if (preset.createRule === 'tank-level') {
    effects.push(effect(kind === 'tank' ? 'height' : 'fillColor', kind === 'tank' ? { tagName, ...refPatch, scale: { inputMin: 0, inputMax: 100, outputMin: 24, outputMax: 430 } } : { color: '#5ba7ff' }));
  }
  if (preset.createRule === 'lamp-blink') {
    effects.push(effect('blink', { periodMs: 500 }));
    effects.push(effect('fillColor', { color: '#f6c343' }));
  }
  if (preset.createRule === 'pipe-flow') effects.push(effect('blink', { periodMs: 650 }));
  if (preset.createRule === 'alarm-color') effects.push(effect('fillColor', { color: '#d95f53' }));
  if (preset.createRule === 'number-threshold') effects.push(effect('textColor', { color: '#ffb86b' }));

  return {
    id: `preset-${preset.id}`,
    name: preset.name,
    enabled: true,
    logic: 'AND',
    conditions,
    effects,
    actions,
    execution: { maxCount: 1, intervalMs: 500, delayMs: 0 }
  };
}

export function applyBulkPropertyPatch(elements: HmiElement[], selectedIds: string[], patch: BulkPropertyPatch): HmiElement[] {
  const selected = new Set(selectedIds);
  return elements.map((element) => {
    if (!selected.has(element.id) || element.locked) return element;
    let next: HmiElement = { ...element };
    if (patch.x !== undefined) next.x = patch.x;
    if (patch.y !== undefined) next.y = patch.y;
    if (patch.width !== undefined) next.width = patch.width;
    if (patch.height !== undefined) next.height = patch.height;
    if (patch.color !== undefined) next.color = patch.color;
    if (patch.locked !== undefined) next.locked = patch.locked;
    if (patch.hidden !== undefined) next.hidden = patch.hidden;
    if (patch.tagPrefix) next = replaceTagPrefix(next, patch.tagPrefix);
    if (patch.rule) next.rules = [patch.rule, ...(next.rules ?? [])];
    return next;
  });
}

export function createWizardElements(request: SymbolWizardRequest): HmiElement[] {
  const prefix = request.tagPrefix.trim() || request.label;
  const bindings = (roles: Partial<Record<BindingRole, string>>): ElementBindings => roleBindings(roles, request.directBindings);

  if (request.symbolKind === 'pump') {
    return [
      baseElement('pump', request, 0, 0, 260, 170, bindings({ state: `${prefix}.RUN`, write: `${prefix}.CMD`, value: `${prefix}.CURRENT` })),
      baseElement('button', request, 0, 188, 120, 48, bindings({ write: `${prefix}.CMD`, state: `${prefix}.RUN` }), '기동', 1),
      baseElement('button', request, 136, 188, 120, 48, bindings({ write: `${prefix}.CMD`, state: `${prefix}.RUN` }), '정지', 0),
      baseElement('number', request, 280, 30, 170, 76, bindings({ value: `${prefix}.CURRENT` }), '전류')
    ];
  }
  if (request.symbolKind === 'tank') return [baseElement('tank', request, 0, 0, 250, 430, bindings({ value: `${prefix}.LEVEL` }), request.label)];
  if (request.symbolKind === 'valve') return [baseElement('valve', request, 0, 0, 190, 140, bindings({ state: `${prefix}.OPEN`, write: `${prefix}.OPEN` }), request.label)];
  if (request.symbolKind === 'alarm') return [baseElement('alarmView', request, 0, 0, 360, 180, bindings({ alarm: `${prefix}.ALARM`, value: `${prefix}.ALARM` }), request.label)];
  if (request.symbolKind === 'trend') return [baseElement('trend', request, 0, 0, 380, 190, bindings({ value: `${prefix}.PV` }), request.label)];

  if (request.symbolKind === 'rotating') {
    return [
      baseElement('centrifugalPump', request, 0, 10, 280, 190, bindings({ state: `${prefix}.RUN`, write: `${prefix}.CMD`, value: `${prefix}.CURRENT` }), `${prefix} 펌프`),
      baseElement('compressor', request, 340, 0, 300, 200, bindings({ state: `${prefix}.COMP.RUN`, write: `${prefix}.COMP.CMD`, value: `${prefix}.PRESSURE` }), `${prefix} 컴프레서`),
      baseElement('fan', request, 700, 8, 190, 190, bindings({ state: `${prefix}.FAN.RUN`, write: `${prefix}.FAN.CMD` }), `${prefix} 팬`),
      baseElement('number', request, 0, 230, 190, 78, bindings({ value: `${prefix}.CURRENT` }), '전류')
    ];
  }
  if (request.symbolKind === 'vessel') {
    return [
      baseElement('reactor', request, 0, 0, 280, 360, bindings({ value: `${prefix}.LEVEL`, state: `${prefix}.AGITATOR.RUN` }), `${prefix} 반응기`),
      baseElement('separator', request, 340, 70, 340, 220, bindings({ value: `${prefix}.LEVEL`, state: `${prefix}.RUN` }), `${prefix} 세퍼레이터`),
      baseElement('filter', request, 730, 20, 230, 310, bindings({ state: `${prefix}.FILTER.OK`, value: `${prefix}.DP` }), `${prefix} 필터`)
    ];
  }
  if (request.symbolKind === 'utility') {
    return [
      baseElement('heatExchanger', request, 0, 60, 370, 180, bindings({ state: `${prefix}.HX.RUN`, value: `${prefix}.TEMP` }), `${prefix} 열교환기`),
      baseElement('boiler', request, 430, 0, 310, 270, bindings({ state: `${prefix}.BOILER.RUN`, value: `${prefix}.STEAM_PRESS` }), `${prefix} 보일러`),
      baseElement('coolingTower', request, 790, -20, 270, 320, bindings({ state: `${prefix}.CT.RUN`, value: `${prefix}.CT_TEMP` }), `${prefix} 냉각탑`)
    ];
  }
  if (request.symbolKind === 'packaging') {
    return [
      baseElement('conveyor', request, 0, 90, 370, 160, bindings({ state: `${prefix}.CV.RUN`, write: `${prefix}.CV.CMD` }), `${prefix} 컨베이어`),
      baseElement('robotArm', request, 420, 20, 270, 260, bindings({ state: `${prefix}.ROBOT.RUN`, write: `${prefix}.ROBOT.CMD` }), `${prefix} 로봇`),
      baseElement('controlPanel', request, 750, 0, 240, 310, bindings({ state: `${prefix}.PANEL.OK`, alarm: `${prefix}.PANEL.ALARM` }), `${prefix} 제어반`),
      baseElement('sensor', request, 1030, 80, 140, 160, bindings({ state: `${prefix}.SENSOR.OK`, value: `${prefix}.COUNT` }), `${prefix} 센서`)
    ];
  }
  if (request.symbolKind === 'faceplate') {
    return [
      baseElement('text', request, 0, 0, 420, 48, {}, `${prefix} Faceplate`),
      baseElement('lamp', request, 0, 68, 180, 54, bindings({ state: `${prefix}.RUN` }), '상태'),
      baseElement('number', request, 200, 68, 200, 74, bindings({ value: `${prefix}.PV` }), '현재값'),
      baseElement('button', request, 0, 164, 130, 48, bindings({ write: `${prefix}.CMD`, state: `${prefix}.RUN` }), '기동', 1),
      baseElement('button', request, 144, 164, 130, 48, bindings({ write: `${prefix}.CMD`, state: `${prefix}.RUN` }), '정지', 0),
      baseElement('trend', request, 0, 238, 420, 150, bindings({ value: `${prefix}.PV` }), '미니 트렌드'),
      baseElement('alarmView', request, 0, 404, 420, 120, bindings({ alarm: `${prefix}.ALARM` }), '알람')
    ];
  }
  if (request.symbolKind === 'isaOverview') {
    return [
      baseElement('text', request, 0, 0, 520, 52, {}, `${prefix} ISA-101 Overview`),
      baseElement('tank', request, 40, 140, 180, 300, bindings({ value: `${prefix}.TANK.LEVEL`, alarm: `${prefix}.TANK.ALARM` }), 'T-101'),
      baseElement('pipe', request, 220, 290, 230, 34, bindings({ state: `${prefix}.FLOW.OK` }), '유입 배관'),
      baseElement('pump', request, 450, 230, 210, 150, bindings({ state: `${prefix}.PUMP.RUN`, write: `${prefix}.PUMP.CMD`, value: `${prefix}.PUMP.CURRENT`, alarm: `${prefix}.PUMP.ALARM` }), 'P-101'),
      baseElement('pipe', request, 660, 290, 260, 34, bindings({ state: `${prefix}.FLOW.OK` }), '유출 배관'),
      baseElement('valve', request, 920, 245, 150, 120, bindings({ state: `${prefix}.VALVE.OPEN`, write: `${prefix}.VALVE.CMD` }), 'MV-201'),
      baseElement('number', request, 40, 474, 190, 72, bindings({ value: `${prefix}.TANK.LEVEL`, alarm: `${prefix}.TANK.ALARM` }), '수위'),
      baseElement('number', request, 450, 404, 190, 72, bindings({ value: `${prefix}.PUMP.CURRENT`, alarm: `${prefix}.PUMP.ALARM` }), '전류'),
      baseElement('trend', request, 700, 430, 350, 150, bindings({ value: `${prefix}.FLOW.PV` }), '공정 트렌드'),
      baseElement('alarmView', request, 40, 580, 1010, 130, bindings({ alarm: `${prefix}.ALARM` }), '알람 배너')
    ];
  }

  return [
    baseElement('pump', request, 0, 0, 250, 170, bindings({ state: `${prefix}.PUMP.RUN`, write: `${prefix}.PUMP.CMD` }), '펌프'),
    baseElement('tank', request, 320, -120, 230, 390, bindings({ value: `${prefix}.TANK.LEVEL` }), '탱크'),
    baseElement('valve', request, 620, 20, 180, 130, bindings({ state: `${prefix}.VALVE.OPEN` }), '밸브')
  ];
}

export function nudgeElement(element: HmiElement, dx: number, dy: number, resize = false): HmiElement {
  if (element.locked) return element;
  return resize
    ? { ...element, width: Math.max(24, element.width + dx), height: Math.max(24, element.height + dy) }
    : { ...element, x: Math.max(0, element.x + dx), y: Math.max(0, element.y + dy) };
}

export function collectObjectSnapGuides(active: HmiElement, elements: HmiElement[], threshold = 6): ObjectSnapGuide[] {
  const guides: ObjectSnapGuide[] = [];
  const activeX = [active.x, active.x + active.width / 2, active.x + active.width];
  const activeY = [active.y, active.y + active.height / 2, active.y + active.height];
  for (const element of elements) {
    if (element.id === active.id || element.hidden) continue;
    const targetX = [element.x, element.x + element.width / 2, element.x + element.width];
    const targetY = [element.y, element.y + element.height / 2, element.y + element.height];
    for (const x of targetX) if (activeX.some((value) => Math.abs(value - x) <= threshold)) guides.push({ axis: 'x', position: x, source: 'object-edge', targetIds: [element.id] });
    for (const y of targetY) if (activeY.some((value) => Math.abs(value - y) <= threshold)) guides.push({ axis: 'y', position: y, source: 'object-edge', targetIds: [element.id] });
  }
  return guides.slice(0, 4);
}

function effect(type: ElementEffect['type'], patch: Partial<ElementEffect>): ElementEffect {
  return { id: `effect-${type}`, type, enabled: true, ...patch };
}

function pickTag(tags: StudioTag[], keywords: string[]): StudioTag | undefined {
  return tags.find((tag) => keywords.some((keyword) => tag.name.toUpperCase().includes(keyword)));
}

function hasAny(value: string, keywords: string[]): boolean {
  return keywords.some((keyword) => value.includes(keyword));
}

function compact(values: Array<string | undefined>): string[] {
  return values.filter(Boolean) as string[];
}

function uniqueSuggestions(suggestions: TagDropSuggestion[]): TagDropSuggestion[] {
  const seen = new Set<string>();
  return suggestions.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function replaceTagPrefix(element: HmiElement, prefix: string): HmiElement {
  const rewrite = (tag?: string) => tag ? `${prefix}.${tag.split('.').at(-1)}` : tag;
  return {
    ...element,
    tagName: rewrite(element.tagName),
    bindings: element.bindings
      ? {
          ...element.bindings,
          valueTag: rewrite(element.bindings.valueTag),
          writeTag: rewrite(element.bindings.writeTag),
          stateTag: rewrite(element.bindings.stateTag),
          textTag: rewrite(element.bindings.textTag),
          colorTag: rewrite(element.bindings.colorTag),
          imageTag: rewrite(element.bindings.imageTag),
          alarmTag: rewrite(element.bindings.alarmTag)
        }
      : element.bindings
  };
}

function baseElement(
  kind: ElementKind,
  request: SymbolWizardRequest,
  dx: number,
  dy: number,
  width: number,
  height: number,
  bindings: ElementBindings,
  label = request.label,
  setValue?: number | string
): HmiElement {
  const tagName = bindingRefToTagName(bindingForRole(bindings, 'state') ?? bindingForRole(bindings, 'value') ?? bindingForRole(bindings, 'write'));
  return {
    id: `${kind}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    kind,
    x: request.x + dx,
    y: request.y + dy,
    width,
    height,
    label,
    showCaption: isCaptionVisibleByDefault(kind),
    tagName,
    bindings,
    color: request.color,
    setValue,
    security: request.requireSignature ? { requireSignature: true, signatureMeaning: 'responsibility' } : undefined,
    rules: []
  };
}

function ensureRoleBindings(bindings: ElementBindings | undefined, tag: BindingRef): ElementBindings {
  const next = { ...(bindings ?? {}) };
  let updated = next;
  if (!bindingForRole(updated, 'value')) updated = setBindingForRole(updated, 'value', tag);
  if (!bindingForRole(updated, 'state')) updated = setBindingForRole(updated, 'state', tag);
  return updated;
}

function roleBindings(tags: Partial<Record<BindingRole, string>>, directBindings: SymbolWizardRequest['directBindings'] = {}): ElementBindings {
  let bindings: ElementBindings = {};
  const roles: BindingRole[] = ['value', 'write', 'state', 'text', 'color', 'image', 'alarm', 'quality'];
  for (const role of roles) {
    const direct = directBindings[role];
    const tag = tags[role];
    if (direct) bindings = setBindingForRole(bindings, role, direct);
    else if (tag) bindings = setBindingForRole(bindings, role, tag);
  }
  return bindings;
}
