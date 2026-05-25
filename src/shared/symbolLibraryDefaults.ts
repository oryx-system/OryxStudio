import { defaultEditorLibraryPreference, vectorSymbolDefinitions } from './vectorSymbols';
import type { StudioProject, SymbolDefinition, VectorSymbolDefinition } from './types';

export function withLibraryDefaults(project: StudioProject): StudioProject {
  const now = Date.now();
  const builtInById = new Map(vectorSymbolDefinitions.map((definition) => [definition.id, definition]));
  const refreshedSymbols = project.symbols.map((symbol) => {
    const definition = builtInById.get(symbol.id);
    return definition ? symbolFromVectorDefinition(definition, symbol.updatedAt ?? now) : symbol;
  });
  const refreshedIds = new Set(refreshedSymbols.map((symbol) => symbol.id));
  const missingBuiltInSymbols = vectorSymbolDefinitions
    .filter((definition) => !refreshedIds.has(definition.id))
    .map((definition) => symbolFromVectorDefinition(definition, now));
  const nextSymbols = [...refreshedSymbols, ...missingBuiltInSymbols];
  const vectorSymbols = mergeVectorSymbols(project.vectorSymbols);
  const hasCurrentVectors = vectorSymbolDefinitions.every((definition) =>
    project.vectorSymbols?.some((item) => item.id === definition.id && item.label === definition.label && item.preview.notes === definition.preview.notes)
  );
  const hasCurrentBuiltIns = nextSymbols.length === project.symbols.length && project.symbols.every((symbol, index) => symbolsEquivalent(symbol, nextSymbols[index]));
  const hasLibraryDefaults = project.vectorSymbols && project.symbolFavorites && project.editorLibraryPreference && hasCurrentVectors && hasCurrentBuiltIns;
  if (hasLibraryDefaults) return project;

  const favoriteSymbolIds = project.editorLibraryPreference?.favoriteSymbolIds ?? project.symbolFavorites?.map((favorite) => favorite.symbolId) ?? defaultEditorLibraryPreference.favoriteSymbolIds;
  const previousFavoriteUpdatedAt = new Map((project.symbolFavorites ?? []).map((favorite) => [favorite.symbolId, favorite.updatedAt]));
  return {
    ...project,
    vectorSymbols,
    symbolFavorites: favoriteSymbolIds.map((symbolId) => ({
      symbolId,
      updatedAt: previousFavoriteUpdatedAt.get(symbolId) ?? now
    })),
    editorLibraryPreference: {
      ...defaultEditorLibraryPreference,
      ...project.editorLibraryPreference,
      favoriteSymbolIds,
      updatedAt: project.editorLibraryPreference?.updatedAt ?? now
    },
    symbols: nextSymbols
  };
}

function mergeVectorSymbols(existing: VectorSymbolDefinition[] | undefined): VectorSymbolDefinition[] {
  const currentIds = new Set(vectorSymbolDefinitions.map((definition) => definition.id));
  const custom = (existing ?? []).filter((definition) => !currentIds.has(definition.id));
  return [...vectorSymbolDefinitions, ...custom];
}

export function symbolFromVectorDefinition(definition: VectorSymbolDefinition, now: number): SymbolDefinition {
  const role = definition.bindingRoles.includes('valueTag') ? 'value' : definition.bindingRoles.includes('writeTag') ? 'command' : 'state';
  const variableName = role === 'value' ? 'PV' : role === 'command' ? 'CMD' : 'STATE';
  const tagRole = role === 'value' ? 'valueTag' : role === 'command' ? 'writeTag' : 'stateTag';
  const normalColor = hasNormalColor(definition) ? definition.normalColor : definition.preview.accentColor;
  return {
    id: definition.id,
    name: definition.label,
    category: definition.id.startsWith('symbol-isa-') ? `ISA-101 / ${definition.category}` : `벡터 심볼 / ${definition.category}`,
    description: definition.preview.notes ?? '확대/축소에 강한 내장 벡터 심볼입니다.',
    width: definition.defaultWidth,
    height: definition.defaultHeight,
    defaultTagPrefix: 'EQ101',
    variables: [{ name: variableName, type: role === 'value' ? 'number' : 'boolean', role }],
    updatedAt: now,
    elements: [{
      id: `${definition.id}-body`,
      kind: definition.elementKind,
      x: 0,
      y: 0,
      width: definition.defaultWidth,
      height: definition.defaultHeight,
      label: `{prefix} ${definition.label}`,
      tagName: `{prefix}.${variableName}`,
      color: normalColor,
      bindings: { [tagRole]: `{prefix}.${variableName}` }
    }]
  };
}

function hasNormalColor(definition: VectorSymbolDefinition): definition is VectorSymbolDefinition & { normalColor: string } {
  return typeof (definition as { normalColor?: unknown }).normalColor === 'string';
}

function symbolsEquivalent(left: SymbolDefinition | undefined, right: SymbolDefinition | undefined) {
  if (!left || !right) return false;
  return JSON.stringify(withoutUpdatedAt(left)) === JSON.stringify(withoutUpdatedAt(right));
}

function withoutUpdatedAt(symbol: SymbolDefinition): Omit<SymbolDefinition, 'updatedAt'> {
  const { updatedAt: _updatedAt, ...rest } = symbol;
  return rest;
}
