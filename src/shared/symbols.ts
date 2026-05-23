import type { HmiElement, SymbolDefinition, TemplateDefinition } from './types';

export function instantiateSymbol(symbol: SymbolDefinition, tagPrefix: string, x = 120, y = 120): HmiElement[] {
  return symbol.elements.map((element) => applyPrefixToElement({
    ...element,
    id: `${symbol.id}-${element.id}-${Date.now()}`,
    x: element.x + x,
    y: element.y + y,
    label: replacePrefix(element.label, tagPrefix) ?? element.label
  }, tagPrefix));
}

export function applyTemplate(template: TemplateDefinition, tagPrefix: string): HmiElement[] {
  return template.elements.map((element) => applyPrefixToElement({
    ...element,
    id: `${template.id}-${element.id}-${Date.now()}`,
    label: replacePrefix(element.label, tagPrefix) ?? element.label
  }, tagPrefix));
}

export function validateSymbolBindings(symbol: SymbolDefinition, availableTagNames: Set<string>, tagPrefix: string): string[] {
  const issues: string[] = [];
  for (const element of instantiateSymbol(symbol, tagPrefix, 0, 0)) {
    const tagNames = [
      element.tagName,
      element.bindings?.valueTag,
      element.bindings?.writeTag,
      element.bindings?.stateTag,
      element.bindings?.textTag,
      element.bindings?.colorTag,
      element.bindings?.imageTag
    ].filter(Boolean) as string[];
    for (const tagName of tagNames) {
      if (!availableTagNames.has(tagName)) issues.push(`${symbol.name}: ${tagName} 태그가 없습니다.`);
    }
  }
  return issues;
}

function applyPrefixToElement(element: HmiElement, tagPrefix: string): HmiElement {
  return {
    ...element,
    tagName: replacePrefix(element.tagName, tagPrefix),
    bindings: element.bindings
      ? {
          valueTag: replacePrefix(element.bindings.valueTag, tagPrefix),
          writeTag: replacePrefix(element.bindings.writeTag, tagPrefix),
          stateTag: replacePrefix(element.bindings.stateTag, tagPrefix),
          textTag: replacePrefix(element.bindings.textTag, tagPrefix),
          colorTag: replacePrefix(element.bindings.colorTag, tagPrefix),
          imageTag: replacePrefix(element.bindings.imageTag, tagPrefix)
        }
      : undefined,
    rules: element.rules?.map((rule) => ({
      ...rule,
      id: `${rule.id}-${Date.now()}`,
      conditions: rule.conditions.map((condition) => ({ ...condition, id: `${condition.id}-${Date.now()}`, tagName: replacePrefix(condition.tagName, tagPrefix) })),
      effects: rule.effects.map((effect) => ({ ...effect, id: `${effect.id}-${Date.now()}`, tagName: replacePrefix(effect.tagName, tagPrefix) })),
      actions: rule.actions.map((action) => ({ ...action, id: `${action.id}-${Date.now()}`, tagName: replacePrefix(action.tagName, tagPrefix) }))
    }))
  };
}

function replacePrefix(value: string | undefined, tagPrefix: string): string | undefined {
  return value?.replaceAll('{prefix}', tagPrefix);
}
