import React from 'react';
import {
  AlignCenterHorizontal,
  AlignEndHorizontal,
  AlignStartVertical,
  Bell,
  Box,
  BringToFront,
  Cable,
  Clipboard,
  Copy,
  Eye,
  EyeOff,
  FileCode2,
  FileImage,
  FilePlus2,
  FolderOpen,
  Grid3X3,
  HelpCircle,
  History,
  Layers,
  LayoutTemplate,
  LifeBuoy,
  LineChart,
  Lock,
  Maximize,
  MonitorCog,
  MonitorPlay,
  Palette,
  PackageCheck,
  Play,
  Redo2,
  Save,
  Scissors,
  Search,
  SearchCheck,
  SendToBack,
  Square,
  Tags,
  Undo2,
  Unlock,
  Upload
} from 'lucide-react';
import { commandTooltip, studioCommandById } from '../../../shared/commands';
import { useStudioStore } from '../../store';
import { createTranslator, type Locale } from '../../i18n';
import { useStudioCommandExecutor } from '../../useStudioCommandExecutor';
import { themeDefinitions, type ThemeName } from '../../theme';

const menuItems = ['project', 'edit', 'view', 'insert', 'align', 'object', 'preview', 'validation', 'transfer', 'tools', 'help'] as const;
export type RibbonTab = (typeof menuItems)[number];

export function StudioTitleBar() {
  const project = useStudioStore((state) => state.project);
  const projectDirty = useStudioStore((state) => state.projectDirty);
  const locale = useStudioStore((state) => state.locale);
  const setLocale = useStudioStore((state) => state.setLocale);
  const theme = useStudioStore((state) => state.theme);
  const setTheme = useStudioStore((state) => state.setTheme);
  const t = createTranslator(locale);
  const themeLabel = locale === 'ko' ? '테마' : 'Theme';
  const themeTitle = locale === 'ko' ? 'Studio UI 테마' : 'Studio UI theme';

  return (
    <div className="studio-titlebar">
      <div className="title-left">
        <div className="brand-dot" />
        <strong>Oryx Studio</strong>
        <span>|</span>
        <span>{project?.manifest.name ?? t('loadingProject')} - Main.hmi{projectDirty ? '*' : ''}</span>
      </div>
      <div className="title-right">
        <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)} title={t('language')}>
          <option value="ko">{t('korean')}</option>
          <option value="en">{t('english')}</option>
        </select>
        <label className="theme-picker" title={themeTitle}>
          <Palette size={13} />
          <span className="theme-picker-label">{themeLabel}</span>
          <select
            className="theme-select"
            value={theme}
            onChange={(event) => setTheme(event.target.value as ThemeName)}
          >
            {Object.values(themeDefinitions).map((definition) => (
              <option key={definition.name} value={definition.name}>
                {definition.label}
              </option>
            ))}
          </select>
        </label>
        <span>eng_kim</span>
        <HelpCircle size={14} />
        <span className="window-dot">-</span>
        <span className="window-dot">□</span>
        <span className="window-dot">×</span>
      </div>
    </div>
  );
}

export function MenuTabs({ activeTab, onChange }: { activeTab: RibbonTab; onChange: (tab: RibbonTab) => void }) {
  const labels = ribbonLabels(useStudioStore((state) => state.locale));
  return (
    <nav className="menu-tabs">
      {menuItems.map((item) => (
        <button key={item} type="button" className={activeTab === item ? 'active' : ''} onClick={() => onChange(item)}>
          {labels.tabs[item]}
        </button>
      ))}
    </nav>
  );
}

export function Ribbon({ activeTab }: { activeTab: RibbonTab }) {
  const previewRunning = useStudioStore((state) => state.previewRunning);
  const locale = useStudioStore((state) => state.locale);
  const execute = useStudioCommandExecutor();
  const labels = ribbonLabels(locale);

  const commonProjectGroup = (
    <RibbonGroup label={labels.groups.project}>
      <RibbonButton icon={<FilePlus2 />} label={labels.commands.newProject} onClick={() => execute('project.new')} />
      <RibbonButton icon={<FolderOpen />} label={labels.commands.open} onClick={() => execute('project.open')} />
      <RibbonButton icon={<Save />} label={labels.commands.save} onClick={() => execute('project.save')} />
      <RibbonButton icon={<Clipboard />} label={labels.commands.saveAs} onClick={() => execute('project.saveAs')} />
    </RibbonGroup>
  );

  const groups: Record<RibbonTab, React.ReactNode> = {
    project: (
      <>
        {commonProjectGroup}
        <RibbonGroup label={labels.groups.openEditors}>
          <RibbonButton icon={<MonitorCog />} label={labels.commands.screens} onClick={() => execute('tabs.screens')} />
          <RibbonButton icon={<Tags />} label={labels.commands.tags} onClick={() => execute('tabs.tags')} />
          <RibbonButton icon={<Cable />} label={labels.commands.connections} onClick={() => execute('tabs.connections')} />
          <RibbonButton icon={<Bell />} label={labels.commands.alarms} onClick={() => execute('tabs.alarms')} />
          <RibbonButton icon={<LineChart />} label={labels.commands.trends} onClick={() => execute('tabs.trends')} />
        </RibbonGroup>
      </>
    ),
    edit: (
      <>
        <RibbonGroup label={labels.groups.history}>
          <RibbonButton icon={<Undo2 />} label={labels.commands.undo} onClick={() => execute('edit.undo')} />
          <RibbonButton icon={<Redo2 />} label={labels.commands.redo} onClick={() => execute('edit.redo')} />
        </RibbonGroup>
        <RibbonGroup label={labels.groups.clipboard}>
          <RibbonButton icon={<Scissors />} label={labels.commands.cut} onClick={() => execute('edit.cut')} />
          <RibbonButton icon={<Copy />} label={labels.commands.copy} onClick={() => execute('edit.copy')} />
          <RibbonButton icon={<Clipboard />} label={labels.commands.paste} onClick={() => execute('edit.paste')} />
          <RibbonButton icon={<Copy />} label={labels.commands.duplicate} onClick={() => execute('edit.duplicate')} />
          <RibbonButton icon={<Palette />} label={labels.commands.copyStyle} onClick={() => execute('edit.copyStyle')} />
          <RibbonButton icon={<Palette />} label={labels.commands.pasteStyle} onClick={() => execute('edit.pasteStyle')} />
        </RibbonGroup>
        <RibbonGroup label={labels.groups.delete}>
          <RibbonButton icon={<Box />} label={labels.commands.delete} onClick={() => execute('object.delete')} />
        </RibbonGroup>
      </>
    ),
    view: (
      <>
        <RibbonGroup label={labels.groups.panels}>
          <RibbonButton icon={<Tags />} label={labels.commands.tagBrowser} onClick={() => execute('tabs.tagBrowser')} />
          <RibbonButton icon={<Layers />} label={labels.commands.symbols} onClick={() => execute('tabs.symbols')} />
          <RibbonButton icon={<Search />} label={labels.commands.commandSearch} onClick={() => execute('tabs.commandPalette')} />
          <RibbonButton icon={<MonitorCog />} label={labels.commands.screenManager} onClick={() => execute('tabs.screens')} />
        </RibbonGroup>
        <RibbonGroup label={labels.groups.canvas}>
          <RibbonButton icon={<Grid3X3 />} label={labels.commands.grid} onClick={() => execute('grid.toggle')} />
          <RibbonButton icon={<Maximize />} label={labels.commands.fit} onClick={() => execute('view.fit')} />
          <RibbonButton icon={<Maximize />} label={labels.commands.layoutReset} onClick={() => execute('layout.reset')} />
        </RibbonGroup>
      </>
    ),
    insert: (
      <>
        <RibbonGroup label={labels.groups.objects}>
          <RibbonButton icon={<Layers />} label={labels.commands.symbols} onClick={() => execute('tabs.symbols')} />
          <RibbonButton icon={<LayoutTemplate />} label={labels.commands.templates} onClick={() => execute('tabs.templates')} />
          <RibbonButton icon={<FileImage />} label={labels.commands.images} onClick={() => execute('tabs.resources')} />
          <RibbonButton icon={<Tags />} label={labels.commands.tagDrop} onClick={() => execute('tabs.tagBrowser')} />
        </RibbonGroup>
        <RibbonGroup label={labels.groups.screens}>
          <RibbonButton icon={<MonitorCog />} label={labels.commands.screenManager} onClick={() => execute('tabs.screens')} />
          <RibbonButton icon={<FilePlus2 />} label={labels.commands.popupScreen} onClick={() => execute('tabs.screens')} />
          <RibbonButton icon={<LayoutTemplate />} label={labels.commands.masterScreen} onClick={() => execute('tabs.screens')} />
        </RibbonGroup>
      </>
    ),
    align: (
      <>
        <RibbonGroup label={labels.groups.align}>
          <RibbonButton icon={<AlignStartVertical />} label={labels.commands.left} onClick={() => execute('align.left')} />
          <RibbonButton icon={<AlignCenterHorizontal />} label={labels.commands.center} onClick={() => execute('align.centerX')} />
          <RibbonButton icon={<AlignEndHorizontal />} label={labels.commands.right} onClick={() => execute('align.right')} />
          <RibbonButton icon={<AlignStartVertical />} label={labels.commands.top} onClick={() => execute('align.top')} />
          <RibbonButton icon={<AlignCenterHorizontal />} label={labels.commands.middle} onClick={() => execute('align.centerY')} />
          <RibbonButton icon={<AlignEndHorizontal />} label={labels.commands.bottom} onClick={() => execute('align.bottom')} />
        </RibbonGroup>
        <RibbonGroup label={labels.groups.distribute}>
          <RibbonButton icon={<Grid3X3 />} label={labels.commands.distributeH} onClick={() => execute('distribute.horizontal')} />
          <RibbonButton icon={<Grid3X3 />} label={labels.commands.distributeV} onClick={() => execute('distribute.vertical')} />
          <RibbonButton icon={<Grid3X3 />} label={labels.commands.grid} onClick={() => execute('grid.toggle')} />
        </RibbonGroup>
      </>
    ),
    object: (
      <>
        <RibbonGroup label={labels.groups.grouping}>
          <RibbonButton icon={<BringToFront />} label={labels.commands.front} onClick={() => execute('object.bringFront')} />
          <RibbonButton icon={<SendToBack />} label={labels.commands.back} onClick={() => execute('object.sendBack')} />
          <RibbonButton icon={<Layers />} label={labels.commands.group} onClick={() => execute('object.group')} />
          <RibbonButton icon={<Box />} label={labels.commands.ungroup} onClick={() => execute('object.ungroup')} />
          <RibbonButton icon={<Maximize />} label={labels.commands.sameWidth} onClick={() => execute('object.sameWidth')} />
          <RibbonButton icon={<Maximize />} label={labels.commands.sameHeight} onClick={() => execute('object.sameHeight')} />
          <RibbonButton icon={<Redo2 />} label={labels.commands.rotate90} onClick={() => execute('object.rotate90')} />
        </RibbonGroup>
        <RibbonGroup label={labels.groups.state}>
          <RibbonButton icon={<Lock />} label={labels.commands.lock} onClick={() => execute('object.lock')} />
          <RibbonButton icon={<Unlock />} label={labels.commands.unlock} onClick={() => execute('object.unlock')} />
          <RibbonButton icon={<Eye />} label={labels.commands.show} onClick={() => execute('object.show')} />
          <RibbonButton icon={<EyeOff />} label={labels.commands.hide} onClick={() => execute('object.hide')} />
        </RibbonGroup>
      </>
    ),
    preview: (
      <RibbonGroup label={labels.groups.simulation}>
        <RibbonButton
          icon={previewRunning ? <Square /> : <Play />}
          label={previewRunning ? labels.commands.stop : labels.commands.simulator}
          active={previewRunning}
          onClick={() => execute('preview.toggle')}
        />
        <RibbonButton icon={<MonitorPlay />} label={labels.commands.preview} onClick={() => execute('preview.open')} />
        <RibbonButton icon={<Maximize />} label={labels.commands.fit} onClick={() => execute('view.fit')} />
      </RibbonGroup>
    ),
    validation: (
      <RibbonGroup label={labels.groups.validation}>
        <RibbonButton icon={<SearchCheck />} label={labels.commands.runValidation} onClick={() => execute('validation.run')} />
        <RibbonButton icon={<SearchCheck />} label={labels.commands.validationCenter} onClick={() => execute('tabs.validation')} />
        <RibbonButton icon={<Search />} label={labels.commands.search} onClick={() => execute('tabs.commandPalette')} />
      </RibbonGroup>
    ),
    transfer: (
      <RibbonGroup label={labels.groups.deployment}>
        <RibbonButton icon={<Upload />} label={labels.commands.transfer} onClick={() => execute('transfer.deploy')} />
        <RibbonButton icon={<PackageCheck />} label={labels.commands.package} onClick={() => execute('transfer.package')} />
        <RibbonButton icon={<PackageCheck />} label={labels.commands.runtimeBundle} onClick={() => execute('transfer.package')} />
      </RibbonGroup>
    ),
    tools: (
      <RibbonGroup label={labels.groups.tools}>
        <RibbonButton icon={<Tags />} label={labels.commands.tags} onClick={() => execute('tabs.tagBrowser')} />
        <RibbonButton icon={<Cable />} label={labels.commands.connections} onClick={() => execute('tabs.connections')} />
        <RibbonButton icon={<History />} label={labels.commands.recipes} onClick={() => execute('tabs.recipes')} />
        <RibbonButton icon={<FileImage />} label={labels.commands.resources} onClick={() => execute('tabs.resources')} />
        <RibbonButton icon={<Lock />} label={labels.commands.security} onClick={() => execute('tabs.security')} />
        <RibbonButton icon={<FileCode2 />} label={labels.commands.scripts} onClick={() => execute('tabs.scripts')} />
        <RibbonButton icon={<Search />} label={labels.commands.search} onClick={() => execute('tabs.commandPalette')} />
      </RibbonGroup>
    ),
    help: (
      <RibbonGroup label={labels.groups.help}>
        <RibbonButton icon={<LifeBuoy />} label={labels.commands.manual} commandId="help.manual" planned />
        <RibbonButton icon={<SearchCheck />} label={labels.commands.validationDocs} onClick={() => execute('tabs.validation')} />
        <RibbonButton icon={<HelpCircle />} label={labels.commands.about} commandId="help.about" planned />
      </RibbonGroup>
    )
  };

  return (
    <div className="studio-ribbon" aria-label={`${labels.tabs[activeTab]} ribbon`}>
      {groups[activeTab]}
    </div>
  );
}

function RibbonGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="studio-ribbon-group">
      <div>{children}</div>
      <span>{label}</span>
    </section>
  );
}

function RibbonButton({
  icon,
  label,
  commandId,
  onClick,
  active,
  disabled,
  planned
}: {
  icon: React.ReactElement;
  label: string;
  commandId?: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  planned?: boolean;
}) {
  const pushFeedback = useStudioStore((state) => state.pushFeedback);
  const locale = useStudioStore((state) => state.locale);
  const labels = ribbonLabels(locale);
  const command = commandId ? studioCommandById.get(commandId) : undefined;
  const status = command?.status ?? (planned ? 'planned' : disabled ? 'disabled' : 'enabled');
  const unavailable = status !== 'enabled';
  const title = commandId ? commandTooltip(commandId, label) : planned ? `${label} - ${labels.planned}` : disabled ? `${label} - ${labels.disabled}` : label;

  function handleClick() {
    if (unavailable) {
      pushFeedback({
        severity: status === 'planned' ? 'info' : 'warning',
        source: command?.category ?? labels.ribbon,
        message: command?.disabledReason ?? `${label} ${labels.plannedMessage}`,
        commandId
      });
      return;
    }
    onClick?.();
  }

  return (
    <button
      type="button"
      className={['ribbon-tool', active ? 'active' : '', unavailable ? status : ''].filter(Boolean).join(' ')}
      onClick={handleClick}
      title={title}
      aria-disabled={unavailable}
      data-command-status={status}
    >
      {React.cloneElement(icon, { size: 18 } as { size: number })}
      <span>{label}</span>
      {unavailable && <em>{status === 'planned' ? labels.planned : labels.disabled}</em>}
    </button>
  );
}

function ribbonLabels(locale: Locale) {
  const ko = locale === 'ko';
  return {
    ribbon: ko ? '리본' : 'Ribbon',
    planned: ko ? '준비 중' : 'Planned',
    disabled: ko ? '비활성' : 'Disabled',
    plannedMessage: ko ? '기능은 아직 준비 중입니다.' : 'is not ready yet.',
    tabs: {
      project: ko ? '프로젝트' : 'Project',
      edit: ko ? '편집' : 'Edit',
      view: ko ? '보기' : 'View',
      insert: ko ? '삽입' : 'Insert',
      align: ko ? '정렬' : 'Align',
      object: ko ? '오브젝트' : 'Object',
      preview: ko ? '미리보기' : 'Preview',
      validation: ko ? '검증' : 'Validation',
      transfer: ko ? '전송' : 'Transfer',
      tools: ko ? '도구' : 'Tools',
      help: ko ? '도움말' : 'Help'
    } satisfies Record<RibbonTab, string>,
    groups: {
      project: ko ? '프로젝트' : 'Project',
      openEditors: ko ? '편집기 열기' : 'Open Editors',
      history: ko ? '실행' : 'History',
      clipboard: ko ? '클립보드' : 'Clipboard',
      delete: ko ? '삭제' : 'Delete',
      panels: ko ? '패널' : 'Panels',
      canvas: ko ? '캔버스' : 'Canvas',
      objects: ko ? '오브젝트' : 'Objects',
      screens: ko ? '화면' : 'Screens',
      align: ko ? '정렬' : 'Align',
      distribute: ko ? '분포/그리드' : 'Distribute/Grid',
      grouping: ko ? '그룹/순서' : 'Group/Order',
      state: ko ? '상태' : 'State',
      simulation: ko ? '시뮬레이션' : 'Simulation',
      validation: ko ? '검증' : 'Validation',
      deployment: ko ? '배포' : 'Deployment',
      tools: ko ? '도구' : 'Tools',
      help: ko ? '도움말' : 'Help'
    },
    commands: {
      newProject: ko ? '새로 만들기' : 'New',
      open: ko ? '열기' : 'Open',
      save: ko ? '저장' : 'Save',
      saveAs: ko ? '다른 이름' : 'Save As',
      screens: ko ? '화면' : 'Screens',
      tags: ko ? '태그' : 'Tags',
      connections: ko ? '연결' : 'Connections',
      alarms: ko ? '알람' : 'Alarms',
      trends: ko ? '트렌드' : 'Trends',
      undo: ko ? '실행 취소' : 'Undo',
      redo: ko ? '다시 실행' : 'Redo',
      cut: ko ? '잘라내기' : 'Cut',
      copy: ko ? '복사' : 'Copy',
      paste: ko ? '붙여넣기' : 'Paste',
      duplicate: ko ? '복제' : 'Duplicate',
      copyStyle: ko ? '스타일 복사' : 'Copy Style',
      pasteStyle: ko ? '스타일 적용' : 'Paste Style',
      delete: ko ? '삭제' : 'Delete',
      tagBrowser: ko ? '태그 브라우저' : 'Tag Browser',
      symbols: ko ? '심볼' : 'Symbols',
      commandSearch: ko ? '명령/검색' : 'Command/Search',
      screenManager: ko ? '화면 관리자' : 'Screen Manager',
      grid: ko ? '그리드' : 'Grid',
      fit: ko ? '맞춤' : 'Fit',
      layoutReset: ko ? '레이아웃 초기화' : 'Reset Layout',
      templates: ko ? '템플릿' : 'Templates',
      images: ko ? '이미지' : 'Images',
      tagDrop: ko ? '태그 끌어넣기' : 'Tag Drop',
      popupScreen: ko ? '팝업 화면' : 'Popup Screen',
      masterScreen: ko ? '마스터' : 'Master',
      left: ko ? '왼쪽' : 'Left',
      center: ko ? '가운데' : 'Center',
      right: ko ? '오른쪽' : 'Right',
      top: ko ? '위쪽' : 'Top',
      middle: ko ? '중앙' : 'Middle',
      bottom: ko ? '아래쪽' : 'Bottom',
      distributeH: ko ? '가로 분포' : 'Distribute H',
      distributeV: ko ? '세로 분포' : 'Distribute V',
      front: ko ? '앞으로' : 'Bring Front',
      back: ko ? '뒤로' : 'Send Back',
      group: ko ? '그룹' : 'Group',
      ungroup: ko ? '그룹 해제' : 'Ungroup',
      sameWidth: ko ? '같은 폭' : 'Same Width',
      sameHeight: ko ? '같은 높이' : 'Same Height',
      rotate90: ko ? '90도 회전' : 'Rotate 90',
      lock: ko ? '잠금' : 'Lock',
      unlock: ko ? '잠금 해제' : 'Unlock',
      show: ko ? '보이기' : 'Show',
      hide: ko ? '숨기기' : 'Hide',
      stop: ko ? '중지' : 'Stop',
      simulator: ko ? '시뮬레이터' : 'Simulator',
      preview: ko ? '미리보기' : 'Preview',
      runValidation: ko ? '검증 실행' : 'Run Validation',
      validationCenter: ko ? '검증 센터' : 'Validation Center',
      search: ko ? '검색' : 'Search',
      transfer: ko ? '전송' : 'Transfer',
      package: ko ? '패키지' : 'Package',
      runtimeBundle: ko ? 'Runtime 번들' : 'Runtime Bundle',
      recipes: ko ? '레시피' : 'Recipes',
      resources: ko ? '리소스' : 'Resources',
      security: ko ? '보안' : 'Security',
      scripts: ko ? '스크립트' : 'Scripts',
      manual: ko ? '사용 설명서' : 'Manual',
      validationDocs: ko ? '검증 문서' : 'Validation Docs',
      about: ko ? '정보' : 'About'
    }
  };
}
