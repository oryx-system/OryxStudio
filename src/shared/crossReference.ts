import type { HmiElement, StudioProject } from './types';

export type CrossReferenceType =
  | 'screen-object'
  | 'binding'
  | 'rule-condition'
  | 'rule-effect'
  | 'rule-action'
  | 'alarm'
  | 'trend'
  | 'recipe';

export interface CrossReference {
  id: string;
  tagName: string;
  type: CrossReferenceType;
  sourceId: string;
  sourceLabel: string;
  location: string;
  detail: string;
  screenId?: string;
  elementId?: string;
}

export function collectCrossReferences(project: StudioProject, tagName?: string): CrossReference[] {
  const selected = tagName?.trim();
  const rows: CrossReference[] = [];
  const add = (row: CrossReference) => {
    if (!selected || row.tagName === selected) rows.push(row);
  };

  for (const screen of project.screens) {
    for (const element of screen.elements) {
      collectElementReferences(screen.id, screen.name, element).forEach(add);
    }
  }

  for (const alarm of project.alarms) {
    add({
      id: `alarm-${alarm.id}-${alarm.tagName}`,
      tagName: alarm.tagName,
      type: 'alarm',
      sourceId: alarm.id,
      sourceLabel: alarm.message,
      location: 'Alarms',
      detail: `${alarm.condition} ${alarm.threshold} / ${alarm.severity}`
    });
  }

  for (const trend of project.trends) {
    for (const name of trend.tagNames) {
      add({
        id: `trend-${trend.id}-${name}`,
        tagName: name,
        type: 'trend',
        sourceId: trend.id,
        sourceLabel: trend.name,
        location: 'Trends',
        detail: `${trend.windowMinutes} min window`
      });
    }
  }

  for (const recipe of project.recipes) {
    for (const name of recipe.tagNames) {
      add({
        id: `recipe-${recipe.id}-${name}`,
        tagName: name,
        type: 'recipe',
        sourceId: recipe.id,
        sourceLabel: recipe.name,
        location: 'Recipes',
        detail: recipe.description ?? 'Recipe tag'
      });
    }
  }

  return rows;
}

function collectElementReferences(screenId: string, screenName: string, element: HmiElement): CrossReference[] {
  const rows: CrossReference[] = [];
  const add = (tagName: string | undefined, type: CrossReferenceType, detail: string, suffix: string) => {
    if (!tagName) return;
    rows.push({
      id: `${screenId}-${element.id}-${suffix}-${tagName}`,
      tagName,
      type,
      sourceId: element.id,
      sourceLabel: element.label,
      location: `${screenName} / ${element.kind}`,
      detail,
      screenId,
      elementId: element.id
    });
  };

  add(element.tagName, 'screen-object', 'Primary tag', 'primary');

  for (const [key, value] of Object.entries(element.bindings ?? {})) {
    add(value, 'binding', key, `binding-${key}`);
  }

  for (const rule of element.rules ?? []) {
    for (const condition of rule.conditions) {
      add(condition.tagName, 'rule-condition', `${rule.name}: ${condition.type}`, `condition-${rule.id}-${condition.id}`);
    }
    for (const effect of rule.effects) {
      add(effect.tagName, 'rule-effect', `${rule.name}: ${effect.type}`, `effect-${rule.id}-${effect.id}`);
    }
    for (const action of rule.actions) {
      add(action.tagName, 'rule-action', `${rule.name}: ${action.type}`, `action-${rule.id}-${action.id}`);
    }
  }

  return rows;
}
