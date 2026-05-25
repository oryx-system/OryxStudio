import type { AlarmCondition, HmiScreen, StudioProject, StudioTag, TagType, ValidationIssue } from './types';
import { validateElementRules } from './objectRules';
import { validateAddress } from './address';
import { validateScriptCode } from './oryxScript';
import { bindingRefToTagName, collectDirectAddressBindings, isDirectAddressBinding } from './bindingRefs';

export function evaluateAlarm(value: number, condition: AlarmCondition, threshold: number): boolean {
  if (condition === '>') return value > threshold;
  if (condition === '<') return value < threshold;
  if (condition === '=') return value === threshold;
  return value !== threshold;
}

export function normalizeWriteValue(type: TagType, value: number | string, min: number, max: number): number | string {
  if (type === 'string') return String(value);
  if (type === 'boolean') return Number(Boolean(value));
  const numeric = typeof value === 'number' ? value : Number(value);
  return Math.min(max, Math.max(min, Number.isFinite(numeric) ? numeric : min));
}

export function simulateTagValue(tag: StudioTag, pumpRunning: boolean, valveOpen: boolean, phase: number): number | string {
  if (tag.simulator === 'manual') return tag.value;
  const current = typeof tag.value === 'number' ? tag.value : Number(tag.value);
  if (tag.name.startsWith('PW.') || tag.simulator.startsWith('pw')) return simulatePurifiedWaterTag(tag, current, phase);
  if (tag.name === 'TANK_LEVEL') {
    const delta = pumpRunning ? (valveOpen ? 0.65 : -0.35) : -0.12;
    return Number(wrap(current + delta + Math.sin(phase) * 0.08, 8, 96).toFixed(2));
  }
  if (tag.name === 'FLOW_RATE') return Number((pumpRunning && valveOpen ? 38 + Math.sin(phase * 1.4) * 9 : 0).toFixed(2));
  if (tag.name === 'PRESSURE') return Number((pumpRunning ? 2.7 + Math.cos(phase * 0.8) * 0.55 + (valveOpen ? 0 : 1.1) : 0.7).toFixed(2));
  if (tag.name === 'TEMPERATURE') return Number((48 + Math.sin(phase * 0.45) * 6 + (pumpRunning ? 4 : 0)).toFixed(2));
  if (tag.name === 'PUMP_CURRENT') return Number((pumpRunning ? 12.5 + Math.sin(phase * 1.7) * 1.2 : 0).toFixed(2));
  if (tag.name === 'PUMP_SPEED') return Number((pumpRunning ? 1760 + Math.sin(phase * 1.1) * 35 : 0).toFixed(0));
  if (tag.name === 'PUMP_RUN_HOURS') return Number((current + (pumpRunning ? 0.002 : 0)).toFixed(3));
  if (tag.name === 'PUMP_VIBRATION') return Number((pumpRunning ? 2.2 + Math.abs(Math.sin(phase * 2.4)) * 0.8 : 0.35).toFixed(2));
  if (tag.name === 'PUMP_BEARING_TEMP') return Number((pumpRunning ? 58 + Math.sin(phase * 0.45) * 3.5 : 42).toFixed(2));
  if (tag.name === 'SEAL_WATER_PRESSURE') return Number((pumpRunning ? 1.6 + Math.sin(phase * 0.9) * 0.18 : 0.2).toFixed(2));
  if (tag.name === 'SUCTION_PRESSURE') return Number((pumpRunning ? 0.85 + Math.cos(phase * 0.75) * 0.12 : 0.45).toFixed(2));
  if (tag.name === 'DISCHARGE_TOTAL') return Number((current + (pumpRunning && valveOpen ? 0.06 : 0)).toFixed(2));
  if (tag.type === 'number') return Number((current + Math.sin(phase) * 0.25).toFixed(2));
  return tag.value;
}

function simulatePurifiedWaterTag(tag: StudioTag, current: number, phase: number): number | string {
  switch (tag.simulator) {
    case 'pwFeedLevel':
      return Number((64 + Math.sin(phase * 0.28) * 8).toFixed(2));
    case 'pwTankLevel':
      return Number((72 + Math.sin(phase * 0.22) * 10).toFixed(2));
    case 'pwRoPressure':
      return Number((6.2 + Math.sin(phase * 0.7) * 0.45).toFixed(2));
    case 'pwRoFlow':
      return Number((4.8 + Math.cos(phase * 0.55) * 0.32).toFixed(2));
    case 'pwLoopFlow':
      return Number((5.4 + Math.sin(phase * 0.6) * 0.55).toFixed(2));
    case 'pwLoopPressure':
      return Number((3.2 + Math.sin(phase * 0.5) * 0.28).toFixed(2));
    case 'pwReturnPressure':
      return Number((2.6 + Math.cos(phase * 0.5) * 0.22).toFixed(2));
    case 'pwTankTemp':
      return Number((24.8 + Math.sin(phase * 0.2) * 0.6).toFixed(2));
    case 'pwReturnTemp':
      return Number((25.2 + Math.sin(phase * 0.3) * 0.8).toFixed(2));
    case 'pwConductivity':
      return Number((0.52 + Math.sin(phase * 0.85) * 0.24).toFixed(3));
    case 'pwToc':
      return Number((38 + Math.sin(phase * 0.34) * 7).toFixed(1));
    case 'pwPumpCurrent':
      return Number((10.5 + Math.sin(phase * 0.9) * 0.8).toFixed(2));
    default:
      if (tag.type === 'number') return Number((current + Math.sin(phase) * 0.08).toFixed(2));
      return tag.value;
  }
}

export function historyBucket(sampledAt: number, bucketMs = 5000): number {
  return Math.floor(sampledAt / bucketMs) * bucketMs;
}

export function validateProject(project: StudioProject): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const connectionIds = new Set(project.connections.map((connection) => connection.id));
  const tagNames = new Set<string>();
  const screenIds = new Set(project.screens.map((screen) => screen.id));
  const scriptIds = new Set((project.scripts ?? []).map((script) => script.id));
  const addressKeys = new Set<string>();
  const directBindingNames = new Set(collectDirectAddressBindings(project).map(bindingRefToTagName).filter(Boolean) as string[]);

  for (const tag of project.tags) {
    const connection = project.connections.find((item) => item.id === tag.connectionId);
    if (!tag.name.trim()) issues.push({ severity: 'error', source: 'Tags', message: 'A tag has no name.' });
    if (tagNames.has(tag.name)) issues.push({ severity: 'error', source: 'Tags', message: `Duplicate tag name: ${tag.name}` });
    tagNames.add(tag.name);
    if (!connectionIds.has(tag.connectionId)) issues.push({ severity: 'error', source: 'Tags', message: `${tag.name} references a missing connection.` });
    if (!tag.address.trim()) issues.push({ severity: 'warning', source: 'Tags', message: `${tag.name} has no driver address.` });
    const addressKey = `${tag.connectionId}:${tag.address.trim().toUpperCase()}`;
    if (tag.address.trim() && addressKeys.has(addressKey)) issues.push({ severity: 'warning', source: 'Address', message: `${tag.name} shares an address with another tag.` });
    addressKeys.add(addressKey);
    if (!(connection?.type === 'simulated' && tag.address.trim().toUpperCase().startsWith('SIM:'))) {
      const address = validateAddress(tag.address, connection?.preset, tag.type, tag.dataFormat);
      if (!address.valid) issues.push({ severity: 'error', source: 'Address', message: `${tag.name}: ${address.message}` });
      if (address.severity === 'warning') issues.push({ severity: 'warning', source: 'Address', message: `${tag.name}: ${address.message}` });
    }
  }

  for (const binding of collectDirectAddressBindings(project)) {
    const connection = project.connections.find((item) => item.id === binding.connectionId);
    if (!connection) {
      issues.push({ severity: 'error', source: 'Direct Address', message: `${binding.address} references missing connection ${binding.connectionId}.` });
      continue;
    }
    const address = validateAddress(binding.address, connection.preset, binding.dataType, binding.dataFormat);
    if (!address.valid) issues.push({ severity: 'error', source: 'Direct Address', message: `${binding.address}: ${address.message}` });
  }

  for (const connection of project.connections) {
    if (connection.type === 'opc-ua' && connection.enabled) {
      issues.push({ severity: 'warning', source: 'Connections', message: `${connection.name} uses OPC UA, which is planned but not implemented in v1.` });
    }
  }

  for (const screen of project.screens) {
    if (screen.screenType === 'popup' && !screen.popupOptions) {
      issues.push({ severity: 'warning', source: screen.name, message: 'Popup screen has no popup options.' });
    }
    if (screen.masterScreenId && !project.screens.some((item) => item.id === screen.masterScreenId)) {
      issues.push({ severity: 'error', source: screen.name, message: 'Master screen reference is missing.' });
    }
    for (const element of screen.elements) {
      if (element.tagName && !tagNames.has(element.tagName)) {
        issues.push({ severity: 'error', source: screen.name, message: `${element.label} is bound to missing tag ${element.tagName}.` });
      }
      if (element.targetScreenId && !screenIds.has(element.targetScreenId)) {
        issues.push({ severity: 'error', source: screen.name, message: `${element.label} references missing target screen ${element.targetScreenId}.` });
      }
      const bindingNames = Object.values(element.bindings ?? {})
        .filter((binding) => Boolean(binding) && !isDirectAddressBinding(binding))
        .map((binding) => bindingRefToTagName(binding));
      for (const name of bindingNames) {
        if (name && !tagNames.has(String(name)) && !directBindingNames.has(String(name))) issues.push({ severity: 'error', source: screen.name, message: `${element.label} binding references missing tag ${name}.` });
      }
      for (const rule of element.rules ?? []) {
        for (const action of rule.actions) {
          if (action.targetScreenId && !screenIds.has(action.targetScreenId)) {
            issues.push({ severity: 'error', source: screen.name, message: `${element.label} action references missing target screen ${action.targetScreenId}.` });
          }
          if (action.type === 'script') {
            if (!action.script?.trim()) issues.push({ severity: 'warning', source: screen.name, message: `${element.label} script action has no script selected.` });
            if (action.script && !scriptIds.has(action.script) && !looksLikeInlineScript(action.script)) {
              issues.push({ severity: 'error', source: screen.name, message: `${element.label} references missing script ${action.script}.` });
            }
          }
        }
      }
      issues.push(...validateElementRules(element, tagNames, screen.name));
    }
  }

  for (const alarm of project.alarms) {
    if (!tagNames.has(alarm.tagName)) issues.push({ severity: 'error', source: 'Alarms', message: `${alarm.message} references missing tag ${alarm.tagName}.` });
  }

  for (const trend of project.trends) {
    for (const name of trend.tagNames) {
      if (!tagNames.has(name)) issues.push({ severity: 'error', source: 'Trends', message: `${trend.name} references missing tag ${name}.` });
    }
  }

  for (const recipe of project.recipes) {
    for (const name of recipe.tagNames) {
      if (!tagNames.has(name)) issues.push({ severity: 'error', source: 'Recipes', message: `${recipe.name} references missing tag ${name}.` });
    }
  }

  for (const script of project.scripts ?? []) {
    if (!script.name.trim()) issues.push({ severity: 'error', source: 'Scripts', message: 'A script has no name.' });
    for (const issue of validateScriptCode(script.code)) {
      issues.push({ severity: issue.includes('비어') ? 'warning' : 'error', source: 'Scripts', message: `${script.name}: ${issue}` });
    }
  }

  if (issues.length === 0) issues.push({ severity: 'info', source: 'Project', message: 'Validation passed.' });
  return issues;
}

function looksLikeInlineScript(value: string): boolean {
  return /[;\n{}=()]/.test(value);
}

export function screenSummary(screen: HmiScreen): Pick<HmiScreen, 'id' | 'name' | 'updatedAt'> {
  return { id: screen.id, name: screen.name, updatedAt: screen.updatedAt };
}

function wrap(value: number, min: number, max: number): number {
  if (value > max) return min + 2;
  if (value < min) return max - 2;
  return value;
}
