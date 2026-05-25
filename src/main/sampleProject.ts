import type {
  AlarmRule,
  DockLayout,
  DriverConnection,
  ElementAction,
  HmiElement,
  HmiScreen,
  RecipeDefinition,
  ScriptDefinition,
  ShortcutBinding,
  StudioProject,
  StudioTag,
  SymbolDefinition,
  TagType,
  TemplateDefinition,
  TrendGroup
} from '../shared/types';
import { defaultEditorLibraryPreference, highPerformanceSymbolDefinitions, vectorSymbolDefinitions } from '../shared/vectorSymbols';
import { createPurifiedWaterProject } from './purifiedWaterProject';

export function createSampleProject(): StudioProject {
  return createPurifiedWaterProject();

  const now = Date.now();
  const screens = sampleScreens(now);
  return {
    manifest: {
      id: `project-${now}`,
      name: 'Oryx XGK Pump Station',
      version: '1.0.0',
      schemaVersion: 3,
      createdAt: now,
      updatedAt: now
    },
    connections: sampleConnections(),
    tagGroups: [
      { id: 'group-plc1', name: 'PLC1', description: 'LS XGK / XGT Server sample PLC' },
      { id: 'group-pump', name: 'PLC1/PUMP', parentId: 'group-plc1' },
      { id: 'group-tank', name: 'PLC1/TANK', parentId: 'group-plc1' },
      { id: 'group-valve', name: 'PLC1/VALVE', parentId: 'group-plc1' },
      { id: 'group-analog', name: 'PLC1/ANALOG', parentId: 'group-plc1' },
      { id: 'group-xgt', name: 'PLC1/XGT_TEST', parentId: 'group-plc1' },
      { id: 'group-system', name: 'SYSTEM' }
    ],
    tagUdts: [
      {
        id: 'udt-motor',
        name: 'MotorStatus',
        description: 'Pump motor status model',
        members: [
          { id: 'member-run', name: 'RUN', type: 'boolean', bitIndex: 0 },
          { id: 'member-fault', name: 'FAULT', type: 'boolean', bitIndex: 1 },
          { id: 'member-current', name: 'CURRENT', type: 'number', addressOffset: 2, unit: 'A' },
          { id: 'member-hours', name: 'RUN_HOURS', type: 'number', addressOffset: 4, unit: 'h' },
          { id: 'member-vibration', name: 'VIBRATION', type: 'number', addressOffset: 6, unit: 'mm/s' }
        ]
      }
    ],
    tags: sampleTags(now),
    screens,
    symbols: sampleSymbols(now),
    vectorSymbols: vectorSymbolDefinitions,
    symbolFavorites: defaultEditorLibraryPreference.favoriteSymbolIds.map((symbolId) => ({ symbolId, updatedAt: now })),
    editorLibraryPreference: { ...defaultEditorLibraryPreference, updatedAt: now },
    templates: sampleTemplates(),
    alarms: sampleAlarms(),
    trends: sampleTrends(),
    users: [
      {
        id: 'user-admin',
        username: 'admin',
        displayName: 'Administrator',
        role: 'admin',
        passwordHash: 'sha256:8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918',
        enabled: true
      },
      {
        id: 'user-engineer',
        username: 'engineer',
        displayName: 'Engineer',
        role: 'engineer',
        passwordHash: 'sha256:f538b3c9c31d59926372a7a3b30e6f266d9fe0ab2d31d121c4f18d2f4e72da98',
        enabled: true
      },
      {
        id: 'user-operator',
        username: 'operator',
        displayName: 'Operator',
        role: 'operator',
        passwordHash: 'sha256:06e55b633481f7bb072957eabcf110c972e86691c3cfedabe088024bffe42f23',
        enabled: true
      }
    ],
    runtimeProfiles: [
      {
        id: 'runtime-default',
        name: 'Pump Station Runtime',
        startScreenId: 'screen-main',
        writePolicy: { requireLogin: true, requireConfirmation: true, allowedRoles: ['admin', 'engineer', 'operator'] },
        historianRetention: { maxDays: 90, maxRows: 500000 },
        alarmAckRequired: true
      }
    ],
    deploymentProfiles: [{ id: 'deploy-default', name: 'Pilot Runtime Bundle', runtimeProfileId: 'runtime-default', outputName: 'oryx-pump-station.oryxrt' }],
    studioResources: [],
    scripts: sampleScripts(now),
    recipes: sampleRecipes(),
    reports: [{ id: 'report-shift', name: 'Shift Summary', description: 'Alarm/history/audit summary', sections: [{ id: 'sec-alarms', title: 'Alarm Summary', source: 'alarms' }] }],
    localizationTables: [
      {
        id: 'loc-ko',
        locale: 'ko-KR',
        entries: {
          'screen.main.title': '펌프 스테이션',
          'nav.overview': '개요',
          'nav.pump': '펌프',
          'nav.tank': '탱크',
          'nav.alarm': '알람',
          'nav.trend': '트렌드',
          'nav.settings': '설정'
        },
        updatedAt: now
      },
      {
        id: 'loc-en',
        locale: 'en-US',
        entries: {
          'screen.main.title': 'Pump Station',
          'nav.overview': 'Overview',
          'nav.pump': 'Pump',
          'nav.tank': 'Tank',
          'nav.alarm': 'Alarms',
          'nav.trend': 'Trends',
          'nav.settings': 'Settings'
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

function sampleScripts(now: number): ScriptDefinition[] {
  return [
    {
      id: 'script-object-status-color',
      name: '오브젝트 상태 색상',
      description: '모든 오브젝트 Action에서 사용할 수 있는 JavaScript 예제입니다. RUN 태그가 ON이면 현재 오브젝트 색상을 녹색으로 바꿉니다.',
      language: 'javascript',
      scope: 'object',
      trigger: 'object-click',
      enabled: true,
      timeoutMs: 250,
      updatedAt: now,
      code: `const running = tags.read('PUMP_RUNNING');\nobject.setColor(running ? '#2f8a56' : '#8f3430');\naudit.log('Object script applied status color.');`
    },
    {
      id: 'script-toggle-pump',
      name: '펌프 Toggle 쓰기',
      description: '쓰기 API는 Preview/Runtime의 기존 권한, 확인, Part 11 전자서명 흐름을 통과합니다.',
      language: 'javascript',
      scope: 'object',
      trigger: 'object-click',
      enabled: true,
      timeoutMs: 250,
      updatedAt: now,
      code: `const current = tags.read('PUMP_RUNNING');\nawait tags.write('PUMP_RUNNING', current ? 0 : 1, { reason: 'Script toggle pump command' });`
    }
  ];
}

function sampleConnections(): DriverConnection[] {
  return [
    {
      id: 'conn-sim',
      name: 'Simulated Process Driver',
      type: 'simulated',
      enabled: true,
      scanCycleMs: 750,
      preset: 'generic-modbus',
      settings: { mode: 'xgk-pump-station' }
    },
    {
      id: 'conn-ls-xgk-xgt',
      name: 'LS XGK XGT Server',
      type: 'xgt-tcp',
      enabled: false,
      scanCycleMs: 500,
      preset: 'ls-xgk-xgt-tcp',
      settings: { host: '192.168.0.210', port: 2004, timeoutMs: 1500 }
    },
    {
      id: 'conn-ls-xgk-tcp',
      name: 'LS XGK Modbus TCP Preset',
      type: 'modbus-tcp',
      enabled: false,
      scanCycleMs: 500,
      preset: 'ls-xgk-modbus-tcp',
      settings: { host: '192.168.0.10', port: 502, unitId: 1, timeoutMs: 1500 }
    },
    {
      id: 'conn-ls-xgk-rtu',
      name: 'LS XGK Modbus RTU Preset',
      type: 'modbus-rtu',
      enabled: false,
      scanCycleMs: 500,
      preset: 'ls-xgk-modbus-rtu',
      settings: { path: 'COM1', baudRate: 9600, dataBits: 8, stopBits: 1, parity: 'none', unitId: 1, timeoutMs: 1500 }
    }
  ];
}

function sampleTags(now: number): StudioTag[] {
  return [
    tag(now, 'tag-level', 'TANK_LEVEL', 'number', '%MW100', 62, '%', 0, 100, false, 'tankLevel', 'group-tank'),
    tag(now, 'tag-system-ready', 'SYSTEM_READY', 'boolean', '%M0.0', 1, '', 0, 1, false, 'manual', 'group-system'),
    tag(now, 'tag-comms-ok', 'COMMS_OK', 'boolean', '%M0.1', 1, '', 0, 1, false, 'manual', 'group-system'),
    tag(now, 'tag-auto-mode', 'AUTO_MODE', 'boolean', '%M0.2', 1, '', 0, 1, true, 'manual', 'group-system'),
    tag(now, 'tag-estop', 'E_STOP_ACTIVE', 'boolean', '%M0.3', 0, '', 0, 1, false, 'manual', 'group-system'),
    tag(now, 'tag-alarm-active', 'ALARM_ACTIVE', 'boolean', '%M0.4', 0, '', 0, 1, false, 'manual', 'group-system'),
    tag(now, 'tag-pump', 'PUMP_RUNNING', 'boolean', '%M10.0', 1, '', 0, 1, true, 'manual', 'group-pump', { udtId: 'udt-motor', memberPath: 'RUN' }),
    tag(now, 'tag-pump-fault', 'PUMP_FAULT', 'boolean', '%M10.1', 0, '', 0, 1, false, 'manual', 'group-pump', { udtId: 'udt-motor', memberPath: 'FAULT' }),
    tag(now, 'tag-pump-local', 'PUMP_LOCAL_MODE', 'boolean', '%M10.2', 0, '', 0, 1, false, 'manual', 'group-pump'),
    tag(now, 'tag-valve', 'VALVE_OPEN', 'boolean', '%M20.0', 1, '', 0, 1, true, 'manual', 'group-valve'),
    tag(now, 'tag-inlet-valve', 'INLET_VALVE_OPEN', 'boolean', '%M20.1', 1, '', 0, 1, true, 'manual', 'group-valve'),
    tag(now, 'tag-bypass-valve', 'BYPASS_VALVE_OPEN', 'boolean', '%M20.2', 0, '', 0, 1, true, 'manual', 'group-valve'),
    tag(now, 'tag-level-hh', 'TANK_LEVEL_HH', 'number', '%MW102', 90, '%', 0, 100, true, 'manual', 'group-tank'),
    tag(now, 'tag-level-h', 'TANK_LEVEL_H', 'number', '%MW104', 82, '%', 0, 100, true, 'manual', 'group-tank'),
    tag(now, 'tag-level-l', 'TANK_LEVEL_L', 'number', '%MW106', 20, '%', 0, 100, true, 'manual', 'group-tank'),
    tag(now, 'tag-level-ll', 'TANK_LEVEL_LL', 'number', '%MW108', 10, '%', 0, 100, true, 'manual', 'group-tank'),
    tag(now, 'tag-flow', 'FLOW_RATE', 'number', '%MW110', 38, 'm3/h', 0, 120, false, 'flow', 'group-analog'),
    tag(now, 'tag-pressure', 'PRESSURE', 'number', '%MW120', 2.4, 'bar', 0, 8, false, 'pressure', 'group-analog'),
    tag(now, 'tag-temp', 'TEMPERATURE', 'number', '%MW130', 47, 'C', 0, 120, false, 'temperature', 'group-analog'),
    tag(now, 'tag-pump-current', 'PUMP_CURRENT', 'number', '%MW140', 12.4, 'A', 0, 60, false, 'pumpCurrent', 'group-pump', { udtId: 'udt-motor', memberPath: 'CURRENT' }),
    tag(now, 'tag-pump-speed', 'PUMP_SPEED', 'number', '%MW142', 1750, 'rpm', 0, 3600, false, 'pumpSpeed', 'group-pump'),
    tag(now, 'tag-pump-hours', 'PUMP_RUN_HOURS', 'number', '%MW144', 1234, 'h', 0, 99999, false, 'pumpHours', 'group-pump', { udtId: 'udt-motor', memberPath: 'RUN_HOURS' }),
    tag(now, 'tag-pump-starts', 'PUMP_START_COUNT', 'number', '%MW146', 56, '회', 0, 99999, false, 'manual', 'group-pump'),
    tag(now, 'tag-pump-vib', 'PUMP_VIBRATION', 'number', '%MW150', 2.1, 'mm/s', 0, 12, false, 'pumpVibration', 'group-pump', { dataFormat: 'real32', udtId: 'udt-motor', memberPath: 'VIBRATION' }),
    tag(now, 'tag-bearing-temp', 'PUMP_BEARING_TEMP', 'number', '%MW154', 58, 'C', 0, 120, false, 'bearingTemp', 'group-pump'),
    tag(now, 'tag-seal-pressure', 'SEAL_WATER_PRESSURE', 'number', '%MW156', 1.6, 'bar', 0, 6, false, 'sealPressure', 'group-pump'),
    tag(now, 'tag-suction-pressure', 'SUCTION_PRESSURE', 'number', '%MW158', 0.8, 'bar', 0, 4, false, 'suctionPressure', 'group-analog'),
    tag(now, 'tag-discharge-total', 'DISCHARGE_TOTAL', 'number', '%MW160', 15420, 'm3', 0, 999999, false, 'totalizer', 'group-analog', { dataFormat: 'uint32' }),
    tag(now, 'tag-batch-id', 'BATCH_ID', 'string', '%MW180', 'LOT-2405-A', '', 0, 0, true, 'manual', 'group-system', { dataFormat: 'string' }),
    tag(now, 'tag-live-d200', 'LS_XGK_D200_WORD', 'number', 'D200', 0, '', 0, 65535, false, 'manual', 'group-xgt', { connectionId: 'conn-ls-xgk-xgt', dataFormat: 'uint16', quality: 'stale' }),
    tag(now, 'tag-live-d202', 'LS_XGK_D202_REAL', 'number', 'D202', 0, '', -1000000, 1000000, false, 'manual', 'group-xgt', { connectionId: 'conn-ls-xgk-xgt', dataFormat: 'real32', wordOrder: 'low-high', quality: 'stale' })
  ];
}

function sampleScreens(now: number): HmiScreen[] {
  return [
    overviewScreen(now),
    pumpDetailScreen(now),
    tankScreen(now),
    alarmsScreen(now),
    trendsScreen(now),
    settingsScreen(now)
  ];
}

function overviewScreen(now: number): HmiScreen {
  return screen('screen-main', '개요', now, [
    text('title', 54, 76, 470, 54, '펌프 스테이션'),
    lamp('system-ready', 58, 166, 205, 54, '시스템 준비', 'SYSTEM_READY'),
    lamp('pump-run-lamp', 58, 230, 205, 54, '펌프 운전', 'PUMP_RUNNING'),
    lamp('comm-ok', 58, 294, 205, 54, '통신 정상', 'COMMS_OK'),
    numberBox('level-card', 58, 604, 230, 98, '탱크 수위', 'TANK_LEVEL'),
    numberBox('temp-card', 58, 724, 230, 88, '모터 온도', 'PUMP_BEARING_TEMP'),
    { id: 'tank', kind: 'tank', x: 365, y: 245, width: 260, height: 505, label: 'T-101\n원수 탱크', tagName: 'TANK_LEVEL' },
    { id: 'suctionPipe', kind: 'pipe', x: 610, y: 496, width: 310, height: 44, label: '흡입 배관' },
    pump('pump', 910, 350, 270, 205, 'P-101 급수 펌프'),
    { id: 'dischargePipe', kind: 'pipe', x: 1162, y: 496, width: 555, height: 44, label: '토출 배관' },
    valve('main-valve', 1395, 690, 210, 156, 'MV-201 토출 밸브', 'VALVE_OPEN'),
    numberBox('flow', 1358, 286, 230, 108, 'FT-101 유량', 'FLOW_RATE'),
    numberBox('pressure', 1605, 640, 230, 108, '토출 압력', 'PRESSURE'),
    button('pumpBtn', 760, 850, 190, 70, '기동', 'PUMP_RUNNING', '#2f6f45', [{ id: 'pump-start', type: 'bitSet', enabled: true, tagName: 'PUMP_RUNNING', requireSignature: true }]),
    button('pumpStop', 972, 850, 190, 70, '정지', 'PUMP_RUNNING', '#8f3430', [{ id: 'pump-stop', type: 'bitReset', enabled: true, tagName: 'PUMP_RUNNING', requireSignature: true }]),
    button('valveToggle', 1210, 850, 205, 70, '밸브 전환', 'VALVE_OPEN', '#254863', [{ id: 'valve-toggle', type: 'bitToggle', enabled: true, tagName: 'VALVE_OPEN', requireSignature: true }]),
    mini('alarm-summary', 'alarmView', 1470, 90, 250, 150, '활성 알람', 'Alarm summary'),
    mini('trend-summary', 'trend', 1470, 250, 360, 190, '10분 트렌드', 'Level / Flow / Pressure'),
    warningBanner('level-high-banner', 710, 166, 570, 38, '탱크 수위가 높습니다. 현장 밸브와 펌프 상태를 확인하십시오.', 'TANK_LEVEL', 82),
    ...nav('screen-main')
  ]);
}

function pumpDetailScreen(now: number): HmiScreen {
  return screen('screen-pump', '펌프 상세', now, [
    text('pump-title', 54, 76, 500, 54, 'P-101 급수 펌프 상세'),
    pump('pump-detail-symbol', 250, 260, 420, 315, 'P-101'),
    lamp('pump-status', 760, 160, 220, 54, '운전 상태', 'PUMP_RUNNING'),
    lamp('pump-fault', 1000, 160, 220, 54, '고장 상태', 'PUMP_FAULT'),
    numberBox('pump-current', 760, 250, 240, 94, '전류', 'PUMP_CURRENT'),
    numberBox('pump-speed', 1030, 250, 240, 94, '회전수', 'PUMP_SPEED'),
    numberBox('pump-hours', 1300, 250, 240, 94, '누적 운전', 'PUMP_RUN_HOURS'),
    numberBox('pump-vibration', 760, 380, 240, 94, '진동', 'PUMP_VIBRATION'),
    numberBox('bearing-temp', 1030, 380, 240, 94, '베어링 온도', 'PUMP_BEARING_TEMP'),
    numberBox('seal-pressure', 1300, 380, 240, 94, '실수 압력', 'SEAL_WATER_PRESSURE'),
    button('pump-detail-start', 760, 560, 190, 70, '기동', 'PUMP_RUNNING', '#2f6f45', [{ id: 'pump-detail-start-act', type: 'bitSet', enabled: true, tagName: 'PUMP_RUNNING', requireSignature: true }]),
    button('pump-detail-stop', 972, 560, 190, 70, '정지', 'PUMP_RUNNING', '#8f3430', [{ id: 'pump-detail-stop-act', type: 'bitReset', enabled: true, tagName: 'PUMP_RUNNING', requireSignature: true }]),
    mini('pump-trend', 'trend', 760, 690, 780, 230, '펌프 상태 트렌드', 'Current / Vibration / Bearing temperature'),
    ...nav('screen-pump')
  ]);
}

function tankScreen(now: number): HmiScreen {
  return screen('screen-tank', '탱크', now, [
    text('tank-title', 54, 76, 440, 54, 'T-101 원수 탱크'),
    { id: 'tank-large', kind: 'tank', x: 250, y: 210, width: 380, height: 650, label: 'T-101', tagName: 'TANK_LEVEL' },
    numberBox('tank-level', 760, 210, 250, 100, '현재 수위', 'TANK_LEVEL'),
    numberBox('tank-hh', 1040, 210, 220, 88, 'HH 설정', 'TANK_LEVEL_HH'),
    numberBox('tank-h', 1288, 210, 220, 88, 'H 설정', 'TANK_LEVEL_H'),
    numberBox('tank-l', 1040, 320, 220, 88, 'L 설정', 'TANK_LEVEL_L'),
    numberBox('tank-ll', 1288, 320, 220, 88, 'LL 설정', 'TANK_LEVEL_LL'),
    valve('inlet-valve', 760, 500, 190, 140, 'XV-101 유입', 'INLET_VALVE_OPEN'),
    valve('outlet-valve', 1005, 500, 190, 140, 'MV-201 토출', 'VALVE_OPEN'),
    button('inlet-toggle', 760, 690, 190, 64, '유입밸브', 'INLET_VALVE_OPEN', '#254863', [{ id: 'inlet-toggle-act', type: 'bitToggle', enabled: true, tagName: 'INLET_VALVE_OPEN', requireSignature: true }]),
    button('outlet-toggle', 1005, 690, 190, 64, '토출밸브', 'VALVE_OPEN', '#254863', [{ id: 'outlet-toggle-act', type: 'bitToggle', enabled: true, tagName: 'VALVE_OPEN', requireSignature: true }]),
    mini('tank-history', 'historyTable', 1280, 500, 420, 254, '수위 이력', 'TANK_LEVEL sampled by historian'),
    warningBanner('tank-high-banner', 760, 820, 760, 40, '수위 High 이상: 유입 밸브/펌프 인터록을 확인하십시오.', 'TANK_LEVEL', 82),
    ...nav('screen-tank')
  ]);
}

function alarmsScreen(now: number): HmiScreen {
  return screen('screen-alarms', '알람', now, [
    text('alarm-title', 54, 76, 440, 54, '알람 감시'),
    mini('alarm-banner', 'alarmView', 70, 180, 820, 250, '알람 요약', 'Active / Cleared / Ack required'),
    mini('alarm-history', 'historyTable', 70, 470, 820, 380, '알람 이력', 'Runtime alarm event history'),
    lamp('alarm-active', 980, 180, 230, 54, '알람 발생', 'ALARM_ACTIVE'),
    numberBox('alarm-level', 980, 270, 230, 88, '탱크 수위', 'TANK_LEVEL'),
    numberBox('alarm-pressure', 1235, 270, 230, 88, '토출 압력', 'PRESSURE'),
    numberBox('alarm-temp', 1490, 270, 230, 88, '베어링 온도', 'PUMP_BEARING_TEMP'),
    text('alarm-note', 980, 450, 650, 90, 'Runtime에서는 알람 ACK 시 전자서명과 감사로그가 생성됩니다.'),
    ...nav('screen-alarms')
  ]);
}

function trendsScreen(now: number): HmiScreen {
  return screen('screen-trends', '트렌드', now, [
    text('trend-title', 54, 76, 440, 54, '트렌드 / 이력'),
    mini('process-trend', 'trend', 70, 170, 820, 330, '공정 트렌드', 'TANK_LEVEL / FLOW_RATE / PRESSURE'),
    mini('pump-trend-main', 'trend', 70, 540, 820, 330, '펌프 트렌드', 'PUMP_CURRENT / PUMP_VIBRATION / PUMP_BEARING_TEMP'),
    numberBox('trend-flow', 980, 170, 230, 94, '유량', 'FLOW_RATE'),
    numberBox('trend-pressure', 1235, 170, 230, 94, '압력', 'PRESSURE'),
    numberBox('trend-total', 1490, 170, 230, 94, '누적 유량', 'DISCHARGE_TOTAL'),
    mini('history-table', 'historyTable', 980, 330, 740, 310, 'Historian Query', '최근 운전 이력 조회'),
    ...nav('screen-trends')
  ]);
}

function settingsScreen(now: number): HmiScreen {
  return screen('screen-settings', '설정', now, [
    text('settings-title', 54, 76, 500, 54, '운전 설정 / PLC 연결'),
    mini('tag-watch-panel', 'tagWatch', 70, 170, 650, 330, '태그 감시', 'SYSTEM_READY / COMMS_OK / PUMP_RUNNING'),
    numberBox('xgt-d200', 790, 170, 260, 94, 'XGK D200 WORD', 'LS_XGK_D200_WORD'),
    numberBox('xgt-d202', 1080, 170, 260, 94, 'XGK D202 REAL', 'LS_XGK_D202_REAL'),
    text('xgt-note', 790, 310, 720, 96, 'LS XGK 실제 통신은 연결 편집기에서 LS XGK XGT Server를 활성화한 뒤 Preview를 시작하면 확인할 수 있습니다.'),
    lamp('settings-comm', 70, 560, 220, 54, '통신 정상', 'COMMS_OK'),
    lamp('settings-auto', 320, 560, 220, 54, '자동 모드', 'AUTO_MODE'),
    lamp('settings-estop', 570, 560, 220, 54, '비상정지', 'E_STOP_ACTIVE'),
    mini('security-note', 'alarmView', 790, 500, 600, 220, 'Part 11 운전 정책', '쓰기/알람 ACK는 Runtime에서 사용자 재인증과 전자서명을 요구합니다.'),
    ...nav('screen-settings')
  ]);
}

function screen(id: string, name: string, now: number, elements: HmiElement[]): HmiScreen {
  return { id, name, screenType: 'base', width: 1920, height: 1080, backgroundColor: '#071119', layers: ['Default'], elements, updatedAt: now };
}

function text(id: string, x: number, y: number, width: number, height: number, label: string): HmiElement {
  return { id, kind: 'text', x, y, width, height, label };
}

function lamp(id: string, x: number, y: number, width: number, height: number, label: string, tagName: string): HmiElement {
  return { id, kind: 'lamp', x, y, width, height, label, tagName, bindings: { stateTag: tagName, valueTag: tagName } };
}

function numberBox(id: string, x: number, y: number, width: number, height: number, label: string, tagName: string): HmiElement {
  return { id, kind: 'number', x, y, width, height, label, tagName, bindings: { valueTag: tagName } };
}

function pump(id: string, x: number, y: number, width: number, height: number, label: string): HmiElement {
  return {
    id,
    kind: 'pump',
    x,
    y,
    width,
    height,
    label,
    tagName: 'PUMP_RUNNING',
    bindings: { stateTag: 'PUMP_RUNNING', valueTag: 'PUMP_RUNNING' },
    rules: [
      {
        id: `${id}-rotate`,
        name: '운전 중 회전',
        enabled: true,
        logic: 'AND',
        conditions: [{ id: `${id}-run`, type: 'bit', tagName: 'PUMP_RUNNING', bitMode: 'on' }],
        effects: [{ id: `${id}-rotate-effect`, type: 'rotate', enabled: true, value: 0, secondValue: 359, periodMs: 1200, cycleMode: 'begin-end' }],
        actions: []
      }
    ]
  };
}

function valve(id: string, x: number, y: number, width: number, height: number, label: string, tagName: string): HmiElement {
  return {
    id,
    kind: 'valve',
    x,
    y,
    width,
    height,
    label,
    tagName,
    bindings: { stateTag: tagName, valueTag: tagName },
    rules: [
      {
        id: `${id}-color`,
        name: '열림 색상',
        enabled: true,
        logic: 'AND',
        conditions: [{ id: `${id}-open`, type: 'bit', tagName, bitMode: 'on' }],
        effects: [{ id: `${id}-fill`, type: 'fillColor', enabled: true, color: '#35d0ba' }],
        actions: []
      }
    ]
  };
}

function button(id: string, x: number, y: number, width: number, height: number, label: string, tagName: string, color: string, actions: ElementAction[]): HmiElement {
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
    security: { requireSignature: true, signatureMeaning: 'responsibility' },
    rules: [
      {
        id: `${id}-rule`,
        name: `${label} 동작`,
        enabled: true,
        logic: 'AND',
        conditions: [{ id: `${id}-click`, type: 'event', event: 'click' }],
        effects: [],
        actions
      }
    ]
  };
}

function mini(id: string, kind: HmiElement['kind'], x: number, y: number, width: number, height: number, label: string, body: string): HmiElement {
  return { id, kind, x, y, width, height, label: `${label}\n${body}` };
}

function warningBanner(id: string, x: number, y: number, width: number, height: number, label: string, tagName: string, threshold: number): HmiElement {
  return {
    id,
    kind: 'text',
    x,
    y,
    width,
    height,
    label,
    hidden: true,
    rules: [
      {
        id: `${id}-visible`,
        name: 'High condition banner',
        enabled: true,
        logic: 'AND',
        conditions: [{ id: `${id}-condition`, type: 'word', tagName, operator: '>', value: threshold }],
        effects: [
          { id: `${id}-show`, type: 'visibility', enabled: true, value: true },
          { id: `${id}-blink`, type: 'blink', enabled: true, periodMs: 650 },
          { id: `${id}-color`, type: 'textColor', enabled: true, color: '#ffce5c' }
        ],
        actions: []
      }
    ]
  };
}

function nav(activeScreenId: string): HmiElement[] {
  const items = [
    ['screen-main', '개요'],
    ['screen-pump', '펌프'],
    ['screen-tank', '탱크'],
    ['screen-alarms', '알람'],
    ['screen-trends', '트렌드'],
    ['screen-settings', '설정']
  ] as const;
  return items.map(([targetScreenId, label], index) => ({
    id: `nav-${activeScreenId}-${index}`,
    kind: 'pageLink' as const,
    x: 155 + index * 148,
    y: 1008,
    width: 146,
    height: 70,
    label,
    targetScreenId,
    color: targetScreenId === activeScreenId ? '#18384a' : '#0d1821'
  }));
}

function sampleAlarms(): AlarmRule[] {
  return [
    { id: 'alarm-level-high', tagName: 'TANK_LEVEL', condition: '>', threshold: 88, severity: 'critical', message: '탱크 수위 HH 초과', enabled: true, ackRequired: true },
    { id: 'alarm-level-low', tagName: 'TANK_LEVEL', condition: '<', threshold: 12, severity: 'warning', message: '탱크 수위 LL 미만', enabled: true, ackRequired: true },
    { id: 'alarm-pressure-high', tagName: 'PRESSURE', condition: '>', threshold: 4.5, severity: 'warning', message: '토출 압력 상승', enabled: true, ackRequired: true },
    { id: 'alarm-vibration-high', tagName: 'PUMP_VIBRATION', condition: '>', threshold: 7.5, severity: 'critical', message: '펌프 진동 High', enabled: true, ackRequired: true },
    { id: 'alarm-bearing-temp-high', tagName: 'PUMP_BEARING_TEMP', condition: '>', threshold: 85, severity: 'critical', message: '베어링 온도 High', enabled: true, ackRequired: true },
    { id: 'alarm-comm-loss', tagName: 'COMMS_OK', condition: '=', threshold: 0, severity: 'critical', message: 'PLC 통신 이상', enabled: true, ackRequired: true }
  ];
}

function sampleTrends(): TrendGroup[] {
  return [
    { id: 'trend-process', name: '공정 트렌드', tagNames: ['TANK_LEVEL', 'FLOW_RATE', 'PRESSURE', 'TEMPERATURE'], windowMinutes: 10 },
    { id: 'trend-pump', name: '펌프 상태 트렌드', tagNames: ['PUMP_CURRENT', 'PUMP_VIBRATION', 'PUMP_BEARING_TEMP', 'SEAL_WATER_PRESSURE'], windowMinutes: 30 },
    { id: 'trend-plc-test', name: 'XGK 테스트 트렌드', tagNames: ['LS_XGK_D200_WORD', 'LS_XGK_D202_REAL'], windowMinutes: 5 }
  ];
}

function sampleRecipes(): RecipeDefinition[] {
  return [
    { id: 'recipe-normal', name: 'Normal Operation', description: '일반 운전 수위/압력 기준', tagNames: ['TANK_LEVEL_HH', 'TANK_LEVEL_H', 'TANK_LEVEL_L', 'TANK_LEVEL_LL'] },
    { id: 'recipe-cleaning', name: 'Cleaning Mode', description: '세정 운전 기준값', tagNames: ['AUTO_MODE', 'INLET_VALVE_OPEN', 'VALVE_OPEN', 'BYPASS_VALVE_OPEN'] }
  ];
}

function sampleSymbols(now: number): SymbolDefinition[] {
  return [
    {
      id: 'symbol-pump-station',
      name: 'Pump Station Unit',
      category: '공정 / 펌프',
      description: '펌프, 상태 램프, 기동/정지 버튼을 묶은 기본 심볼',
      width: 360,
      height: 190,
      defaultTagPrefix: 'PUMP101',
      variables: [
        { name: 'RUN', type: 'boolean', role: 'state' },
        { name: 'CMD', type: 'boolean', role: 'command' },
        { name: 'CURRENT', type: 'number', role: 'value' }
      ],
      updatedAt: now,
      elements: [
        { id: 'pump-body', kind: 'pump', x: 96, y: 30, width: 150, height: 115, label: '{prefix} Pump', bindings: { stateTag: '{prefix}.RUN' } },
        { id: 'pump-run', kind: 'lamp', x: 12, y: 32, width: 92, height: 36, label: '운전', tagName: '{prefix}.RUN' },
        { id: 'pump-start', kind: 'button', x: 12, y: 124, width: 128, height: 42, label: '기동', tagName: '{prefix}.CMD' },
        { id: 'pump-stop', kind: 'button', x: 150, y: 124, width: 128, height: 42, label: '정지', tagName: '{prefix}.CMD', setValue: 0 }
      ]
    },
    {
      id: 'symbol-tank-summary',
      name: 'Tank Level Summary',
      category: '공정 / 탱크',
      description: '레벨 표시와 HH/LL 기준을 포함한 탱크 심볼',
      width: 260,
      height: 360,
      defaultTagPrefix: 'TANK101',
      variables: [{ name: 'LEVEL', type: 'number', role: 'value' }],
      updatedAt: now,
      elements: [
        { id: 'tank-shape', kind: 'tank', x: 45, y: 20, width: 170, height: 280, label: '{prefix}', tagName: '{prefix}.LEVEL' },
        { id: 'tank-number', kind: 'number', x: 35, y: 305, width: 190, height: 52, label: '수위', tagName: '{prefix}.LEVEL' }
      ]
    },
    ...industrial3dSymbols(now),
    ...highPerformanceSymbols(now)
  ];
}

function highPerformanceSymbols(now: number): SymbolDefinition[] {
  return highPerformanceSymbolDefinitions.map((definition) => {
    const role = definition.bindingRoles.includes('valueTag') ? 'value' : definition.bindingRoles.includes('writeTag') ? 'command' : 'state';
    const variableName = role === 'value' ? 'PV' : role === 'command' ? 'CMD' : 'STATE';
    const tagRole = role === 'value' ? 'valueTag' : role === 'command' ? 'writeTag' : 'stateTag';
    return {
      id: definition.id,
      name: definition.label,
      category: `ISA-101 / ${definition.category}`,
      description: '고성능 HMI 철학을 참고한 저채도 벡터 심볼입니다. 알람, 품질 이상, 비정상 상태만 의미색으로 강조합니다.',
      width: definition.defaultWidth,
      height: definition.defaultHeight,
      defaultTagPrefix: 'EQ101',
      variables: [{ name: variableName, type: role === 'value' ? 'number' : 'boolean', role }],
      updatedAt: now,
      elements: [
        {
          id: `${definition.id}-body`,
          kind: definition.elementKind,
          x: 0,
          y: 0,
          width: definition.defaultWidth,
          height: definition.defaultHeight,
          label: `{prefix} ${definition.label.replace('ISA ', '')}`,
          tagName: `{prefix}.${variableName}`,
          color: definition.normalColor,
          bindings: { [tagRole]: `{prefix}.${variableName}` }
        }
      ]
    };
  });
}

function industrial3dSymbols(now: number): SymbolDefinition[] {
  return [
    industrial3dSymbol(now, 'symbol-3d-centrifugal-pump', '3D Centrifugal Pump', '3D 산업 장비 / 펌프', 'centrifugalPump', 280, 190, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-vertical-pump', '3D Vertical Pump', '3D 산업 장비 / 펌프', 'verticalPump', 190, 270, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-compressor', '3D Compressor', '3D 산업 장비 / 회전기', 'compressor', 300, 200, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-blower', '3D Blower', '3D 산업 장비 / 회전기', 'blower', 280, 190, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-fan', '3D Fan', '3D 산업 장비 / 회전기', 'fan', 210, 210, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-agitator', '3D Agitator', '3D 산업 장비 / 탱크', 'agitator', 230, 290, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-mixer', '3D Mixer Tank', '3D 산업 장비 / 탱크', 'mixer', 270, 330, 'LEVEL', 'value'),
    industrial3dSymbol(now, 'symbol-3d-reactor', '3D Reactor', '3D 산업 장비 / 탱크', 'reactor', 290, 360, 'LEVEL', 'value'),
    industrial3dSymbol(now, 'symbol-3d-silo', '3D Silo', '3D 산업 장비 / 저장', 'silo', 240, 370, 'LEVEL', 'value'),
    industrial3dSymbol(now, 'symbol-3d-filter', '3D Filter Vessel', '3D 산업 장비 / 처리', 'filter', 230, 310, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-separator', '3D Separator', '3D 산업 장비 / 처리', 'separator', 340, 220, 'LEVEL', 'value'),
    industrial3dSymbol(now, 'symbol-3d-heat-exchanger', '3D Heat Exchanger', '3D 산업 장비 / 유틸리티', 'heatExchanger', 380, 180, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-boiler', '3D Boiler', '3D 산업 장비 / 유틸리티', 'boiler', 320, 280, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-chiller', '3D Chiller', '3D 산업 장비 / 유틸리티', 'chiller', 340, 230, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-cooling-tower', '3D Cooling Tower', '3D 산업 장비 / 유틸리티', 'coolingTower', 270, 320, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-conveyor', '3D Conveyor', '3D 산업 장비 / 물류', 'conveyor', 380, 160, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-robot-arm', '3D Robot Arm', '3D 산업 장비 / 물류', 'robotArm', 270, 260, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-flow-meter', '3D Flow Meter', '3D 산업 장비 / 계장', 'flowMeter', 220, 140, 'PV', 'value'),
    industrial3dSymbol(now, 'symbol-3d-control-panel', '3D Control Panel', '3D 산업 장비 / 전장', 'controlPanel', 240, 310, 'RUN', 'state'),
    industrial3dSymbol(now, 'symbol-3d-plc-rack', '3D PLC Rack', '3D 산업 장비 / 전장', 'plcRack', 260, 190, 'RUN', 'state')
  ];
}

function industrial3dSymbol(
  now: number,
  id: string,
  name: string,
  category: string,
  kind: HmiElement['kind'],
  width: number,
  height: number,
  variableName: string,
  role: 'value' | 'state'
): SymbolDefinition {
  const tagRole = role === 'state' ? 'stateTag' : 'valueTag';
  return {
    id,
    name,
    category,
    description: '확대/축소 시 깨지지 않도록 Konva 벡터 도형과 그라디언트로 렌더링되는 3D 느낌 산업용 심볼',
    width,
    height,
    defaultTagPrefix: 'EQ101',
    variables: [{ name: variableName, type: role === 'state' ? 'boolean' : 'number', role }],
    updatedAt: now,
    elements: [
      {
        id: `${id}-body`,
        kind,
        x: 0,
        y: 0,
        width,
        height,
        label: `{prefix} ${name.replace('3D ', '')}`,
        tagName: `{prefix}.${variableName}`,
        bindings: { [tagRole]: `{prefix}.${variableName}` }
      }
    ]
  };
}

function sampleTemplates(): TemplateDefinition[] {
  return [
    {
      id: 'template-pump-detail',
      name: 'Pump Detail Screen',
      category: '상세 화면',
      description: '펌프 상세 운전, 알람, 트렌드 영역을 포함한 화면 템플릿',
      screenType: 'base',
      width: 1280,
      height: 720,
      requiredTags: ['{prefix}.RUN', '{prefix}.CURRENT'],
      elements: [
        { id: 'tpl-title', kind: 'text', x: 34, y: 30, width: 360, height: 40, label: '{prefix} 상세' },
        { id: 'tpl-pump', kind: 'pump', x: 180, y: 160, width: 220, height: 170, label: '{prefix}', tagName: '{prefix}.RUN' },
        { id: 'tpl-current', kind: 'number', x: 460, y: 165, width: 210, height: 74, label: '전류', tagName: '{prefix}.CURRENT' },
        { id: 'tpl-trend', kind: 'trend', x: 720, y: 140, width: 430, height: 240, label: '운전 트렌드' }
      ]
    },
    {
      id: 'template-3d-utility-overview',
      name: '3D Utility Overview',
      category: '3D 산업 화면',
      description: '보일러, 칠러, 열교환기, 냉각탑을 3D 벡터 심볼로 빠르게 배치하는 유틸리티 화면 템플릿',
      screenType: 'base',
      width: 1280,
      height: 720,
      requiredTags: ['{prefix}.BOILER.RUN', '{prefix}.CHILLER.RUN', '{prefix}.FLOW.PV'],
      elements: [
        { id: 'tpl-3d-title', kind: 'text', x: 34, y: 28, width: 460, height: 42, label: '{prefix} 유틸리티 개요' },
        { id: 'tpl-3d-boiler', kind: 'boiler', x: 80, y: 140, width: 260, height: 230, label: '보일러', tagName: '{prefix}.BOILER.RUN', bindings: { stateTag: '{prefix}.BOILER.RUN' } },
        { id: 'tpl-3d-chiller', kind: 'chiller', x: 395, y: 160, width: 290, height: 200, label: '칠러', tagName: '{prefix}.CHILLER.RUN', bindings: { stateTag: '{prefix}.CHILLER.RUN' } },
        { id: 'tpl-3d-hex', kind: 'heatExchanger', x: 735, y: 185, width: 350, height: 165, label: '열교환기', tagName: '{prefix}.HEX.RUN', bindings: { stateTag: '{prefix}.HEX.RUN' } },
        { id: 'tpl-3d-tower', kind: 'coolingTower', x: 940, y: 375, width: 230, height: 275, label: '냉각탑', tagName: '{prefix}.TOWER.RUN', bindings: { stateTag: '{prefix}.TOWER.RUN' } },
        { id: 'tpl-3d-flow', kind: 'flowMeter', x: 430, y: 440, width: 200, height: 130, label: '순환 유량', tagName: '{prefix}.FLOW.PV', bindings: { valueTag: '{prefix}.FLOW.PV' } },
        { id: 'tpl-3d-pipe-a', kind: 'pipe', x: 320, y: 250, width: 95, height: 34, label: '배관' },
        { id: 'tpl-3d-pipe-b', kind: 'pipe', x: 670, y: 250, width: 85, height: 34, label: '배관' },
        { id: 'tpl-3d-status', kind: 'tagWatch', x: 80, y: 450, width: 280, height: 155, label: '유틸리티 태그 감시' }
      ]
    },
    {
      id: 'template-3d-packaging-cell',
      name: '3D Packaging Cell',
      category: '3D 산업 화면',
      description: '컨베이어, 로봇 암, 제어반, 센서를 포함한 물류/포장 셀 템플릿',
      screenType: 'base',
      width: 1280,
      height: 720,
      requiredTags: ['{prefix}.CONVEYOR.RUN', '{prefix}.ROBOT.RUN', '{prefix}.PANEL.RUN'],
      elements: [
        { id: 'tpl-cell-title', kind: 'text', x: 34, y: 28, width: 460, height: 42, label: '{prefix} 포장 셀' },
        { id: 'tpl-cell-conveyor', kind: 'conveyor', x: 180, y: 420, width: 520, height: 175, label: '컨베이어', tagName: '{prefix}.CONVEYOR.RUN', bindings: { stateTag: '{prefix}.CONVEYOR.RUN' } },
        { id: 'tpl-cell-robot', kind: 'robotArm', x: 670, y: 245, width: 300, height: 300, label: '로봇 암', tagName: '{prefix}.ROBOT.RUN', bindings: { stateTag: '{prefix}.ROBOT.RUN' } },
        { id: 'tpl-cell-panel', kind: 'controlPanel', x: 980, y: 210, width: 220, height: 300, label: '제어반', tagName: '{prefix}.PANEL.RUN', bindings: { stateTag: '{prefix}.PANEL.RUN' } },
        { id: 'tpl-cell-sensor', kind: 'sensor', x: 375, y: 245, width: 120, height: 150, label: '검출 센서', tagName: '{prefix}.SENSOR.ON', bindings: { stateTag: '{prefix}.SENSOR.ON' } },
        { id: 'tpl-cell-count', kind: 'number', x: 80, y: 210, width: 220, height: 82, label: '생산 수량', tagName: '{prefix}.COUNT.PV', bindings: { valueTag: '{prefix}.COUNT.PV' } },
        { id: 'tpl-cell-alarm', kind: 'alarmView', x: 80, y: 320, width: 270, height: 140, label: '셀 알람' }
      ]
    }
  ];
}

function defaultDockLayout(now: number): DockLayout {
  return {
    id: 'layout-default',
    name: '상용 Studio 기본 레이아웃',
    updatedAt: now,
    panels: [
      { id: 'projectExplorer', area: 'left', order: 1, size: 230, visible: true, pinned: true },
      { id: 'objectLibrary', area: 'left', order: 2, size: 220, visible: true, pinned: true },
      { id: 'tagBrowser', area: 'left', order: 3, size: 220, visible: true, pinned: false },
      { id: 'properties', area: 'right', order: 1, size: 340, visible: true, pinned: true },
      { id: 'output', area: 'bottom', order: 1, size: 210, visible: true, pinned: true },
      { id: 'diagnostics', area: 'bottom', order: 2, size: 210, visible: true, pinned: true },
      { id: 'searchResults', area: 'bottom', order: 3, size: 210, visible: false, pinned: false },
      { id: 'tagWatch', area: 'bottom', order: 4, size: 210, visible: true, pinned: true }
    ]
  };
}

function defaultShortcuts(): ShortcutBinding[] {
  return [
    { commandId: 'project.save', shortcut: 'Ctrl+S' },
    { commandId: 'edit.undo', shortcut: 'Ctrl+Z' },
    { commandId: 'edit.redo', shortcut: 'Ctrl+Y' },
    { commandId: 'edit.copy', shortcut: 'Ctrl+C' },
    { commandId: 'edit.paste', shortcut: 'Ctrl+V' },
    { commandId: 'object.delete', shortcut: 'Delete' },
    { commandId: 'search.global', shortcut: 'Ctrl+Shift+F' },
    { commandId: 'command.palette', shortcut: 'Ctrl+Shift+P' },
    { commandId: 'preview.toggle', shortcut: 'F5' }
  ];
}

function tag(
  now: number,
  id: string,
  name: string,
  type: TagType,
  address: string,
  value: number | string,
  unit: string,
  min: number,
  max: number,
  writable: boolean,
  simulator: string,
  groupId?: string,
  options: Partial<StudioTag> = {}
): StudioTag {
  return {
    id,
    name,
    type,
    dataFormat: options.dataFormat ?? (type === 'boolean' ? 'bool' : type === 'string' ? 'string' : 'uint16'),
    wordOrder: options.wordOrder ?? 'low-high',
    connectionId: options.connectionId ?? 'conn-sim',
    address,
    scanCycleMs: options.scanCycleMs ?? 750,
    readable: options.readable ?? true,
    writable,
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
    simulator,
    updatedAt: now
  };
}
