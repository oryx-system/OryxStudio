import React from 'react';
import { Boxes, LayoutTemplate, Plus, Search, Star } from 'lucide-react';
import type { SymbolDefinition, SymbolWizardRequest, VectorSymbolDefinition } from '../../../shared/types';
import { vectorMetadataForKind } from '../../../shared/vectorSymbols';
import { useStudioStore } from '../../store';
import { createTranslator } from '../../i18n';
import { VectorSymbolThumbnail } from '../../widgets/hmi/VectorSymbolThumbnail';

type LibraryFilter = 'all' | 'favorites' | 'recent' | 'industrial' | 'templates';
type WizardKind = SymbolWizardRequest['symbolKind'];

export function SymbolLibrary() {
  const {
    project,
    placeSymbol,
    markSymbolRecent,
    saveLibraryPreferences,
    applyTemplate,
    createWizardInstance,
    openTab
  } = useStudioStore();
  const t = createTranslator(useStudioStore((state) => state.locale));
  const activeScreen = useStudioStore((state) => state.tabs.find((tab) => tab.id === state.activeTabId && tab.kind === 'screen')?.resourceId ?? state.project?.screens[0]?.id);
  const [query, setQuery] = React.useState('');
  const [prefix, setPrefix] = React.useState('PUMP101');
  const [wizardKind, setWizardKind] = React.useState<WizardKind>('pump');
  const [filter, setFilter] = React.useState<LibraryFilter>('all');
  if (!project) return null;

  const preference = project.editorLibraryPreference;
  const favoriteIds = new Set(preference?.favoriteSymbolIds ?? project.symbolFavorites?.map((favorite) => favorite.symbolId) ?? []);
  const recentIds = new Set(preference?.recentSymbolIds ?? []);
  const vectorByKind = new Map((project.vectorSymbols ?? []).map((definition) => [definition.elementKind, definition]));
  const symbols = project.symbols
    .filter((symbol) => matchesSymbol(symbol, query))
    .filter((symbol) => filterSymbol(symbol, filter, favoriteIds, recentIds, vectorByKind));
  const templates = project.templates.filter((template) => `${template.name} ${template.category}`.toLowerCase().includes(query.toLowerCase()));
  const targetScreen = project.screens.find((screen) => screen.id === activeScreen);

  async function place(symbolId: string) {
    if (!activeScreen || !targetScreen) return;
    await placeSymbol(symbolId, activeScreen, prefix);
    await markSymbolRecent(symbolId);
    openTab({ id: `screen-${activeScreen}`, title: targetScreen.name, kind: 'screen', resourceId: activeScreen });
  }

  async function toggleFavorite(symbolId: string) {
    const nextFavorites = favoriteIds.has(symbolId)
      ? [...favoriteIds].filter((id) => id !== symbolId)
      : [symbolId, ...favoriteIds];
    await saveLibraryPreferences({
      ...(preference ?? { favoriteSymbolIds: [], recentSymbolIds: [], showVectorOnly: true, thumbnailSize: 'comfortable', updatedAt: 0 }),
      favoriteSymbolIds: nextFavorites
    });
  }

  async function apply(templateId: string) {
    if (!activeScreen || !targetScreen) return;
    await applyTemplate(templateId, activeScreen);
    openTab({ id: `screen-${activeScreen}`, title: targetScreen.name, kind: 'screen', resourceId: activeScreen });
  }

  async function createWizardSymbol() {
    if (!activeScreen || !targetScreen) return;
    await createWizardInstance({
      screenId: activeScreen,
      symbolKind: wizardKind,
      tagPrefix: prefix,
      label: `${prefix} ${wizardKindLabel(wizardKind)}`,
      x: 160,
      y: 140,
      color: '#2f8a56',
      requireSignature: wizardKind === 'pump' || wizardKind === 'valve' || wizardKind === 'rotating'
    });
    openTab({ id: `screen-${activeScreen}`, title: targetScreen.name, kind: 'screen', resourceId: activeScreen });
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>{t('symbolLibrary')}</h2>
        <div className="heading-actions">
          <label className="tag-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('searchObjects')} /></label>
          <input className="prefix-input" value={prefix} onChange={(event) => setPrefix(event.target.value)} title="Tag prefix" />
        </div>
      </div>
      <div className="library-filter-row">
        {[
          ['all', '전체'],
          ['favorites', '즐겨찾기'],
          ['recent', '최근 사용'],
          ['industrial', '3D 산업'],
          ['templates', '템플릿']
        ].map(([id, label]) => (
          <button key={id} className={filter === id ? 'active' : ''} onClick={() => setFilter(id as LibraryFilter)}>{label}</button>
        ))}
      </div>
      <div className="symbol-library-grid">
        <section>
          <div className="panel-title"><Boxes size={13} /> Symbol Wizard</div>
          <div className="wizard-card">
            <label>태그 Prefix<input value={prefix} onChange={(event) => setPrefix(event.target.value)} /></label>
            <label>심볼 종류
              <select value={wizardKind} onChange={(event) => setWizardKind(event.target.value as WizardKind)}>
                <option value="pump">펌프 상세</option>
                <option value="tank">탱크 상세</option>
                <option value="valve">밸브 상세</option>
                <option value="rotating">회전기 패키지</option>
                <option value="vessel">탱크/용기 패키지</option>
                <option value="utility">유틸리티 패키지</option>
                <option value="packaging">물류/포장 셀</option>
                <option value="alarm">알람 요약</option>
                <option value="trend">트렌드 패널</option>
                <option value="overview">공정 개요</option>
              </select>
            </label>
            <p>예: PUMP101.RUN, PUMP101.CMD, PUMP101.CURRENT 규칙으로 심볼과 애니메이션 preset을 자동 배치합니다.</p>
            <button disabled={!activeScreen} onClick={() => void createWizardSymbol()}><Plus size={14} />Wizard로 배치</button>
          </div>
        </section>
        {filter !== 'templates' && (
          <section>
            <div className="panel-title"><Boxes size={13} /> {t('symbolLibrary')}</div>
            <div className="studio-card-grid symbol-card-grid">
              {symbols.map((symbol) => {
                const vector = vectorForSymbol(symbol, vectorByKind);
                return (
                  <article key={symbol.id} className="studio-card symbol-card">
                    <VectorSymbolThumbnail symbol={vector} kind={symbol.elements[0]?.kind} label={symbol.name} width={112} height={74} />
                    <div className="symbol-card-copy">
                      <strong>{symbol.name}</strong>
                      <span>{symbol.category} · {symbol.variables.length} variables</span>
                      <p>{symbol.description}</p>
                    </div>
                    <div className="symbol-card-actions">
                      <button className={favoriteIds.has(symbol.id) ? 'favorite active' : 'favorite'} title="즐겨찾기" onClick={() => void toggleFavorite(symbol.id)}><Star size={14} /></button>
                      <button disabled={!activeScreen} onClick={() => void place(symbol.id)}><Plus size={14} />배치</button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
        {filter !== 'favorites' && filter !== 'recent' && (
          <section>
            <div className="panel-title"><LayoutTemplate size={13} /> {t('templates')}</div>
            <div className="studio-card-grid symbol-card-grid">
              {templates.map((template) => (
                <article key={template.id} className="studio-card symbol-card compact">
                  <VectorSymbolThumbnail kind={template.elements[0]?.kind} label={template.name} width={96} height={62} />
                  <div className="symbol-card-copy">
                    <strong>{template.name}</strong>
                    <span>{template.category} · {template.screenType}</span>
                    <p>{template.description}</p>
                  </div>
                  <button disabled={!activeScreen} onClick={() => void apply(template.id)}>{t('applyTemplate')}</button>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}

function matchesSymbol(symbol: SymbolDefinition, query: string) {
  const text = `${symbol.name} ${symbol.category} ${symbol.description ?? ''} ${symbol.elements.map((element) => element.kind).join(' ')}`;
  return text.toLowerCase().includes(query.toLowerCase());
}

function filterSymbol(symbol: SymbolDefinition, filter: LibraryFilter, favorites: Set<string>, recent: Set<string>, vectorByKind: Map<string, VectorSymbolDefinition>) {
  if (filter === 'favorites') return favorites.has(symbol.id);
  if (filter === 'recent') return recent.has(symbol.id);
  if (filter === 'industrial') return symbol.elements.some((element) => vectorByKind.has(element.kind) && symbol.category.includes('3D'));
  return filter !== 'templates';
}

function vectorForSymbol(symbol: SymbolDefinition, vectorByKind: Map<string, VectorSymbolDefinition>) {
  return vectorByKind.get(symbol.elements[0]?.kind) ?? vectorMetadataForKind(symbol.elements[0]?.kind);
}

function wizardKindLabel(kind: WizardKind) {
  return {
    pump: '펌프',
    tank: '탱크',
    valve: '밸브',
    alarm: '알람',
    trend: '트렌드',
    overview: '개요',
    utility: '유틸리티',
    packaging: '포장 셀',
    rotating: '회전기',
    vessel: '용기'
  }[kind];
}
