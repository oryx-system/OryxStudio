import React from 'react';
import { Boxes, LayoutTemplate, Plus, Search, Star } from 'lucide-react';
import type { EditorLibraryPreference, SymbolDefinition, SymbolWizardRequest, TemplateDefinition } from '../../../shared/types';
import { defaultEditorLibraryPreference } from '../../../shared/vectorSymbols';
import { buildVectorSymbolLookup, filterSymbol, isIndustrial3dSymbol, isIsa101Symbol, type LibraryFilter, vectorForSymbol } from '../../../shared/symbolLibraryLogic';
import { useStudioStore } from '../../store';
import { createTranslator, type Locale } from '../../i18n';
import { VectorSymbolThumbnail } from '../../widgets/hmi/VectorSymbolThumbnail';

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
  const locale = useStudioStore((state) => state.locale);
  const t = createTranslator(locale);
  const labels = symbolLibraryLabels(locale);
  const activeScreen = useStudioStore((state) => state.tabs.find((tab) => tab.id === state.activeTabId && tab.kind === 'screen')?.resourceId ?? state.project?.screens[0]?.id);
  const [query, setQuery] = React.useState('');
  const [prefix, setPrefix] = React.useState('PUMP101');
  const [wizardKind, setWizardKind] = React.useState<WizardKind>('pump');
  const [filter, setFilter] = React.useState<LibraryFilter>('favorites');
  if (!project) return null;

  const preference = normalizedPreference(project.editorLibraryPreference);
  const favoriteIds = new Set(preference.favoriteSymbolIds ?? project.symbolFavorites?.map((favorite) => favorite.symbolId) ?? []);
  const recentIds = new Set(preference.recentSymbolIds ?? []);
  const vectorLookup = React.useMemo(() => buildVectorSymbolLookup(project.vectorSymbols), [project.vectorSymbols]);
  const querySymbols = project.symbols.filter((symbol) => matchesSymbol(symbol, query));
  const visibleSymbols = querySymbols.filter((symbol) => !preference.showVectorOnly || Boolean(vectorForSymbol(symbol, vectorLookup)));
  const symbols = visibleSymbols.filter((symbol) => filterSymbol(symbol, filter, favoriteIds, recentIds, vectorLookup));
  const templates = project.templates.filter((template) => matchesTemplate(template, query));
  const groupedSymbols = groupBy(symbols, (symbol) => symbolGroupTitle(symbol, vectorLookup, labels));
  const groupedTemplates = groupBy(templates, (template) => template.category || labels.templates);
  const targetScreen = project.screens.find((screen) => screen.id === activeScreen);
  const showTemplates = filter === 'all' || filter === 'templates';
  const filterItems = labels.filters.map((item) => ({
    ...item,
    count: item.id === 'templates'
      ? templates.length
      : visibleSymbols.filter((symbol) => filterSymbol(symbol, item.id, favoriteIds, recentIds, vectorLookup)).length
  }));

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
      ...preference,
      favoriteSymbolIds: nextFavorites
    });
  }

  async function updatePreference(patch: Partial<EditorLibraryPreference>) {
    await saveLibraryPreferences({
      ...preference,
      ...patch
    });
  }

  async function apply(templateId: string) {
    if (!activeScreen || !targetScreen) return;
    await applyTemplate(templateId, activeScreen);
    openTab({ id: `screen-${activeScreen}`, title: targetScreen.name, kind: 'screen', resourceId: activeScreen });
  }

  async function createWizardSymbol() {
    if (!activeScreen || !targetScreen) return;
    const highPerformance = wizardKind === 'isaOverview' || wizardKind === 'faceplate';
    await createWizardInstance({
      screenId: activeScreen,
      symbolKind: wizardKind,
      tagPrefix: prefix,
      label: `${prefix} ${wizardKindLabel(wizardKind, locale)}`,
      x: 160,
      y: 140,
      color: highPerformance ? '#8c969e' : '#2f8a56',
      requireSignature: wizardKind === 'pump' || wizardKind === 'valve' || wizardKind === 'rotating',
      styleGuideId: highPerformance ? 'isa-101-high-performance' : undefined
    });
    openTab({ id: `screen-${activeScreen}`, title: targetScreen.name, kind: 'screen', resourceId: activeScreen });
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>{t('symbolLibrary')}</h2>
        <div className="heading-actions">
          <label className="tag-search">
            <Search size={14} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('searchObjects')} />
          </label>
          <input className="prefix-input" value={prefix} onChange={(event) => setPrefix(event.target.value)} title={labels.prefixTitle} />
        </div>
      </div>

      <div className="symbol-library-toolbar">
        <div className="library-filter-row" role="tablist" aria-label={labels.filterAria}>
          {filterItems.map((item) => (
            <button key={item.id} className={filter === item.id ? 'active' : ''} onClick={() => setFilter(item.id)} title={item.description}>
              <span>{item.label}</span>
              <em>{item.count}</em>
            </button>
          ))}
        </div>
        <div className="library-option-row">
          <label title={labels.vectorOnlyHelp}>
            <input type="checkbox" checked={preference.showVectorOnly} onChange={(event) => void updatePreference({ showVectorOnly: event.target.checked })} />
            {labels.vectorOnly}
          </label>
          <div className="thumbnail-size-toggle" aria-label={labels.thumbnailSize}>
            <button className={preference.thumbnailSize === 'compact' ? 'active' : ''} onClick={() => void updatePreference({ thumbnailSize: 'compact' })}>{labels.compact}</button>
            <button className={preference.thumbnailSize === 'comfortable' ? 'active' : ''} onClick={() => void updatePreference({ thumbnailSize: 'comfortable' })}>{labels.comfortable}</button>
          </div>
        </div>
        <div className="symbol-library-summary">
          <span>{labels.summary(symbols.length, visibleSymbols.length, templates.length)}</span>
          <span>{activeScreen ? labels.targetScreen(targetScreen?.name ?? '') : labels.noTargetScreen}</span>
        </div>
      </div>

      <div className="symbol-library-layout">
        <aside className="symbol-wizard-column">
          <div className="panel-title"><Boxes size={13} /> {labels.wizardTitle}</div>
          <div className="wizard-card">
            <label>{labels.tagPrefix}<input value={prefix} onChange={(event) => setPrefix(event.target.value)} /></label>
            <label>{labels.symbolKind}
              <select value={wizardKind} onChange={(event) => setWizardKind(event.target.value as WizardKind)}>
                {wizardKinds.map((kind) => <option key={kind} value={kind}>{wizardKindLabel(kind, locale)}</option>)}
              </select>
            </label>
            <p>{labels.wizardHelp}</p>
            <button disabled={!activeScreen} onClick={() => void createWizardSymbol()} title={!activeScreen ? labels.noTargetScreen : labels.placeWizard}>
              <Plus size={14} />{labels.placeWizard}
            </button>
          </div>
        </aside>

        <div className="symbol-library-content">
          {filter !== 'templates' && (
            <section className="symbol-library-section">
              <div className="panel-title"><Boxes size={13} /> {labels.symbols}</div>
              {groupedSymbols.length === 0 ? (
                <LibraryEmptyState title={labels.emptySymbolsTitle} body={labels.emptySymbolsBody(filter)} />
              ) : groupedSymbols.map(([group, items]) => (
                <section key={group} className="symbol-result-group">
                  <header className="symbol-group-header">
                    <strong>{group}</strong>
                    <span>{labels.count(items.length)}</span>
                  </header>
                  <div className={`studio-card-grid symbol-card-grid ${preference.thumbnailSize}`}>
                    {items.map((symbol) => {
                      const vector = vectorForSymbol(symbol, vectorLookup);
                      const previewWidth = preference.thumbnailSize === 'compact' ? 86 : 112;
                      const previewHeight = preference.thumbnailSize === 'compact' ? 58 : 74;
                      return (
                        <article key={symbol.id} className="studio-card symbol-card">
                          <VectorSymbolThumbnail symbol={vector} kind={symbol.elements[0]?.kind} label={symbol.name} width={previewWidth} height={previewHeight} />
                          <div className="symbol-card-copy">
                            <strong title={symbol.name}>{symbol.name}</strong>
                            <span title={symbol.category}>{symbol.category} · {labels.variableCount(symbol.variables.length)}</span>
                            <p title={symbol.description}>{symbol.description}</p>
                          </div>
                          <div className="symbol-card-actions">
                            <button className={favoriteIds.has(symbol.id) ? 'favorite active' : 'favorite'} title={labels.favorite} onClick={() => void toggleFavorite(symbol.id)}>
                              <Star size={14} />
                            </button>
                            <button disabled={!activeScreen} onClick={() => void place(symbol.id)} title={!activeScreen ? labels.noTargetScreen : labels.placeSymbol}>
                              <Plus size={14} />{labels.place}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </section>
          )}

          {showTemplates && (
            <section className="symbol-library-section">
              <div className="panel-title"><LayoutTemplate size={13} /> {t('templates')}</div>
              {groupedTemplates.length === 0 ? (
                <LibraryEmptyState title={labels.emptyTemplatesTitle} body={labels.emptyTemplatesBody} />
              ) : groupedTemplates.map(([group, items]) => (
                <section key={group} className="symbol-result-group">
                  <header className="symbol-group-header">
                    <strong>{group}</strong>
                    <span>{labels.count(items.length)}</span>
                  </header>
                  <div className="studio-card-grid symbol-card-grid compact">
                    {items.map((template) => (
                      <article key={template.id} className="studio-card symbol-card compact">
                        <VectorSymbolThumbnail kind={template.elements[0]?.kind} label={template.name} width={96} height={62} />
                        <div className="symbol-card-copy">
                          <strong title={template.name}>{template.name}</strong>
                          <span>{template.category} · {template.screenType}</span>
                          <p title={template.description}>{template.description}</p>
                        </div>
                        <button disabled={!activeScreen} onClick={() => void apply(template.id)} title={!activeScreen ? labels.noTargetScreen : labels.applyTemplate}>
                          {labels.applyTemplate}
                        </button>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </section>
          )}
        </div>
      </div>
    </section>
  );
}

function LibraryEmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="library-empty-state">
      <strong>{title}</strong>
      <span>{body}</span>
    </div>
  );
}

function matchesSymbol(symbol: SymbolDefinition, query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  const text = `${symbol.name} ${symbol.category} ${symbol.description ?? ''} ${symbol.elements.map((element) => element.kind).join(' ')}`;
  return text.toLowerCase().includes(normalized);
}

function matchesTemplate(template: TemplateDefinition, query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return `${template.name} ${template.category} ${template.description}`.toLowerCase().includes(normalized);
}

function groupBy<T>(items: T[], getKey: (item: T) => string): Array<[string, T[]]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = getKey(item);
    map.set(key, [...(map.get(key) ?? []), item]);
  }
  return [...map.entries()].sort(([left], [right]) => left.localeCompare(right, 'ko'));
}

function symbolGroupTitle(symbol: SymbolDefinition, vectorLookup: ReturnType<typeof buildVectorSymbolLookup>, labels: ReturnType<typeof symbolLibraryLabels>) {
  if (isIsa101Symbol(symbol, vectorLookup)) return labels.isa101Group;
  if (isIndustrial3dSymbol(symbol)) return labels.industrialGroup;
  return symbol.category || labels.userGroup;
}

function normalizedPreference(preference: EditorLibraryPreference | undefined): EditorLibraryPreference {
  return {
    ...defaultEditorLibraryPreference,
    ...preference,
    favoriteSymbolIds: preference?.favoriteSymbolIds ?? defaultEditorLibraryPreference.favoriteSymbolIds,
    recentSymbolIds: preference?.recentSymbolIds ?? defaultEditorLibraryPreference.recentSymbolIds,
    showVectorOnly: preference?.showVectorOnly ?? defaultEditorLibraryPreference.showVectorOnly,
    thumbnailSize: preference?.thumbnailSize ?? defaultEditorLibraryPreference.thumbnailSize,
    updatedAt: preference?.updatedAt ?? 0
  };
}

const wizardKinds: WizardKind[] = ['pump', 'tank', 'valve', 'rotating', 'vessel', 'utility', 'packaging', 'alarm', 'trend', 'overview', 'isaOverview', 'faceplate'];

function wizardKindLabel(kind: WizardKind, locale: Locale) {
  const ko = locale === 'ko';
  const labels: Record<WizardKind, string> = ko ? {
    pump: '펌프 상세',
    tank: '탱크 상세',
    valve: '밸브 상세',
    alarm: '알람 요약',
    trend: '트렌드 패널',
    overview: '공정 개요',
    utility: '유틸리티 패키지',
    packaging: '포장/물류 셀',
    rotating: '회전기 패키지',
    vessel: '탱크/용기 패키지',
    isaOverview: 'ISA-101 개요',
    faceplate: '페이스플레이트 팝업'
  } : {
    pump: 'Pump Detail',
    tank: 'Tank Detail',
    valve: 'Valve Detail',
    alarm: 'Alarm Summary',
    trend: 'Trend Panel',
    overview: 'Process Overview',
    utility: 'Utility Package',
    packaging: 'Packaging Cell',
    rotating: 'Rotating Package',
    vessel: 'Vessel Package',
    isaOverview: 'ISA-101 Overview',
    faceplate: 'Faceplate Popup'
  };
  return labels[kind];
}

function symbolLibraryLabels(locale: Locale) {
  const ko = locale === 'ko';
  return {
    prefixTitle: ko ? '태그 prefix 또는 설비 prefix' : 'Tag or equipment prefix',
    filterAria: ko ? '심볼 라이브러리 필터' : 'Symbol library filters',
    vectorOnly: ko ? '벡터만' : 'Vector only',
    vectorOnlyHelp: ko ? '확대/축소에 강한 내장 벡터 심볼만 표시합니다.' : 'Show only vector symbols that remain sharp when zoomed.',
    thumbnailSize: ko ? '썸네일 크기' : 'Thumbnail size',
    compact: ko ? '좁게' : 'Compact',
    comfortable: ko ? '크게' : 'Comfortable',
    templates: ko ? '템플릿' : 'Templates',
    wizardTitle: ko ? '심볼 마법사' : 'Symbol Wizard',
    tagPrefix: ko ? '태그 Prefix' : 'Tag Prefix',
    symbolKind: ko ? '심볼 종류' : 'Symbol Kind',
    wizardHelp: ko
      ? 'PUMP101.RUN, PUMP101.CMD, PUMP101.CURRENT 같은 규칙을 기준으로 심볼과 기본 애니메이션을 자동 배치합니다. ISA-101 스타일은 정상 상태를 절제하고 알람/품질 이상만 강조합니다.'
      : 'Creates a symbol and default animation rules from prefixes such as PUMP101.RUN, PUMP101.CMD, and PUMP101.CURRENT. ISA-101 style keeps normal states quiet and highlights only abnormal or bad-quality states.',
    placeWizard: ko ? '마법사로 배치' : 'Place With Wizard',
    symbols: ko ? '심볼' : 'Symbols',
    place: ko ? '배치' : 'Place',
    placeSymbol: ko ? '현재 화면에 심볼 배치' : 'Place symbol on current screen',
    favorite: ko ? '즐겨찾기 전환' : 'Toggle favorite',
    applyTemplate: ko ? '템플릿 적용' : 'Apply Template',
    noTargetScreen: ko ? '열린 화면이 없습니다.' : 'No target screen is open.',
    targetScreen: (name: string) => ko ? `대상 화면: ${name}` : `Target screen: ${name}`,
    summary: (shown: number, total: number, templates: number) => ko
      ? `심볼 ${shown}/${total}개 · 템플릿 ${templates}개`
      : `Symbols ${shown}/${total} · Templates ${templates}`,
    variableCount: (count: number) => ko ? `변수 ${count}개` : `${count} variables`,
    count: (count: number) => ko ? `${count}개` : `${count}`,
    emptySymbolsTitle: ko ? '표시할 심볼이 없습니다.' : 'No symbols to show.',
    emptySymbolsBody: (filter: LibraryFilter) => ko
      ? (filter === 'favorites' ? '즐겨찾기를 추가하거나 전체 필터로 전환하세요.' : filter === 'recent' ? '심볼을 한 번 배치하면 최근 사용 목록에 표시됩니다.' : '검색어 또는 필터 조건을 확인하세요.')
      : (filter === 'favorites' ? 'Add favorites or switch to All.' : filter === 'recent' ? 'Placed symbols will appear here.' : 'Check the search text or filter.'),
    emptyTemplatesTitle: ko ? '표시할 템플릿이 없습니다.' : 'No templates to show.',
    emptyTemplatesBody: ko ? '검색어를 지우거나 템플릿 필터를 확인하세요.' : 'Clear the search text or check the template filter.',
    industrialGroup: ko ? '3D 벡터 산업 심볼' : '3D Vector Industrial Symbols',
    isa101Group: ko ? 'High Performance / ISA-101 스타일' : 'High Performance / ISA-101 Style',
    userGroup: ko ? '사용자 심볼' : 'User Symbols',
    filters: [
      { id: 'all' as const, label: ko ? '전체' : 'All', description: ko ? '모든 심볼과 템플릿' : 'All symbols and templates' },
      { id: 'favorites' as const, label: ko ? '즐겨찾기' : 'Favorites', description: ko ? '자주 쓰는 심볼' : 'Favorite symbols' },
      { id: 'recent' as const, label: ko ? '최근 사용' : 'Recent', description: ko ? '최근 배치한 심볼' : 'Recently placed symbols' },
      { id: 'industrial' as const, label: ko ? '3D 벡터' : '3D Vector', description: ko ? '3D 느낌 산업용 벡터 심볼' : 'Industrial vector symbols with a 3D look' },
      { id: 'isa101' as const, label: 'ISA-101', description: ko ? '고성능 HMI 스타일 심볼' : 'High-performance HMI style symbols' },
      { id: 'templates' as const, label: ko ? '템플릿' : 'Templates', description: ko ? '화면/페이스플레이트 템플릿' : 'Screen and faceplate templates' }
    ]
  };
}
