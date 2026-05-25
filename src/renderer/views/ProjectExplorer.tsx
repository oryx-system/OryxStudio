import React from 'react';
import {
  Bell,
  Boxes,
  Cable,
  ChevronDown,
  Copy,
  Edit3,
  FileCode2,
  FileImage,
  Folder,
  History,
  LayoutTemplate,
  LineChart,
  LockKeyhole,
  Monitor,
  Plus,
  Search,
  ShieldCheck,
  Tags,
  Trash2
} from 'lucide-react';
import { ORYX_OBJECT_MIME, ORYX_TAG_MIME, type ObjectPlacementTemplate } from '../../shared/editorGeometry';
import type { ElementKind, StudioTag } from '../../shared/types';
import { vectorMetadataForKind } from '../../shared/vectorSymbols';
import { dockLayoutLimits } from '../dockLayout';
import { useStudioStore } from '../store';
import { VectorSymbolThumbnail } from '../widgets/hmi/VectorSymbolThumbnail';
import { DockPanel } from './shell/DockPanel';

const ADD_OBJECT_EVENT = 'oryx:add-object';
const ADD_TAG_EVENT = 'oryx:add-tag';

type LibraryItem = Omit<ObjectPlacementTemplate, 'label' | 'category'> & {
  labelKo: string;
  labelEn: string;
  categoryKo: string;
  categoryEn: string;
};

const objectLibrary: LibraryItem[] = [
  item('text', '텍스트', 'Text', '기본 오브젝트', 'Basic Objects', 220, 42),
  item('number', '숫자 표시', 'Number Display', '기본 오브젝트', 'Basic Objects', 180, 76),
  item('string', '문자열 표시', 'String Display', '기본 오브젝트', 'Basic Objects', 190, 54),
  item('input', '입력 필드', 'Input Field', '기본 오브젝트', 'Basic Objects', 170, 54),
  item('button', '쓰기 버튼', 'Write Button', '기본 오브젝트', 'Basic Objects', 150, 54),
  item('lamp', '램프', 'Lamp', '램프/스위치', 'Lamps/Switches', 150, 58),
  item('switch', '스위치', 'Switch', '램프/스위치', 'Lamps/Switches', 150, 54),
  item('tank', '탱크', 'Tank', '공정 심볼', 'Process Symbols', 250, 430),
  item('pump', '펌프/모터', 'Pump/Motor', '공정 심볼', 'Process Symbols', 230, 170),
  item('centrifugalPump', '3D 원심 펌프', '3D Centrifugal Pump', '3D 공정 장비', '3D Process Equipment', 260, 185),
  item('verticalPump', '3D 수직 펌프', '3D Vertical Pump', '3D 공정 장비', '3D Process Equipment', 180, 260),
  item('motor', '모터', 'Motor', '공정 심볼', 'Process Symbols', 210, 150),
  item('compressor', '3D 컴프레서', '3D Compressor', '3D 공정 장비', '3D Process Equipment', 280, 190),
  item('blower', '3D 블로워', '3D Blower', '3D 공정 장비', '3D Process Equipment', 260, 180),
  item('fan', '3D 팬', '3D Fan', '3D 공정 장비', '3D Process Equipment', 190, 190),
  item('valve', '밸브', 'Valve', '공정 심볼', 'Process Symbols', 190, 140),
  item('pipe', '배관', 'Pipe', '공정 심볼', 'Process Symbols', 300, 42),
  item('actuator', '3D 액추에이터', '3D Actuator', '3D 밸브/계장', '3D Valve/Instrumentation', 210, 100),
  item('flowMeter', '3D 유량계', '3D Flow Meter', '3D 밸브/계장', '3D Valve/Instrumentation', 210, 130),
  item('sensor', '3D 센서', '3D Sensor', '3D 밸브/계장', '3D Valve/Instrumentation', 130, 150),
  item('agitator', '3D 교반기', '3D Agitator', '3D 탱크/용기', '3D Tanks/Vessels', 220, 280),
  item('mixer', '3D 믹서 탱크', '3D Mixer Tank', '3D 탱크/용기', '3D Tanks/Vessels', 260, 320),
  item('silo', '3D 사일로', '3D Silo', '3D 탱크/용기', '3D Tanks/Vessels', 230, 360),
  item('reactor', '3D 반응기', '3D Reactor', '3D 탱크/용기', '3D Tanks/Vessels', 270, 350),
  item('separator', '3D 세퍼레이터', '3D Separator', '3D 탱크/용기', '3D Tanks/Vessels', 330, 210),
  item('filter', '3D 필터', '3D Filter', '3D 탱크/용기', '3D Tanks/Vessels', 220, 300),
  item('heatExchanger', '3D 열교환기', '3D Heat Exchanger', '3D 유틸리티', '3D Utilities', 360, 170),
  item('boiler', '3D 보일러', '3D Boiler', '3D 유틸리티', '3D Utilities', 300, 260),
  item('chiller', '3D 칠러', '3D Chiller', '3D 유틸리티', '3D Utilities', 320, 220),
  item('coolingTower', '3D 냉각탑', '3D Cooling Tower', '3D 유틸리티', '3D Utilities', 260, 310),
  item('conveyor', '3D 컨베이어', '3D Conveyor', '3D 물류/전장', '3D Logistics/Electrical', 360, 150),
  item('robotArm', '3D 로봇 암', '3D Robot Arm', '3D 물류/전장', '3D Logistics/Electrical', 260, 250),
  item('plcRack', '3D PLC 랙', '3D PLC Rack', '3D 물류/전장', '3D Logistics/Electrical', 250, 180),
  item('controlPanel', '3D 제어반', '3D Control Panel', '3D 물류/전장', '3D Logistics/Electrical', 230, 300),
  item('gauge', '게이지', 'Gauge', '계측기', 'Instruments', 190, 150),
  item('trend', '트렌드', 'Trend', '데이터', 'Data', 360, 180),
  item('alarmView', '알람 뷰', 'Alarm View', '데이터', 'Data', 360, 180),
  item('historyTable', '이력 테이블', 'History Table', '데이터', 'Data', 360, 180),
  item('tagWatch', '태그 감시', 'Tag Watch', '데이터', 'Data', 300, 160),
  item('pageLink', '화면 링크', 'Page Link', '화면', 'Screens', 180, 52),
  item('image', '이미지', 'Image', '이미지/도형', 'Image/Shapes', 180, 120),
  item('shape', '도형', 'Shape', '이미지/도형', 'Image/Shapes', 140, 90)
];

export function ProjectExplorer() {
  const project = useStudioStore((state) => state.project);
  const locale = useStudioStore((state) => state.locale);
  const layout = useStudioStore((state) => state.dockLayoutPreference);
  const setDockLayoutPreference = useStudioStore((state) => state.setDockLayoutPreference);
  const labels = explorerLabels(locale);
  const style = { '--left-dock-project-height': `${layout.leftDockProjectHeight}px` } as React.CSSProperties;

  function beginSplitResize(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    const startY = event.clientY;
    const startHeight = layout.leftDockProjectHeight;
    let latestHeight = startHeight;

    const handleMove = (moveEvent: PointerEvent) => {
      latestHeight = startHeight + moveEvent.clientY - startY;
      setDockLayoutPreference({ leftDockProjectHeight: latestHeight });
    };
    const handleUp = () => {
      setDockLayoutPreference({ leftDockProjectHeight: latestHeight });
      document.body.classList.remove('resizing-row');
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    document.body.classList.add('resizing-row');
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp, { once: true });
  }

  function handleSplitKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const step = event.shiftKey ? 32 : 16;
    setDockLayoutPreference({ leftDockProjectHeight: layout.leftDockProjectHeight + (event.key === 'ArrowDown' ? step : -step) });
  }

  const splitResizer = (
    <div
      className="left-dock-split-resizer"
      role="separator"
      aria-label={labels.leftDockSplit}
      aria-orientation="horizontal"
      aria-valuemin={dockLayoutLimits.leftDockProjectHeight.min}
      aria-valuemax={dockLayoutLimits.leftDockProjectHeight.max}
      aria-valuenow={layout.leftDockProjectHeight}
      tabIndex={0}
      title={labels.leftDockSplit}
      onPointerDown={beginSplitResize}
      onKeyDown={handleSplitKeyDown}
    />
  );

  if (!project) return <aside className="left-dock" style={style}>{labels.loading}</aside>;

  return (
    <aside className="left-dock" style={style}>
      <DockPanel title={labels.projectExplorer} compact>
        <ProjectTree labels={labels} />
      </DockPanel>
      {splitResizer}
      <DockPanel title={labels.objectLibrary} footer={<span>{labels.objectLibraryHelp}</span>}>
        <ObjectLibrary labels={labels} />
      </DockPanel>
    </aside>
  );
}

function ProjectTree({ labels }: { labels: ExplorerLabels }) {
  const project = useStudioStore((state) => state.project)!;
  const openTab = useStudioStore((state) => state.openTab);
  const createScreen = useStudioStore((state) => state.createScreen);
  const duplicateScreen = useStudioStore((state) => state.duplicateScreen);
  const renameScreen = useStudioStore((state) => state.renameScreen);
  const deleteScreen = useStudioStore((state) => state.deleteScreen);
  const activeTabId = useStudioStore((state) => state.activeTabId);
  const [query, setQuery] = React.useState('');
  const normalized = query.trim().toLowerCase();
  const matches = (value: string) => !normalized || value.toLowerCase().includes(normalized);
  const screens = project.screens.filter((screen) => matches(screen.name));
  const groups = project.tagGroups.filter((group) => matches(group.name));
  const tags = project.tags.filter((tag) => matches(`${tag.name} ${tag.address} ${tag.dataFormat ?? tag.type}`));

  function dragTag(event: React.DragEvent<HTMLButtonElement>, tag: StudioTag) {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(ORYX_TAG_MIME, JSON.stringify({ tagName: tag.name }));
    event.dataTransfer.setData('text/plain', `${tag.name} (${tag.address})`);
  }

  function addTagToActiveScreen(tag: StudioTag) {
    window.dispatchEvent(new CustomEvent(ADD_TAG_EVENT, { detail: { tagName: tag.name } }));
  }

  return (
    <div className="project-tree">
      <label className="dock-search">
        <Search size={14} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={labels.searchPlaceholder} />
      </label>
      <TreeRoot icon={<Folder size={15} />} label={project.manifest.name} labels={labels} />
      <TreeGroup icon={<Monitor size={15} />} label={labels.screens} count={screens.length} labels={labels}>
        <div className="tree-inline-actions">
          <button type="button" title={labels.addScreen} onClick={() => void createScreen(`Screen ${project.screens.length + 1}`, 'base')}><Plus size={12} />{labels.add}</button>
          <button type="button" title={labels.screenManager} onClick={() => openTab({ id: 'screenManager', title: labels.screenManager, kind: 'screenManager' })}>{labels.manage}</button>
        </div>
        {screens.map((screen) => (
          <div key={screen.id} className={activeTabId === `screen-${screen.id}` ? 'tree-leaf-row active' : 'tree-leaf-row'}>
            <button type="button" className="tree-leaf-main" onClick={() => openTab({ id: `screen-${screen.id}`, title: screen.name, kind: 'screen', resourceId: screen.id })}>
              <span>{screen.name}</span>
            </button>
            <button type="button" title={labels.rename} onClick={() => {
              const next = window.prompt(labels.screenNamePrompt, screen.name);
              if (next?.trim()) void renameScreen(screen.id, next);
            }}><Edit3 size={12} /></button>
            <button type="button" title={labels.duplicate} onClick={() => void duplicateScreen(screen.id)}><Copy size={12} /></button>
            <button type="button" title={labels.delete} disabled={project.screens.length <= 1} onClick={() => {
              if (window.confirm(labels.deleteScreenConfirm(screen.name))) void deleteScreen(screen.id);
            }}><Trash2 size={12} /></button>
          </div>
        ))}
      </TreeGroup>
      <TreeGroup icon={<Tags size={15} />} label={labels.tags} count={project.tags.length} labels={labels}>
        <div className="tree-inline-actions">
          <button type="button" title={labels.tagEditor} onClick={() => openTab({ id: 'tags', title: labels.tagEditor, kind: 'tags' })}><Edit3 size={12} />{labels.edit}</button>
          <button type="button" title={labels.tagBrowser} onClick={() => openTab({ id: 'tagBrowser', title: labels.tagBrowser, kind: 'tagBrowser' })}>{labels.browser}</button>
        </div>
        {groups.slice(0, 6).map((group) => (
          <button key={group.id} type="button" className="tree-leaf" onClick={() => openTab({ id: 'tagBrowser', title: labels.tagBrowser, kind: 'tagBrowser' })}>{group.name}</button>
        ))}
        {tags.slice(0, 10).map((tag) => (
          <button key={tag.id} type="button" className="tree-leaf tag-drag-leaf" draggable onDragStart={(event) => dragTag(event, tag)} onDoubleClick={() => addTagToActiveScreen(tag)} onClick={() => openTab({ id: 'tagBrowser', title: labels.tagBrowser, kind: 'tagBrowser' })}>
            <span>{tag.name}</span>
            <em>{tag.address} / {tag.dataFormat ?? tag.type}</em>
          </button>
        ))}
      </TreeGroup>
      <TreeRoot icon={<Cable size={15} />} label={labels.connections} count={project.connections.length} labels={labels} onClick={() => openTab({ id: 'connections', title: labels.connectionEditor, kind: 'connections' })} />
      <TreeRoot icon={<Boxes size={15} />} label={labels.symbolLibrary} count={project.symbols.length} labels={labels} onClick={() => openTab({ id: 'symbolLibrary', title: labels.symbolLibrary, kind: 'symbolLibrary' })} />
      <TreeRoot icon={<LayoutTemplate size={15} />} label={labels.templates} count={project.templates.length} labels={labels} onClick={() => openTab({ id: 'symbolLibrary', title: labels.symbolLibrary, kind: 'symbolLibrary' })} />
      <TreeRoot icon={<Bell size={15} />} label={labels.alarms} count={project.alarms.length} labels={labels} onClick={() => openTab({ id: 'alarms', title: labels.alarmEditor, kind: 'alarms' })} />
      <TreeRoot icon={<LineChart size={15} />} label={labels.trends} count={project.trends.length} labels={labels} onClick={() => openTab({ id: 'trends', title: labels.trendEditor, kind: 'trends' })} />
      <TreeRoot icon={<History size={15} />} label={labels.recipes} count={project.recipes.length} labels={labels} onClick={() => openTab({ id: 'recipes', title: labels.recipeEditor, kind: 'recipes' })} />
      <TreeRoot icon={<FileCode2 size={15} />} label={labels.scripts} count={project.scripts.length} labels={labels} onClick={() => openTab({ id: 'scripts', title: labels.scripts, kind: 'scripts' })} />
      <TreeRoot icon={<LockKeyhole size={15} />} label={labels.security} count={project.users.length} labels={labels} onClick={() => openTab({ id: 'security', title: labels.security, kind: 'security' })} />
      <TreeRoot icon={<FileImage size={15} />} label={labels.resources} count={project.studioResources.length} labels={labels} onClick={() => openTab({ id: 'resources', title: labels.resourceEditor, kind: 'resources' })} />
      <TreeRoot icon={<ShieldCheck size={15} />} label={labels.validationCenter} count={project.validationRuns.length} labels={labels} onClick={() => openTab({ id: 'validationCenter', title: labels.validationCenter, kind: 'validationCenter' })} />
    </div>
  );
}

function ObjectLibrary({ labels }: { labels: ExplorerLabels }) {
  const [query, setQuery] = React.useState('');
  const [mode, setMode] = React.useState<'favorites' | 'all'>('favorites');
  const favoriteKinds = new Set<ElementKind>(['text', 'number', 'input', 'button', 'lamp', 'switch', 'tank', 'pump', 'centrifugalPump', 'verticalPump', 'compressor', 'fan', 'valve', 'pipe', 'heatExchanger', 'conveyor', 'gauge']);
  const normalizedQuery = query.trim().toLowerCase();
  const localized = objectLibrary.map((entry) => toTemplate(entry, labels.ko));
  const filtered = localized.filter((entry) => {
    const inMode = mode === 'all' || favoriteKinds.has(entry.kind);
    return inMode && `${entry.category} ${entry.label} ${entry.kind}`.toLowerCase().includes(normalizedQuery);
  }).sort((left, right) => categoryRank(left.category, labels.ko) - categoryRank(right.category, labels.ko) || left.label.localeCompare(right.label, labels.ko ? 'ko' : 'en'));
  const categories = [...new Set(filtered.map((entry) => entry.category))];

  function addElement(entry: ObjectPlacementTemplate) {
    window.dispatchEvent(new CustomEvent<ObjectPlacementTemplate>(ADD_OBJECT_EVENT, { detail: entry }));
  }

  function dragStart(event: React.DragEvent<HTMLButtonElement>, entry: ObjectPlacementTemplate) {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(ORYX_OBJECT_MIME, JSON.stringify(entry));
    event.dataTransfer.setData('text/plain', `${entry.label} (${entry.kind})`);
    event.dataTransfer.setDragImage(createDragGhost(entry), 72, 44);
  }

  return (
    <div className="object-library-dock">
      <label className="dock-search">
        <Search size={14} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={labels.searchObjects} />
      </label>
      <div className="library-mode">
        <button type="button" className={mode === 'favorites' ? 'active' : ''} onClick={() => setMode('favorites')}>{labels.favorites}</button>
        <button type="button" className={mode === 'all' ? 'active' : ''} onClick={() => setMode('all')}>{labels.all}</button>
      </div>
      <div className="library-summary-row">
        <span>{labels.objectCount(filtered.length, localized.length)}</span>
        <span>{mode === 'favorites' ? labels.favoriteMode : labels.allMode}</span>
      </div>
      {categories.length === 0 && (
        <div className="library-empty-state compact">
          <strong>{labels.noObjectsTitle}</strong>
          <span>{labels.noObjectsBody}</span>
        </div>
      )}
      {categories.map((category) => (
        <section key={category}>
          <div className="library-category-row">
            <ChevronDown size={13} />
            <span>{category}</span>
            <em>{filtered.filter((entry) => entry.category === category).length}</em>
          </div>
          <div className="object-tile-grid">
            {filtered.filter((entry) => entry.category === category).map((entry) => (
              <button
                key={entry.kind}
                type="button"
                draggable
                onDragStart={(event) => dragStart(event, entry)}
                onClick={() => addElement(entry)}
                title={labels.objectTooltip(entry)}
              >
                <VectorSymbolThumbnail symbol={vectorMetadataForKind(entry.kind)} kind={entry.kind} label={entry.label} width={58} height={42} />
                <span>{entry.label}</span>
                <em>{labels.kindBadge(entry.kind)} · {entry.width}x{entry.height}</em>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function createDragGhost(entry: ObjectPlacementTemplate): HTMLElement {
  const ghost = document.createElement('div');
  ghost.className = 'drag-ghost';
  ghost.textContent = entry.label;
  document.body.appendChild(ghost);
  window.setTimeout(() => ghost.remove(), 0);
  return ghost;
}

function TreeGroup({ icon, label, count, children, labels }: { icon: React.ReactNode; label: string; count?: number; children: React.ReactNode; labels: ExplorerLabels }) {
  return (
    <div className="tree-group">
      <TreeRoot icon={icon} label={label} count={count} labels={labels} expanded />
      <div className="tree-children">{children}</div>
    </div>
  );
}

function TreeRoot({ icon, label, count, onClick, expanded, labels }: { icon: React.ReactNode; label: string; count?: number; onClick?: () => void; expanded?: boolean; labels: ExplorerLabels }) {
  return (
    <button type="button" className="tree-root" onClick={onClick} disabled={!onClick} title={onClick ? labels.openLabel(label) : labels.rootLabel(label)}>
      {expanded ? <ChevronDown size={13} /> : <span className="tree-spacer" />}
      {icon}
      <span>{label}</span>
      {count !== undefined && <em>{count}</em>}
    </button>
  );
}

function item(kind: ElementKind, labelKo: string, labelEn: string, categoryKo: string, categoryEn: string, width: number, height: number): LibraryItem {
  return { kind, labelKo, labelEn, categoryKo, categoryEn, width, height };
}

function toTemplate(entry: LibraryItem, ko: boolean): ObjectPlacementTemplate {
  return {
    kind: entry.kind,
    label: ko ? entry.labelKo : entry.labelEn,
    category: ko ? entry.categoryKo : entry.categoryEn,
    width: entry.width,
    height: entry.height
  };
}

function categoryRank(category: string, ko: boolean): number {
  const order = ko
    ? ['기본 오브젝트', '램프/스위치', '공정 심볼', '3D 공정 장비', '3D 탱크/용기', '3D 밸브/계장', '3D 유틸리티', '3D 물류/전장', '계측기', '데이터', '화면', '이미지/도형']
    : ['Basic Objects', 'Lamps/Switches', 'Process Symbols', '3D Process Equipment', '3D Tanks/Vessels', '3D Valve/Instrumentation', '3D Utilities', '3D Logistics/Electrical', 'Instruments', 'Data', 'Screens', 'Image/Shapes'];
  const index = order.indexOf(category);
  return index === -1 ? order.length : index;
}

type ExplorerLabels = ReturnType<typeof explorerLabels>;

function explorerLabels(locale: 'ko' | 'en') {
  const ko = locale === 'ko';
  return {
    ko,
    loading: ko ? '프로젝트 로딩 중...' : 'Loading project...',
    leftDockSplit: ko ? '프로젝트 탐색기와 오브젝트 라이브러리 높이 조절' : 'Resize Project Explorer and Object Library split',
    projectExplorer: ko ? '프로젝트 탐색기' : 'Project Explorer',
    objectLibrary: ko ? '오브젝트 라이브러리' : 'Object Library',
    objectLibraryHelp: ko ? '클릭으로 배치하거나 캔버스로 드래그하세요.' : 'Click to place or drag onto the canvas.',
    searchPlaceholder: ko ? '검색 (Ctrl+F)' : 'Search (Ctrl+F)',
    searchObjects: ko ? '오브젝트 검색' : 'Search objects',
    screens: ko ? '화면' : 'Screens',
    tags: ko ? '태그' : 'Tags',
    connections: ko ? '연결' : 'Connections',
    symbolLibrary: ko ? '심볼 라이브러리' : 'Symbol Library',
    templates: ko ? '템플릿' : 'Templates',
    alarms: ko ? '알람' : 'Alarms',
    trends: ko ? '트렌드' : 'Trends',
    recipes: ko ? '레시피' : 'Recipes',
    scripts: ko ? '스크립트' : 'Scripts',
    security: ko ? '사용자 및 보안' : 'Users and Security',
    resources: ko ? '리소스' : 'Resources',
    validationCenter: ko ? '검증 센터' : 'Validation Center',
    screenManager: ko ? '화면 관리자' : 'Screen Manager',
    tagEditor: ko ? '태그 편집기' : 'Tag Editor',
    tagBrowser: ko ? '태그 브라우저' : 'Tag Browser',
    connectionEditor: ko ? '연결 편집기' : 'Connection Editor',
    alarmEditor: ko ? '알람 편집기' : 'Alarm Editor',
    trendEditor: ko ? '트렌드 편집기' : 'Trend Editor',
    recipeEditor: ko ? '레시피 편집기' : 'Recipe Editor',
    resourceEditor: ko ? '리소스 편집기' : 'Resource Editor',
    add: ko ? '추가' : 'Add',
    manage: ko ? '관리' : 'Manage',
    edit: ko ? '편집' : 'Edit',
    browser: ko ? '브라우저' : 'Browser',
    rename: ko ? '이름 변경' : 'Rename',
    duplicate: ko ? '복제' : 'Duplicate',
    delete: ko ? '삭제' : 'Delete',
    addScreen: ko ? '새 화면 추가' : 'Add screen',
    screenNamePrompt: ko ? '새 화면 이름' : 'New screen name',
    favorites: ko ? '즐겨찾기' : 'Favorites',
    all: ko ? '모두' : 'All',
    placeObject: ko ? '클릭 배치 또는 캔버스로 드래그' : 'Click to place or drag onto canvas',
    favoriteMode: ko ? '주요 오브젝트' : 'Core objects',
    allMode: ko ? '전체 라이브러리' : 'Full library',
    noObjectsTitle: ko ? '표시할 오브젝트가 없습니다.' : 'No objects to show.',
    noObjectsBody: ko ? '검색어를 지우거나 전체 라이브러리로 전환하세요.' : 'Clear the search text or switch to the full library.',
    objectCount: (shown: number, total: number) => ko ? `${shown}/${total}개 표시` : `${shown}/${total} shown`,
    kindBadge: (kind: ElementKind) => {
      const vector = Boolean(vectorMetadataForKind(kind));
      if (vector) return ko ? '벡터' : 'Vector';
      return ko ? '표준' : 'Standard';
    },
    objectTooltip: (entry: ObjectPlacementTemplate) => ko
      ? `${entry.label} 배치 · ${entry.category} · 기본 크기 ${entry.width}x${entry.height}`
      : `Place ${entry.label} · ${entry.category} · default ${entry.width}x${entry.height}`,
    deleteScreenConfirm: (name: string) => ko ? `${name} 화면을 삭제할까요?` : `Delete screen ${name}?`,
    openLabel: (label: string) => ko ? `${label} 열기` : `Open ${label}`,
    rootLabel: (label: string) => ko ? `${label} 루트` : `${label} root`
  };
}


