import type {
  AlarmRule,
  DockLayout,
  DriverConnection,
  ElementAction,
  HmiElement,
  HmiScreen,
  RecipeDefinition,
  ReportDefinition,
  RuntimeProfile,
  ScriptDefinition,
  ShortcutBinding,
  StudioProject,
  StudioTag,
  SymbolDefinition,
  TagGroup,
  TemplateDefinition,
  TrendGroup,
  UserAccount
} from '../shared/types';
import { defaultEditorLibraryPreference, vectorSymbolDefinitions } from '../shared/vectorSymbols';

type PurifiedWaterProjectOptions = {
  name?: string;
  width?: number;
  height?: number;
  backgroundColor?: string;
  xgtHost?: string;
  xgtPort?: number;
  now?: number;
};

const screenIds = {
  overview: 'screen-pw-overview',
  generation: 'screen-pw-generation',
  storage: 'screen-pw-storage',
  loop: 'screen-pw-loop',
  pou: 'screen-pw-pou',
  alarms: 'screen-pw-alarms',
  trends: 'screen-pw-trends',
  records: 'screen-pw-records'
} as const;

const pwBackground = '#d8dde1';
const pwPanel = '#eef1f3';
const pwLine = '#6f7f89';
const pwText = '#24313a';
const pwMuted = '#687580';
const pwAlarm = '#d85c51';
const pwWarning = '#d6a13d';
const pwGood = '#67737c';
const pwAccent = '#2f6f8f';

export function createPurifiedWaterProject(options: PurifiedWaterProjectOptions = {}): StudioProject {
  const now = options.now ?? Date.now();
  const width = options.width ?? 1920;
  const height = options.height ?? 1080;
  const backgroundColor = options.backgroundColor ?? pwBackground;
  const tags = purifiedWaterTags(now);
  const screens = purifiedWaterScreens(now, width, height, backgroundColor);

  return {
    manifest: {
      id: `project-pw-${now}`,
      name: options.name?.trim() || 'Oryx Purified Water ISA-101',
      version: '1.0.0',
      schemaVersion: 3,
      createdAt: now,
      updatedAt: now
    },
    connections: purifiedWaterConnections(options),
    tagGroups: purifiedWaterTagGroups(),
    tagUdts: [
      {
        id: 'udt-pw-pump',
        name: 'PwPump',
        description: 'Purified water pump state/command/value model.',
        members: [
          { id: 'member-run', name: 'RUN', type: 'boolean', bitIndex: 0 },
          { id: 'member-cmd', name: 'CMD', type: 'boolean', bitIndex: 1 },
          { id: 'member-fault', name: 'FAULT', type: 'boolean', bitIndex: 2 },
          { id: 'member-current', name: 'CURRENT', type: 'number', addressOffset: 2, unit: 'A' }
        ]
      }
    ],
    tags,
    screens,
    symbols: purifiedWaterSymbols(now),
    vectorSymbols: vectorSymbolDefinitions,
    symbolFavorites: defaultEditorLibraryPreference.favoriteSymbolIds.map((symbolId) => ({ symbolId, updatedAt: now })),
    editorLibraryPreference: { ...defaultEditorLibraryPreference, updatedAt: now },
    templates: purifiedWaterTemplates(),
    alarms: purifiedWaterAlarms(),
    trends: purifiedWaterTrends(),
    users: defaultUsers(),
    runtimeProfiles: purifiedWaterRuntimeProfiles(),
    deploymentProfiles: [{ id: 'deploy-pw-pilot', name: 'PW Runtime Bundle', runtimeProfileId: 'runtime-pw-default', outputName: 'oryx-purified-water.oryxrt' }],
    studioResources: [],
    scripts: purifiedWaterScripts(now),
    recipes: purifiedWaterRecipes(),
    reports: purifiedWaterReports(),
    localizationTables: [
      {
        id: 'loc-pw-ko',
        locale: 'ko-KR',
        entries: {
          'pw.overview.title': '정제수 제조·분배 Overview',
          'pw.nav.overview': 'Overview',
          'pw.nav.generation': '제조',
          'pw.nav.storage': '저장',
          'pw.nav.loop': '분배 Loop',
          'pw.nav.pou': 'POU',
          'pw.nav.alarms': '알람',
          'pw.nav.trends': '트렌드',
          'pw.nav.records': 'Part 11 기록'
        },
        updatedAt: now
      },
      {
        id: 'loc-pw-en',
        locale: 'en-US',
        entries: {
          'pw.overview.title': 'Purified Water Generation and Distribution',
          'pw.nav.overview': 'Overview',
          'pw.nav.generation': 'Generation',
          'pw.nav.storage': 'Storage',
          'pw.nav.loop': 'Loop',
          'pw.nav.pou': 'POU',
          'pw.nav.alarms': 'Alarms',
          'pw.nav.trends': 'Trends',
          'pw.nav.records': 'Part 11 Records'
        },
        updatedAt: now
      }
    ],
    dockLayout: defaultDockLayout(now),
    shortcuts: defaultShortcuts(),
    validationRuns: [],
    resources: []
  };
}

function purifiedWaterConnections(options: PurifiedWaterProjectOptions): DriverConnection[] {
  return [
    {
      id: 'conn-pw-sim',
      name: 'Simulated PW Driver',
      type: 'simulated',
      enabled: true,
      scanCycleMs: 750,
      preset: 'generic-modbus',
      settings: { mode: 'purified-water-isa101' }
    },
    {
      id: 'conn-ls-xgk-xgt',
      name: 'LS XGK XGT Server Read Only',
      type: 'xgt-tcp',
      enabled: false,
      scanCycleMs: 500,
      preset: 'ls-xgk-xgt-tcp',
      settings: {
        host: options.xgtHost ?? '192.168.0.210',
        port: options.xgtPort ?? 2004,
        timeoutMs: 1500,
        readOnly: true
      }
    }
  ];
}

function purifiedWaterTagGroups(): TagGroup[] {
  return [
    { id: 'group-pw', name: 'PW', description: 'Purified water project root' },
    { id: 'group-pw-gen', name: 'PW/GEN', parentId: 'group-pw', description: 'Generation train: feed, RO, EDI, UV' },
    { id: 'group-pw-tank', name: 'PW/TANK', parentId: 'group-pw', description: 'PW storage tank' },
    { id: 'group-pw-loop', name: 'PW/LOOP', parentId: 'group-pw', description: 'Supply and return loop' },
    { id: 'group-pw-quality', name: 'PW/QUALITY', parentId: 'group-pw', description: 'Conductivity, TOC, temperature quality points' },
    { id: 'group-pw-pou', name: 'PW/POU', parentId: 'group-pw', description: 'Points of use' },
    { id: 'group-pw-system', name: 'PW/SYSTEM', parentId: 'group-pw', description: 'Runtime, communication, and mode tags' },
    { id: 'group-pw-part11', name: 'PW/PART11', parentId: 'group-pw', description: 'Validated-use evidence status' },
    { id: 'group-pw-xgt', name: 'PW/XGT_TEST', parentId: 'group-pw', description: 'Read-only LS XGK XGT Server smoke tags' }
  ];
}

function purifiedWaterTags(now: number): StudioTag[] {
  const sim = 'conn-pw-sim';
  const xgt = 'conn-ls-xgk-xgt';
  return [
    tag(now, 'tag-pw-system-ready', 'PW.SYSTEM_READY', 'boolean', 'SIM:SYSTEM_READY', 1, '', 0, 1, sim, 'group-pw-system', { simulator: 'manual' }),
    tag(now, 'tag-pw-comms-ok', 'PW.COMMS_OK', 'boolean', 'SIM:COMMS_OK', 1, '', 0, 1, sim, 'group-pw-system', { simulator: 'manual' }),
    tag(now, 'tag-pw-records-ok', 'PW.RUNTIME_RECORDS_OK', 'boolean', 'SIM:RECORDS_OK', 1, '', 0, 1, sim, 'group-pw-part11', { simulator: 'manual' }),
    tag(now, 'tag-pw-sanitization', 'PW.SYSTEM.SANITIZATION_MODE', 'boolean', 'SIM:SANITIZE_MODE', 0, '', 0, 1, sim, 'group-pw-system', { writable: true, simulator: 'manual' }),
    tag(now, 'tag-pw-feed-level', 'PW.GEN.FEED_LEVEL', 'number', 'SIM:FEED_LEVEL', 64, '%', 0, 100, sim, 'group-pw-gen', { simulator: 'pwFeedLevel' }),
    tag(now, 'tag-pw-ro-pressure', 'PW.GEN.RO_PRESSURE', 'number', 'SIM:RO_PRESSURE', 6.2, 'bar', 0, 16, sim, 'group-pw-gen', { simulator: 'pwRoPressure', dataFormat: 'real32' }),
    tag(now, 'tag-pw-ro-flow', 'PW.GEN.RO_PERMEATE_FLOW', 'number', 'SIM:RO_FLOW', 4.8, 'm3/h', 0, 12, sim, 'group-pw-gen', { simulator: 'pwRoFlow', dataFormat: 'real32' }),
    tag(now, 'tag-pw-edi-cond', 'PW.GEN.EDI_CONDUCTIVITY', 'number', 'SIM:EDI_COND', 0.28, 'uS/cm', 0, 5, sim, 'group-pw-gen', { simulator: 'pwConductivity', dataFormat: 'real32' }),
    tag(now, 'tag-pw-uv-on', 'PW.GEN.UV_ON', 'boolean', 'SIM:UV_ON', 1, '', 0, 1, sim, 'group-pw-gen', { simulator: 'manual' }),
    tag(now, 'tag-pw-tank-level', 'PW.TANK.LEVEL', 'number', 'SIM:TANK_LEVEL', 72, '%', 0, 100, sim, 'group-pw-tank', { simulator: 'pwTankLevel', dataFormat: 'real32' }),
    tag(now, 'tag-pw-tank-temp', 'PW.TANK.TEMP', 'number', 'SIM:TANK_TEMP', 24.8, 'C', 0, 95, sim, 'group-pw-tank', { simulator: 'pwTankTemp', dataFormat: 'real32' }),
    tag(now, 'tag-pw-loop-supply-pressure', 'PW.LOOP.SUPPLY_PRESSURE', 'number', 'SIM:SUPPLY_PRESS', 3.2, 'bar', 0, 8, sim, 'group-pw-loop', { simulator: 'pwLoopPressure', dataFormat: 'real32' }),
    tag(now, 'tag-pw-loop-return-pressure', 'PW.LOOP.RETURN_PRESSURE', 'number', 'SIM:RETURN_PRESS', 2.6, 'bar', 0, 8, sim, 'group-pw-loop', { simulator: 'pwReturnPressure', dataFormat: 'real32' }),
    tag(now, 'tag-pw-loop-flow', 'PW.LOOP.FLOW', 'number', 'SIM:LOOP_FLOW', 5.4, 'm3/h', 0, 15, sim, 'group-pw-loop', { simulator: 'pwLoopFlow', dataFormat: 'real32' }),
    tag(now, 'tag-pw-loop-return-temp', 'PW.LOOP.RETURN_TEMP', 'number', 'SIM:RETURN_TEMP', 25.2, 'C', 0, 95, sim, 'group-pw-loop', { simulator: 'pwReturnTemp', dataFormat: 'real32' }),
    tag(now, 'tag-pw-quality-cond', 'PW.QUALITY.CONDUCTIVITY', 'number', 'SIM:COND', 0.42, 'uS/cm', 0, 5, sim, 'group-pw-quality', { simulator: 'pwConductivity', dataFormat: 'real32' }),
    tag(now, 'tag-pw-quality-toc', 'PW.QUALITY.TOC', 'number', 'SIM:TOC', 38, 'ppb', 0, 500, sim, 'group-pw-quality', { simulator: 'pwToc', dataFormat: 'real32' }),
    tag(now, 'tag-pw-pump-run', 'PW.PUMP.RUN', 'boolean', 'SIM:PUMP_RUN', 1, '', 0, 1, sim, 'group-pw-loop', { simulator: 'manual', udtId: 'udt-pw-pump', memberPath: 'RUN' }),
    tag(now, 'tag-pw-pump-cmd', 'PW.PUMP.CMD', 'boolean', 'SIM:PUMP_CMD', 1, '', 0, 1, sim, 'group-pw-loop', { writable: true, simulator: 'manual', udtId: 'udt-pw-pump', memberPath: 'CMD' }),
    tag(now, 'tag-pw-pump-fault', 'PW.PUMP.FAULT', 'boolean', 'SIM:PUMP_FAULT', 0, '', 0, 1, sim, 'group-pw-loop', { simulator: 'manual', udtId: 'udt-pw-pump', memberPath: 'FAULT' }),
    tag(now, 'tag-pw-pump-current', 'PW.PUMP.CURRENT', 'number', 'SIM:PUMP_CURRENT', 10.5, 'A', 0, 60, sim, 'group-pw-loop', { simulator: 'pwPumpCurrent', dataFormat: 'real32', udtId: 'udt-pw-pump', memberPath: 'CURRENT' }),
    tag(now, 'tag-pw-valve-feed', 'PW.VALVE.FEED_OPEN', 'boolean', 'SIM:FEED_VALVE_OPEN', 1, '', 0, 1, sim, 'group-pw-gen', { simulator: 'manual' }),
    tag(now, 'tag-pw-valve-return', 'PW.VALVE.LOOP_RETURN_OPEN', 'boolean', 'SIM:RETURN_VALVE_OPEN', 1, '', 0, 1, sim, 'group-pw-loop', { simulator: 'manual' }),
    tag(now, 'tag-pw-pou-01', 'PW.POU.01.OPEN', 'boolean', 'SIM:POU_01_OPEN', 0, '', 0, 1, sim, 'group-pw-pou', { writable: true, simulator: 'manual' }),
    tag(now, 'tag-pw-pou-02', 'PW.POU.02.OPEN', 'boolean', 'SIM:POU_02_OPEN', 1, '', 0, 1, sim, 'group-pw-pou', { writable: true, simulator: 'manual' }),
    tag(now, 'tag-pw-pou-03', 'PW.POU.03.OPEN', 'boolean', 'SIM:POU_03_OPEN', 0, '', 0, 1, sim, 'group-pw-pou', { writable: true, simulator: 'manual' }),
    tag(now, 'tag-xgt-d200', 'PW.XGT.D200_UINT16', 'number', 'D200', 0, '', 0, 65535, xgt, 'group-pw-xgt', { dataFormat: 'uint16', simulator: 'manual', quality: 'stale' }),
    tag(now, 'tag-xgt-d202', 'PW.XGT.D202_REAL', 'number', 'D202', 0, '', -999999, 999999, xgt, 'group-pw-xgt', { dataFormat: 'real32', wordOrder: 'low-high', simulator: 'manual', quality: 'stale' }),

    // Compatibility tags keep existing verification flows and old user projects from breaking while the default sample moves to PW.
    tag(now, 'tag-compat-level', 'TANK_LEVEL', 'number', 'SIM:COMPAT_TANK_LEVEL', 91, '%', 0, 100, sim, 'group-pw-system', { simulator: 'tankLevel', virtualTag: true }),
    tag(now, 'tag-compat-pump', 'PUMP_RUNNING', 'boolean', 'SIM:COMPAT_PUMP_RUNNING', 1, '', 0, 1, sim, 'group-pw-system', { writable: true, simulator: 'manual', virtualTag: true }),
    tag(now, 'tag-compat-valve', 'VALVE_OPEN', 'boolean', 'SIM:COMPAT_VALVE_OPEN', 1, '', 0, 1, sim, 'group-pw-system', { writable: true, simulator: 'manual', virtualTag: true }),
    tag(now, 'tag-compat-flow', 'FLOW_RATE', 'number', 'SIM:COMPAT_FLOW', 5.2, 'm3/h', 0, 15, sim, 'group-pw-system', { simulator: 'pwLoopFlow', virtualTag: true }),
    tag(now, 'tag-compat-pressure', 'PRESSURE', 'number', 'SIM:COMPAT_PRESSURE', 3.1, 'bar', 0, 8, sim, 'group-pw-system', { simulator: 'pwLoopPressure', virtualTag: true }),
    tag(now, 'tag-compat-temp', 'TEMPERATURE', 'number', 'SIM:COMPAT_TEMP', 25.5, 'C', 0, 95, sim, 'group-pw-system', { simulator: 'pwReturnTemp', virtualTag: true })
  ];
}

function tag(
  now: number,
  id: string,
  name: string,
  type: StudioTag['type'],
  address: string,
  value: number | string,
  unit: string,
  min: number,
  max: number,
  connectionId: string,
  groupId: string,
  options: Partial<StudioTag> = {}
): StudioTag {
  return {
    id,
    name,
    type,
    dataFormat: options.dataFormat ?? (type === 'boolean' ? 'bool' : type === 'string' ? 'string' : 'real32'),
    wordOrder: options.wordOrder ?? 'low-high',
    connectionId,
    address,
    scanCycleMs: options.scanCycleMs ?? 750,
    readable: options.readable ?? true,
    writable: options.writable ?? false,
    initialValue: value,
    value,
    quality: options.quality ?? 'good',
    diagnostic: options.diagnostic ?? '',
    groupId,
    udtId: options.udtId,
    memberPath: options.memberPath,
    systemTag: options.systemTag,
    virtualTag: options.virtualTag,
    addressModel: options.addressModel,
    unit,
    min,
    max,
    simulator: options.simulator ?? 'manual',
    updatedAt: now
  };
}

function purifiedWaterScreens(now: number, width: number, height: number, backgroundColor: string): HmiScreen[] {
  return [
    screen(screenIds.overview, 'Overview', width, height, backgroundColor, now, overviewElements(height)),
    screen(screenIds.generation, 'Generation', width, height, backgroundColor, now, generationElements(height)),
    screen(screenIds.storage, 'Storage', width, height, backgroundColor, now, storageElements(height)),
    screen(screenIds.loop, 'Distribution Loop', width, height, backgroundColor, now, loopElements(height)),
    screen(screenIds.pou, 'POU', width, height, backgroundColor, now, pouElements(height)),
    screen(screenIds.alarms, 'Alarms', width, height, backgroundColor, now, alarmElements(height)),
    screen(screenIds.trends, 'Trends', width, height, backgroundColor, now, trendElements(height)),
    screen(screenIds.records, 'Part 11 Records', width, height, backgroundColor, now, recordElements(height))
  ];
}

function screen(id: string, name: string, width: number, height: number, backgroundColor: string, now: number, elements: HmiElement[]): HmiScreen {
  return { id, name, screenType: 'base', width, height, backgroundColor, layers: ['Background', 'Process', 'Measurements', 'Navigation'], elements, updatedAt: now };
}

function overviewElements(screenHeight: number): HmiElement[] {
  return [
    text('pw-title', 56, 52, 760, 56, '정제수 제조·분배 Overview', 31),
    text('pw-subtitle', 60, 103, 740, 34, 'Feed Tank → RO → EDI/Polisher → UV → PW Tank → Distribution Loop → POU', 16, pwMuted),
    statusPanel('pw-status', 58, 162),
    numberCard('pw-cond', 58, 386, 235, 94, 'Loop Conductivity', 'PW.QUALITY.CONDUCTIVITY', pwWarning),
    numberCard('pw-toc', 58, 500, 235, 94, 'TOC', 'PW.QUALITY.TOC', pwMuted),
    numberCard('pw-flow', 58, 614, 235, 94, 'Loop Flow', 'PW.LOOP.FLOW', pwMuted),
    tank('feed-tank', 360, 270, 170, 335, 'PW.GEN.FEED_LEVEL'),
    text('feed-title', 356, 230, 184, 32, 'Feed Tank', 18),
    pipe('pipe-feed-ro', 520, 424, 190, 36),
    processBlock('ro-block', 720, 330, 165, 170, 'RO', 'PW.GEN.RO_PRESSURE'),
    pipe('pipe-ro-edi', 876, 424, 150, 36),
    processBlock('edi-block', 1030, 330, 185, 170, 'EDI / Polisher', 'PW.GEN.EDI_CONDUCTIVITY'),
    pipe('pipe-edi-uv', 1215, 424, 130, 36),
    processBlock('uv-block', 1350, 330, 145, 170, 'UV', 'PW.GEN.UV_ON'),
    pipe('pipe-uv-tank', 1490, 424, 130, 36),
    tank('pw-tank', 1615, 215, 210, 430, 'PW.TANK.LEVEL'),
    text('tank-title', 1608, 178, 245, 32, 'PW Storage Tank', 18),
    pump('dist-pump', 815, 660, 245, 150, 'PW.PUMP.RUN'),
    text('pump-title', 838, 628, 220, 28, 'Distribution Pump', 17),
    pipe('pipe-loop-supply', 1045, 707, 555, 38),
    valve('return-valve', 1470, 790, 155, 120, 'PW.VALVE.LOOP_RETURN_OPEN'),
    pipe('pipe-loop-return', 560, 850, 910, 36),
    numberCard('pw-pressure', 1620, 700, 215, 86, 'Supply Pressure', 'PW.LOOP.SUPPLY_PRESSURE', pwMuted),
    lamp('pump-fault', 1630, 810, 200, 50, 'Pump Fault', 'PW.PUMP.FAULT', pwAlarm),
    button('pw-pump-start', 760, 860, 180, 62, 'Pump Start', 'PW.PUMP.CMD', 1, '#607080'),
    button('pw-pump-stop', 960, 860, 180, 62, 'Pump Stop', 'PW.PUMP.CMD', 0, '#7b6a66'),
    ...nav(screenIds.overview, screenHeight)
  ];
}

function generationElements(screenHeight: number): HmiElement[] {
  return [
    text('gen-title', 56, 54, 520, 54, 'Generation Train', 31),
    tank('gen-feed', 210, 255, 210, 420, 'PW.GEN.FEED_LEVEL'),
    processBlock('gen-ro', 560, 320, 240, 210, 'RO Skid', 'PW.GEN.RO_PRESSURE'),
    processBlock('gen-edi', 900, 320, 260, 210, 'EDI / Polisher', 'PW.GEN.EDI_CONDUCTIVITY'),
    processBlock('gen-uv', 1270, 320, 200, 210, 'UV Reactor', 'PW.GEN.UV_ON'),
    pipe('gen-pipe-1', 410, 438, 160, 38),
    pipe('gen-pipe-2', 790, 438, 120, 38),
    pipe('gen-pipe-3', 1152, 438, 128, 38),
    numberCard('gen-pressure', 560, 585, 230, 90, 'RO Pressure', 'PW.GEN.RO_PRESSURE', pwMuted),
    numberCard('gen-flow', 820, 585, 230, 90, 'Permeate Flow', 'PW.GEN.RO_PERMEATE_FLOW', pwMuted),
    numberCard('gen-conductivity', 1080, 585, 250, 90, 'EDI Conductivity', 'PW.GEN.EDI_CONDUCTIVITY', pwWarning),
    lamp('gen-uv-status', 1360, 585, 210, 54, 'UV On', 'PW.GEN.UV_ON', pwGood),
    ...nav(screenIds.generation, screenHeight)
  ];
}

function storageElements(screenHeight: number): HmiElement[] {
  return [
    text('storage-title', 56, 54, 520, 54, 'PW Storage Tank', 31),
    tank('storage-tank', 360, 180, 360, 670, 'PW.TANK.LEVEL'),
    numberCard('storage-level', 840, 210, 240, 94, 'Level', 'PW.TANK.LEVEL', pwMuted),
    numberCard('storage-temp', 1110, 210, 240, 94, 'Tank Temp', 'PW.TANK.TEMP', pwMuted),
    lamp('storage-sanitize', 840, 345, 250, 56, 'Sanitization Mode', 'PW.SYSTEM.SANITIZATION_MODE', pwWarning),
    alarmPanel('storage-alarm-panel', 840, 460, 720, 260),
    ...nav(screenIds.storage, screenHeight)
  ];
}

function loopElements(screenHeight: number): HmiElement[] {
  return [
    text('loop-title', 56, 54, 620, 54, 'Distribution Loop', 31),
    pump('loop-pump', 280, 330, 300, 185, 'PW.PUMP.RUN'),
    pipe('loop-supply', 560, 400, 1050, 40),
    pipe('loop-return', 560, 700, 1050, 40),
    valve('loop-return-valve', 1435, 520, 170, 130, 'PW.VALVE.LOOP_RETURN_OPEN'),
    numberCard('loop-flow', 650, 250, 230, 90, 'Loop Flow', 'PW.LOOP.FLOW', pwMuted),
    numberCard('loop-supply-pressure', 900, 250, 240, 90, 'Supply Pressure', 'PW.LOOP.SUPPLY_PRESSURE', pwMuted),
    numberCard('loop-return-pressure', 1160, 250, 240, 90, 'Return Pressure', 'PW.LOOP.RETURN_PRESSURE', pwMuted),
    numberCard('loop-return-temp', 1420, 250, 230, 90, 'Return Temp', 'PW.LOOP.RETURN_TEMP', pwMuted),
    numberCard('loop-cond', 650, 790, 250, 90, 'Return Conductivity', 'PW.QUALITY.CONDUCTIVITY', pwWarning),
    button('loop-sanitize-on', 940, 790, 220, 62, 'Sanitize Enable', 'PW.SYSTEM.SANITIZATION_MODE', 1, '#6f7378'),
    button('loop-sanitize-off', 1180, 790, 220, 62, 'Sanitize Stop', 'PW.SYSTEM.SANITIZATION_MODE', 0, '#7a6b67'),
    ...nav(screenIds.loop, screenHeight)
  ];
}

function pouElements(screenHeight: number): HmiElement[] {
  return [
    text('pou-title', 56, 54, 520, 54, 'Points of Use', 31),
    ...[0, 1, 2].flatMap((index) => {
      const tagName = `PW.POU.0${index + 1}.OPEN`;
      const x = 260 + index * 420;
      return [
        processBlock(`pou-${index + 1}`, x, 265, 280, 190, `POU-${index + 1}`, tagName),
        lamp(`pou-lamp-${index + 1}`, x + 30, 500, 220, 54, 'Valve Open', tagName, pwGood),
        button(`pou-button-${index + 1}`, x + 30, 585, 220, 60, 'Toggle POU', tagName, 1, '#607080')
      ];
    }),
    ...nav(screenIds.pou, screenHeight)
  ];
}

function alarmElements(screenHeight: number): HmiElement[] {
  return [
    text('alarm-title', 56, 54, 520, 54, 'Alarms', 31),
    alarmPanel('alarm-summary', 80, 170, 810, 360),
    historyPanel('alarm-history', 80, 570, 810, 260, 'Alarm History'),
    numberCard('alarm-cond', 1010, 170, 250, 92, 'Conductivity', 'PW.QUALITY.CONDUCTIVITY', pwWarning),
    numberCard('alarm-pressure', 1290, 170, 250, 92, 'Loop Pressure', 'PW.LOOP.SUPPLY_PRESSURE', pwMuted),
    lamp('alarm-comm', 1010, 310, 240, 54, 'Communication OK', 'PW.COMMS_OK', pwGood),
    text('alarm-note', 1010, 435, 650, 96, 'Alarm acknowledge in Runtime requires re-authentication, meaning, reason/comment, audit event, electronic record, and signature hash.', 18, pwText),
    ...nav(screenIds.alarms, screenHeight)
  ];
}

function trendElements(screenHeight: number): HmiElement[] {
  return [
    text('trend-title', 56, 54, 520, 54, 'Trends', 31),
    trendPanel('trend-quality', 80, 165, 760, 285, 'Quality Trend'),
    trendPanel('trend-loop', 80, 500, 760, 285, 'Loop Pressure / Flow'),
    numberCard('trend-tank', 950, 170, 230, 90, 'Tank Level', 'PW.TANK.LEVEL', pwMuted),
    numberCard('trend-temp', 1210, 170, 230, 90, 'Temperature', 'PW.LOOP.RETURN_TEMP', pwMuted),
    historyPanel('trend-history', 950, 325, 650, 290, 'Historian Query'),
    ...nav(screenIds.trends, screenHeight)
  ];
}

function recordElements(screenHeight: number): HmiElement[] {
  return [
    text('records-title', 56, 54, 620, 54, 'Part 11 / ALCOA+ / Annex 11 Records', 31),
    processBlock('records-er', 90, 170, 360, 180, 'Electronic Records', 'PW.RUNTIME_RECORDS_OK'),
    processBlock('records-sig', 490, 170, 360, 180, 'Electronic Signatures', 'PW.RUNTIME_RECORDS_OK'),
    processBlock('records-audit', 890, 170, 360, 180, 'Audit Trail Review', 'PW.RUNTIME_RECORDS_OK'),
    processBlock('records-backup', 1290, 170, 360, 180, 'Backup / Tamper Report', 'PW.RUNTIME_RECORDS_OK'),
    historyPanel('records-table', 90, 430, 760, 315, 'Record Export / Human Readable Copy'),
    text('records-note', 920, 440, 620, 150, 'Oryx supports validated use. Customer predicate-rule assessment, SOPs, training, and executed validation remain part of the site quality system.', 20, pwText),
    ...nav(screenIds.records, screenHeight)
  ];
}

function text(id: string, x: number, y: number, width: number, height: number, label: string, size = 22, color = pwText): HmiElement {
  return { id, kind: 'text', x, y, width, height, label, color };
}

function numberCard(id: string, x: number, y: number, width: number, height: number, label: string, tagName: string, color: string): HmiElement {
  return {
    id,
    kind: 'number',
    x,
    y,
    width,
    height,
    label,
    tagName,
    color,
    bindings: { valueTag: tagName, valueRef: { kind: 'tag', tagName } }
  };
}

function lamp(id: string, x: number, y: number, width: number, height: number, label: string, tagName: string, color: string): HmiElement {
  return {
    id,
    kind: 'lamp',
    x,
    y,
    width,
    height,
    label,
    tagName,
    color,
    bindings: { stateTag: tagName, valueTag: tagName, stateRef: { kind: 'tag', tagName } }
  };
}

function tank(id: string, x: number, y: number, width: number, height: number, tagName: string): HmiElement {
  return {
    id,
    kind: 'tank',
    x,
    y,
    width,
    height,
    label: id,
    showCaption: false,
    tagName,
    color: '#8b969e',
    bindings: { valueTag: tagName, valueRef: { kind: 'tag', tagName } }
  };
}

function pump(id: string, x: number, y: number, width: number, height: number, tagName: string): HmiElement {
  return {
    id,
    kind: 'centrifugalPump',
    x,
    y,
    width,
    height,
    label: id,
    showCaption: false,
    tagName,
    color: '#8c969e',
    bindings: { stateTag: tagName, stateRef: { kind: 'tag', tagName } },
    rules: [
      {
        id: `${id}-run-rotate`,
        name: 'Run rotation',
        enabled: true,
        logic: 'AND',
        conditions: [{ id: `${id}-running`, type: 'bit', tagName, bitMode: 'on' }],
        effects: [{ id: `${id}-rotate`, type: 'rotate', enabled: true, value: 0, secondValue: 359, periodMs: 1400, cycleMode: 'begin-end' }],
        actions: []
      }
    ]
  };
}

function valve(id: string, x: number, y: number, width: number, height: number, tagName: string): HmiElement {
  return {
    id,
    kind: 'valve',
    x,
    y,
    width,
    height,
    label: id,
    showCaption: false,
    tagName,
    color: '#879198',
    bindings: { stateTag: tagName, stateRef: { kind: 'tag', tagName } },
    rules: [
      {
        id: `${id}-open-color`,
        name: 'Open color',
        enabled: true,
        logic: 'AND',
        conditions: [{ id: `${id}-open`, type: 'bit', tagName, bitMode: 'on' }],
        effects: [{ id: `${id}-fill`, type: 'fillColor', enabled: true, color: '#65737d' }],
        actions: []
      }
    ]
  };
}

function pipe(id: string, x: number, y: number, width: number, height: number): HmiElement {
  return { id, kind: 'pipe', x, y, width, height, label: id, showCaption: false, color: pwLine };
}

function processBlock(id: string, x: number, y: number, width: number, height: number, label: string, tagName: string): HmiElement {
  return {
    id,
    kind: 'shape',
    x,
    y,
    width,
    height,
    label,
    caption: label,
    showCaption: true,
    tagName,
    color: pwPanel,
    bindings: { stateTag: tagName, valueTag: tagName }
  };
}

function button(id: string, x: number, y: number, width: number, height: number, label: string, tagName: string, value: number, color: string): HmiElement {
  const actions: ElementAction[] = [{ id: `${id}-write`, type: 'tagWrite', enabled: true, tagName, value, requireSignature: true }];
  return {
    id,
    kind: 'button',
    x,
    y,
    width,
    height,
    label,
    tagName,
    color,
    setValue: value,
    bindings: { writeTag: tagName, writeRef: { kind: 'tag', tagName } },
    security: { requireSignature: true, signatureMeaning: 'responsibility' },
    rules: [
      {
        id: `${id}-rule`,
        name: `${label} action`,
        enabled: true,
        logic: 'AND',
        conditions: [{ id: `${id}-click`, type: 'event', event: 'click' }],
        effects: [],
        actions
      }
    ]
  };
}

function statusPanel(id: string, x: number, y: number): HmiElement {
  return {
    id,
    kind: 'tagWatch',
    x,
    y,
    width: 240,
    height: 180,
    label: 'System Status\nReady / Communication / Records',
    color: pwPanel,
    bindings: { stateTag: 'PW.SYSTEM_READY' }
  };
}

function alarmPanel(id: string, x: number, y: number, width: number, height: number): HmiElement {
  return { id, kind: 'alarmView', x, y, width, height, label: 'Alarm Summary', color: pwPanel };
}

function trendPanel(id: string, x: number, y: number, width: number, height: number, label: string): HmiElement {
  return { id, kind: 'trend', x, y, width, height, label, color: pwPanel };
}

function historyPanel(id: string, x: number, y: number, width: number, height: number, label: string): HmiElement {
  return { id, kind: 'historyTable', x, y, width, height, label, color: pwPanel };
}

function nav(activeScreenId: string, screenHeight: number): HmiElement[] {
  const items = [
    [screenIds.overview, 'Overview'],
    [screenIds.generation, '제조'],
    [screenIds.storage, '저장'],
    [screenIds.loop, 'Loop'],
    [screenIds.pou, 'POU'],
    [screenIds.alarms, '알람'],
    [screenIds.trends, '트렌드'],
    [screenIds.records, 'Part 11']
  ] as const;
  const y = Math.max(940, screenHeight - 92);
  return items.map(([targetScreenId, label], index) => ({
    id: `nav-${activeScreenId}-${index}`,
    kind: 'pageLink' as const,
    x: 280 + index * 168,
    y,
    width: 154,
    height: 58,
    label,
    targetScreenId,
    color: targetScreenId === activeScreenId ? '#cbd3d8' : '#e7eaed'
  }));
}

function purifiedWaterAlarms(): AlarmRule[] {
  return [
    { id: 'alarm-pw-tank-hh', tagName: 'PW.TANK.LEVEL', condition: '>', threshold: 88, severity: 'critical', message: 'PW storage tank level HH', enabled: true, ackRequired: true },
    { id: 'alarm-pw-tank-ll', tagName: 'PW.TANK.LEVEL', condition: '<', threshold: 18, severity: 'warning', message: 'PW storage tank level LL', enabled: true, ackRequired: true },
    { id: 'alarm-pw-loop-pressure-low', tagName: 'PW.LOOP.SUPPLY_PRESSURE', condition: '<', threshold: 2.0, severity: 'warning', message: 'Loop supply pressure low', enabled: true, ackRequired: true },
    { id: 'alarm-pw-loop-pressure-high', tagName: 'PW.LOOP.SUPPLY_PRESSURE', condition: '>', threshold: 5.2, severity: 'warning', message: 'Loop supply pressure high', enabled: true, ackRequired: true },
    { id: 'alarm-pw-conductivity-high', tagName: 'PW.QUALITY.CONDUCTIVITY', condition: '>', threshold: 0.68, severity: 'critical', message: 'PW return conductivity high', enabled: true, ackRequired: true },
    { id: 'alarm-pw-return-temp-low', tagName: 'PW.LOOP.RETURN_TEMP', condition: '<', threshold: 18, severity: 'warning', message: 'Loop return temperature low', enabled: true, ackRequired: true },
    { id: 'alarm-pw-return-temp-high', tagName: 'PW.LOOP.RETURN_TEMP', condition: '>', threshold: 82, severity: 'critical', message: 'Loop return temperature high', enabled: true, ackRequired: true },
    { id: 'alarm-pw-pump-fault', tagName: 'PW.PUMP.FAULT', condition: '=', threshold: 1, severity: 'critical', message: 'Distribution pump fault', enabled: true, ackRequired: true },
    { id: 'alarm-pw-uv-fault', tagName: 'PW.GEN.UV_ON', condition: '=', threshold: 0, severity: 'critical', message: 'UV reactor is off', enabled: true, ackRequired: true },
    { id: 'alarm-pw-comms-bad', tagName: 'PW.COMMS_OK', condition: '=', threshold: 0, severity: 'critical', message: 'Communication bad or stale quality', enabled: true, ackRequired: true },
    { id: 'alarm-level-high', tagName: 'TANK_LEVEL', condition: '>', threshold: 88, severity: 'critical', message: 'Compatibility tank level high', enabled: true, ackRequired: true }
  ];
}

function purifiedWaterTrends(): TrendGroup[] {
  return [
    { id: 'trend-pw-quality', name: 'Quality', tagNames: ['PW.QUALITY.CONDUCTIVITY', 'PW.QUALITY.TOC', 'PW.GEN.EDI_CONDUCTIVITY'], windowMinutes: 30 },
    { id: 'trend-pw-loop', name: 'Loop Pressure/Flow', tagNames: ['PW.LOOP.FLOW', 'PW.LOOP.SUPPLY_PRESSURE', 'PW.LOOP.RETURN_PRESSURE'], windowMinutes: 30 },
    { id: 'trend-pw-tank', name: 'Tank Level', tagNames: ['PW.TANK.LEVEL'], windowMinutes: 60 },
    { id: 'trend-pw-temp', name: 'Temperature', tagNames: ['PW.TANK.TEMP', 'PW.LOOP.RETURN_TEMP'], windowMinutes: 60 }
  ];
}

function purifiedWaterRecipes(): RecipeDefinition[] {
  return [
    { id: 'recipe-pw-normal', name: 'Normal Operation', description: 'Validated baseline for distribution loop operation.', tagNames: ['PW.PUMP.CMD', 'PW.VALVE.LOOP_RETURN_OPEN', 'PW.SYSTEM.SANITIZATION_MODE'] },
    { id: 'recipe-pw-hot-sanitize', name: 'Hot Water Sanitization', description: 'Requires site procedure, operator confirmation, electronic signature, and audit trail.', tagNames: ['PW.SYSTEM.SANITIZATION_MODE', 'PW.PUMP.CMD'] },
    { id: 'recipe-pw-standby', name: 'Standby', description: 'Low demand standby state.', tagNames: ['PW.PUMP.CMD', 'PW.VALVE.LOOP_RETURN_OPEN'] },
    { id: 'recipe-pw-maint-flush', name: 'Maintenance Flush', description: 'Maintenance flushing state; final PLC writes are governed by Runtime signature policy.', tagNames: ['PW.PUMP.CMD', 'PW.POU.01.OPEN', 'PW.POU.02.OPEN', 'PW.POU.03.OPEN'] }
  ];
}

function purifiedWaterReports(): ReportDefinition[] {
  return [
    { id: 'report-pw-batch', name: 'PW Daily Review', description: 'Quality trend, alarms, audit, and electronic record review pack.', sections: [
      { id: 'report-pw-alarms', title: 'Alarm Summary', source: 'alarms' },
      { id: 'report-pw-history', title: 'Quality History', source: 'history' },
      { id: 'report-pw-audit', title: 'Audit Trail Review', source: 'audit' },
      { id: 'report-pw-records', title: 'Electronic Records', source: 'records' }
    ] }
  ];
}

function purifiedWaterScripts(now: number): ScriptDefinition[] {
  return [
    {
      id: 'script-pw-quality-color',
      name: 'PW quality color',
      description: 'Highlights quality values only when abnormal, matching high-performance HMI practice.',
      language: 'javascript',
      scope: 'object',
      trigger: 'tag-change',
      enabled: true,
      timeoutMs: 250,
      updatedAt: now,
      code: "const conductivity = tags.read('PW.QUALITY.CONDUCTIVITY');\nobject.setColor(conductivity > 0.68 ? '#d85c51' : '#687580');\naudit.log('PW quality color evaluated.');"
    },
    {
      id: 'script-pw-signed-command',
      name: 'PW signed command helper',
      description: 'Example script action that still routes writes through Runtime authorization and electronic signature.',
      language: 'javascript',
      scope: 'object',
      trigger: 'object-click',
      enabled: true,
      timeoutMs: 250,
      updatedAt: now,
      code: "await tags.write('PW.PUMP.CMD', 1, { reason: 'Scripted pump command requires Runtime signature policy.' });"
    }
  ];
}

function purifiedWaterTemplates(): TemplateDefinition[] {
  return [
    { id: 'template-pw-overview', name: 'PW ISA-101 Overview', category: 'Purified Water', description: 'High-performance overview with generation, tank, loop, POU, alarms, and records navigation.', screenType: 'base', width: 1920, height: 1080, elements: overviewElements(1080), requiredTags: ['PW.TANK.LEVEL', 'PW.QUALITY.CONDUCTIVITY', 'PW.LOOP.FLOW'] },
    { id: 'template-pw-pump-faceplate', name: 'PW Pump Faceplate', category: 'Purified Water', description: 'Distribution pump faceplate starter.', screenType: 'popup', width: 720, height: 480, elements: [pump('tpl-pump', 90, 90, 280, 170, 'PW.PUMP.RUN'), numberCard('tpl-current', 420, 100, 230, 86, 'Current', 'PW.PUMP.CURRENT', pwMuted), button('tpl-start', 420, 230, 110, 54, 'Start', 'PW.PUMP.CMD', 1, '#607080'), button('tpl-stop', 545, 230, 110, 54, 'Stop', 'PW.PUMP.CMD', 0, '#7b6a66')], requiredTags: ['PW.PUMP.RUN', 'PW.PUMP.CMD', 'PW.PUMP.CURRENT'] }
  ];
}

function purifiedWaterSymbols(now: number): SymbolDefinition[] {
  return vectorSymbolDefinitions.map((definition) => {
    const tagRole = definition.bindingRoles.includes('valueTag') ? 'valueTag' : definition.bindingRoles.includes('writeTag') ? 'writeTag' : 'stateTag';
    const variableRole = tagRole === 'valueTag' ? 'value' : tagRole === 'writeTag' ? 'command' : 'state';
    const variableName = variableRole === 'value' ? 'PV' : variableRole === 'command' ? 'CMD' : 'STATE';
    return {
      id: definition.id,
      name: cleanSymbolName(definition.id),
      category: symbolCategoryLabel(definition.id),
      description: definition.id.startsWith('symbol-isa-')
        ? 'High-performance HMI symbol based on ISA-101 design philosophy: muted normal state, abnormal states highlighted.'
        : 'Vector industrial symbol rendered by Oryx, suitable for zooming without raster quality loss.',
      width: definition.defaultWidth,
      height: definition.defaultHeight,
      defaultTagPrefix: 'PW.EQ101',
      variables: [{ name: variableName, type: variableRole === 'value' ? 'number' : 'boolean', role: variableRole }],
      updatedAt: now,
      elements: [{
        id: `${definition.id}-element`,
        kind: definition.elementKind,
        x: 0,
        y: 0,
        width: definition.defaultWidth,
        height: definition.defaultHeight,
        label: `{prefix} ${cleanSymbolName(definition.id)}`,
        showCaption: false,
        color: definition.preview.accentColor ?? pwGood,
        bindings: { [tagRole]: `{prefix}.${variableName}` }
      }]
    };
  });
}

function cleanSymbolName(id: string): string {
  const names: Record<string, string> = {
    'symbol-isa-pump': 'ISA Pump',
    'symbol-isa-motor': 'ISA Motor',
    'symbol-isa-valve': 'ISA Valve',
    'symbol-isa-tank': 'ISA Tank',
    'symbol-isa-pipe': 'ISA Pipe',
    'symbol-isa-alarm-banner': 'ISA Alarm Banner',
    'symbol-isa-trend-mini': 'ISA Trend Mini',
    'symbol-3d-centrifugal-pump': '3D Centrifugal Pump',
    'symbol-3d-vertical-pump': '3D Vertical Pump',
    'symbol-3d-heat-exchanger': '3D Heat Exchanger',
    'symbol-3d-cooling-tower': '3D Cooling Tower',
    'symbol-3d-conveyor': '3D Conveyor',
    'symbol-3d-robot-arm': '3D Robot Arm',
    'symbol-3d-control-panel': '3D Control Panel',
    'symbol-3d-plc-rack': '3D PLC Rack'
  };
  return names[id] ?? id.replace(/^symbol-/, '').replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function symbolCategoryLabel(id: string): string {
  if (id.startsWith('symbol-isa-')) return 'ISA-101 High Performance';
  if (id.startsWith('symbol-3d-')) return '3D Industrial Vector';
  return 'Basic Vector';
}

function defaultUsers(): UserAccount[] {
  return [
    { id: 'user-admin', username: 'admin', displayName: 'Administrator', role: 'admin', passwordHash: 'sha256:8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918', enabled: true },
    { id: 'user-engineer', username: 'engineer', displayName: 'Engineer', role: 'engineer', passwordHash: 'sha256:f538b3c9c31d59926372a7a3b30e6f266d9fe0ab2d31d121c4f18d2f4e72da98', enabled: true },
    { id: 'user-operator', username: 'operator', displayName: 'Operator', role: 'operator', passwordHash: 'sha256:06e55b633481f7bb072957eabcf110c972e86691c3cfedabe088024bffe42f23', enabled: true }
  ];
}

function purifiedWaterRuntimeProfiles(): RuntimeProfile[] {
  return [
    {
      id: 'runtime-pw-default',
      name: 'PW Runtime Validated Use',
      startScreenId: screenIds.overview,
      writePolicy: { requireLogin: true, requireConfirmation: true, allowedRoles: ['admin', 'engineer', 'operator'] },
      historianRetention: { maxDays: 365, maxRows: 1000000 },
      alarmAckRequired: true
    }
  ];
}

function defaultDockLayout(now: number): DockLayout {
  return {
    id: 'layout-pw-default',
    name: 'PW Studio Default',
    updatedAt: now,
    panels: [
      { id: 'projectExplorer', area: 'left', order: 1, size: 270, visible: true, pinned: true },
      { id: 'objectLibrary', area: 'left', order: 2, size: 310, visible: true, pinned: true },
      { id: 'properties', area: 'right', order: 1, size: 400, visible: true, pinned: true },
      { id: 'output', area: 'bottom', order: 1, size: 178, visible: true, pinned: true },
      { id: 'tagWatch', area: 'bottom', order: 2, size: 178, visible: true, pinned: true },
      { id: 'diagnostics', area: 'bottom', order: 3, size: 178, visible: true, pinned: true },
      { id: 'searchResults', area: 'bottom', order: 4, size: 178, visible: true, pinned: true }
    ]
  };
}

function defaultShortcuts(): ShortcutBinding[] {
  return [
    { commandId: 'project.save', shortcut: 'Ctrl+S' },
    { commandId: 'project.new', shortcut: 'Ctrl+N' },
    { commandId: 'edit.undo', shortcut: 'Ctrl+Z' },
    { commandId: 'edit.redo', shortcut: 'Ctrl+Y' },
    { commandId: 'edit.copy', shortcut: 'Ctrl+C' },
    { commandId: 'edit.paste', shortcut: 'Ctrl+V' },
    { commandId: 'object.delete', shortcut: 'Delete' },
    { commandId: 'preview.start', shortcut: 'F5' },
    { commandId: 'validation.run', shortcut: 'Ctrl+Shift+V' }
  ];
}
