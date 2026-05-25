import type {
  EditorLibraryPreference,
  ElementKind,
  HighPerformanceSymbolDefinition,
  HmiStyleGuide,
  SymbolCategory,
  SymbolPreviewMetadata,
  SymbolSemanticRole,
  VectorSymbolDefinition
} from './types';

type VectorSeed = {
  id: string;
  kind: ElementKind;
  label: string;
  category: SymbolCategory;
  width: number;
  height: number;
  accentColor: string;
  roles: VectorSymbolDefinition['bindingRoles'];
  terms: string[];
};

type HighPerformanceSeed = VectorSeed & {
  semanticRole: SymbolSemanticRole;
};

const rotatingRoles: VectorSymbolDefinition['bindingRoles'] = ['stateTag', 'writeTag', 'valueTag', 'alarmTag'];
const vesselRoles: VectorSymbolDefinition['bindingRoles'] = ['valueTag', 'stateTag', 'alarmTag'];
const utilityRoles: VectorSymbolDefinition['bindingRoles'] = ['stateTag', 'valueTag', 'alarmTag'];
const instrumentRoles: VectorSymbolDefinition['bindingRoles'] = ['valueTag', 'stateTag', 'alarmTag'];

export const isa101StyleGuide: HmiStyleGuide = {
  id: 'isa-101-high-performance',
  name: 'High Performance / ISA-101 style',
  description: 'Low-saturation equipment colors with alarms, bad quality, and abnormal states reserved for meaning colors.',
  background: '#d8dde1',
  foreground: '#25313a',
  equipment: '#8c969e',
  line: '#687580',
  alarmHigh: '#d85c51',
  alarmMedium: '#d6a13d',
  alarmLow: '#6f89b8',
  qualityBad: '#8f4fd6',
  qualityStale: '#7a8288'
};

const vectorSeeds: VectorSeed[] = [
  { id: 'symbol-vector-pump', kind: 'pump', label: '펌프/모터', category: 'process', width: 230, height: 170, accentColor: '#5fe3bd', roles: rotatingRoles, terms: ['pump', 'motor', '펌프', '모터'] },
  { id: 'symbol-vector-tank', kind: 'tank', label: '탱크', category: 'vessel', width: 250, height: 430, accentColor: '#5fa7ff', roles: vesselRoles, terms: ['tank', 'level', '탱크', '수위'] },
  { id: 'symbol-vector-valve', kind: 'valve', label: '밸브', category: 'instrument', width: 190, height: 140, accentColor: '#69cf63', roles: ['stateTag', 'writeTag', 'alarmTag'], terms: ['valve', 'open', '밸브'] },
  { id: 'symbol-vector-gauge', kind: 'gauge', label: '게이지', category: 'instrument', width: 190, height: 150, accentColor: '#35d0ba', roles: instrumentRoles, terms: ['gauge', 'meter', '게이지'] },
  { id: 'symbol-3d-centrifugal-pump', kind: 'centrifugalPump', label: '3D 원심 펌프', category: 'rotating', width: 280, height: 190, accentColor: '#5fe3bd', roles: rotatingRoles, terms: ['centrifugal', 'pump', '원심', '펌프'] },
  { id: 'symbol-3d-vertical-pump', kind: 'verticalPump', label: '3D 수직 펌프', category: 'rotating', width: 190, height: 270, accentColor: '#69d391', roles: rotatingRoles, terms: ['vertical', 'pump', '수직', '펌프'] },
  { id: 'symbol-3d-compressor', kind: 'compressor', label: '3D 컴프레서', category: 'rotating', width: 300, height: 200, accentColor: '#69d391', roles: rotatingRoles, terms: ['compressor', 'air', '컴프레서', '압축기'] },
  { id: 'symbol-3d-blower', kind: 'blower', label: '3D 블로워', category: 'rotating', width: 280, height: 190, accentColor: '#69d391', roles: rotatingRoles, terms: ['blower', 'fan', '블로워', '송풍기'] },
  { id: 'symbol-3d-fan', kind: 'fan', label: '3D 팬', category: 'rotating', width: 200, height: 200, accentColor: '#89e4cf', roles: rotatingRoles, terms: ['fan', 'vent', '팬', '환기'] },
  { id: 'symbol-3d-agitator', kind: 'agitator', label: '3D 교반기', category: 'vessel', width: 230, height: 300, accentColor: '#bffff2', roles: vesselRoles, terms: ['agitator', 'mixer', '교반', '믹서'] },
  { id: 'symbol-3d-mixer', kind: 'mixer', label: '3D 믹서 탱크', category: 'vessel', width: 270, height: 330, accentColor: '#5fa7ff', roles: vesselRoles, terms: ['mixer', 'tank', '믹서', '탱크'] },
  { id: 'symbol-3d-silo', kind: 'silo', label: '3D 사일로', category: 'vessel', width: 240, height: 370, accentColor: '#74e4ec', roles: vesselRoles, terms: ['silo', 'hopper', '사일로', '저장'] },
  { id: 'symbol-3d-reactor', kind: 'reactor', label: '3D 반응기', category: 'vessel', width: 280, height: 360, accentColor: '#67c7a2', roles: vesselRoles, terms: ['reactor', 'vessel', '반응기', '용기'] },
  { id: 'symbol-3d-separator', kind: 'separator', label: '3D 세퍼레이터', category: 'vessel', width: 340, height: 220, accentColor: '#5fa7ff', roles: vesselRoles, terms: ['separator', '분리기', '세퍼레이터'] },
  { id: 'symbol-3d-filter', kind: 'filter', label: '3D 필터', category: 'vessel', width: 230, height: 310, accentColor: '#74e4ec', roles: vesselRoles, terms: ['filter', '필터'] },
  { id: 'symbol-3d-heat-exchanger', kind: 'heatExchanger', label: '3D 열교환기', category: 'utility', width: 370, height: 180, accentColor: '#7bdcff', roles: utilityRoles, terms: ['heat exchanger', '열교환기'] },
  { id: 'symbol-3d-boiler', kind: 'boiler', label: '3D 보일러', category: 'utility', width: 310, height: 270, accentColor: '#ffb86b', roles: utilityRoles, terms: ['boiler', 'steam', '보일러'] },
  { id: 'symbol-3d-chiller', kind: 'chiller', label: '3D 칠러', category: 'utility', width: 330, height: 230, accentColor: '#68d8ff', roles: utilityRoles, terms: ['chiller', '냉동기', '칠러'] },
  { id: 'symbol-3d-cooling-tower', kind: 'coolingTower', label: '3D 냉각탑', category: 'utility', width: 270, height: 320, accentColor: '#8fe8ff', roles: utilityRoles, terms: ['cooling tower', '냉각탑'] },
  { id: 'symbol-3d-conveyor', kind: 'conveyor', label: '3D 컨베이어', category: 'logistics', width: 370, height: 160, accentColor: '#74e4ec', roles: ['stateTag', 'writeTag', 'alarmTag'], terms: ['conveyor', '컨베이어', '물류'] },
  { id: 'symbol-3d-robot-arm', kind: 'robotArm', label: '3D 로봇 암', category: 'logistics', width: 270, height: 260, accentColor: '#74e4ec', roles: ['stateTag', 'writeTag', 'alarmTag'], terms: ['robot', 'arm', '로봇'] },
  { id: 'symbol-3d-plc-rack', kind: 'plcRack', label: '3D PLC 랙', category: 'electrical', width: 260, height: 190, accentColor: '#69d391', roles: ['stateTag', 'alarmTag'], terms: ['plc', 'rack', '랙', '제어'] },
  { id: 'symbol-3d-control-panel', kind: 'controlPanel', label: '3D 제어반', category: 'electrical', width: 240, height: 310, accentColor: '#69d391', roles: ['stateTag', 'alarmTag'], terms: ['panel', 'cabinet', '제어반', '전장'] },
  { id: 'symbol-3d-sensor', kind: 'sensor', label: '3D 센서', category: 'instrument', width: 140, height: 160, accentColor: '#69d391', roles: instrumentRoles, terms: ['sensor', 'transmitter', '센서'] },
  { id: 'symbol-3d-actuator', kind: 'actuator', label: '3D 액추에이터', category: 'instrument', width: 220, height: 110, accentColor: '#69d391', roles: ['stateTag', 'writeTag', 'alarmTag'], terms: ['actuator', '액추에이터'] },
  { id: 'symbol-3d-flow-meter', kind: 'flowMeter', label: '3D 유량계', category: 'instrument', width: 220, height: 140, accentColor: '#74e4ec', roles: instrumentRoles, terms: ['flow', 'meter', '유량계'] }
];

const highPerformanceSeeds: HighPerformanceSeed[] = [
  { id: 'symbol-isa-pump', kind: 'pump', label: 'ISA 펌프', category: 'process', width: 220, height: 150, accentColor: isa101StyleGuide.equipment, roles: rotatingRoles, terms: ['isa', 'pump', 'high performance', '펌프'], semanticRole: 'equipment' },
  { id: 'symbol-isa-motor', kind: 'motor', label: 'ISA 모터', category: 'rotating', width: 180, height: 120, accentColor: isa101StyleGuide.equipment, roles: rotatingRoles, terms: ['isa', 'motor', '모터'], semanticRole: 'equipment' },
  { id: 'symbol-isa-valve', kind: 'valve', label: 'ISA 밸브', category: 'instrument', width: 170, height: 120, accentColor: isa101StyleGuide.equipment, roles: ['stateTag', 'writeTag', 'alarmTag'], terms: ['isa', 'valve', '밸브'], semanticRole: 'equipment' },
  { id: 'symbol-isa-tank', kind: 'tank', label: 'ISA 탱크', category: 'vessel', width: 220, height: 340, accentColor: isa101StyleGuide.equipment, roles: vesselRoles, terms: ['isa', 'tank', 'level', '탱크'], semanticRole: 'equipment' },
  { id: 'symbol-isa-vessel', kind: 'reactor', label: 'ISA 용기', category: 'vessel', width: 230, height: 310, accentColor: isa101StyleGuide.equipment, roles: vesselRoles, terms: ['isa', 'vessel', 'reactor', '용기'], semanticRole: 'equipment' },
  { id: 'symbol-isa-pipe', kind: 'pipe', label: 'ISA 배관', category: 'process', width: 260, height: 44, accentColor: isa101StyleGuide.line, roles: ['stateTag', 'alarmTag'], terms: ['isa', 'pipe', '배관'], semanticRole: 'equipment' },
  { id: 'symbol-isa-blower', kind: 'blower', label: 'ISA 블로워', category: 'rotating', width: 220, height: 150, accentColor: isa101StyleGuide.equipment, roles: rotatingRoles, terms: ['isa', 'blower', 'fan', '블로워'], semanticRole: 'equipment' },
  { id: 'symbol-isa-conveyor', kind: 'conveyor', label: 'ISA 컨베이어', category: 'logistics', width: 320, height: 120, accentColor: isa101StyleGuide.equipment, roles: ['stateTag', 'writeTag', 'alarmTag'], terms: ['isa', 'conveyor', '컨베이어'], semanticRole: 'equipment' },
  { id: 'symbol-isa-heater', kind: 'boiler', label: 'ISA 히터', category: 'utility', width: 220, height: 180, accentColor: isa101StyleGuide.equipment, roles: utilityRoles, terms: ['isa', 'heater', 'boiler', '히터'], semanticRole: 'equipment' },
  { id: 'symbol-isa-chiller', kind: 'chiller', label: 'ISA 칠러', category: 'utility', width: 240, height: 160, accentColor: isa101StyleGuide.equipment, roles: utilityRoles, terms: ['isa', 'chiller', '칠러'], semanticRole: 'equipment' },
  { id: 'symbol-isa-sensor', kind: 'sensor', label: 'ISA 센서', category: 'instrument', width: 130, height: 140, accentColor: isa101StyleGuide.equipment, roles: instrumentRoles, terms: ['isa', 'sensor', 'transmitter', '센서'], semanticRole: 'measurement' },
  { id: 'symbol-isa-gauge', kind: 'gauge', label: 'ISA 게이지', category: 'instrument', width: 170, height: 130, accentColor: isa101StyleGuide.equipment, roles: instrumentRoles, terms: ['isa', 'gauge', 'indicator', '게이지'], semanticRole: 'measurement' },
  { id: 'symbol-isa-numeric', kind: 'number', label: 'ISA 숫자 표시', category: 'data', width: 190, height: 72, accentColor: isa101StyleGuide.foreground, roles: ['valueTag', 'alarmTag', 'colorTag'], terms: ['isa', 'numeric', 'indicator', '숫자'], semanticRole: 'measurement' },
  { id: 'symbol-isa-alarm-banner', kind: 'alarmView', label: 'ISA 알람 배너', category: 'data', width: 360, height: 120, accentColor: isa101StyleGuide.alarmHigh, roles: ['alarmTag'], terms: ['isa', 'alarm', 'banner', '알람'], semanticRole: 'alarm' },
  { id: 'symbol-isa-trend-mini', kind: 'trend', label: 'ISA 미니 트렌드', category: 'data', width: 360, height: 150, accentColor: isa101StyleGuide.alarmLow, roles: ['valueTag'], terms: ['isa', 'trend', 'history', '트렌드'], semanticRole: 'measurement' },
  { id: 'symbol-isa-faceplate-link', kind: 'pageLink', label: 'ISA 페이스플레이트 링크', category: 'screen', width: 190, height: 58, accentColor: isa101StyleGuide.foreground, roles: ['stateTag', 'alarmTag'], terms: ['isa', 'faceplate', 'popup', '페이스플레이트'], semanticRole: 'navigation' }
];

export const highPerformanceSymbolDefinitions: HighPerformanceSymbolDefinition[] = highPerformanceSeeds.map((seed) => ({
  ...definitionForSeed(seed),
  styleGuide: 'isa-101',
  semanticRole: seed.semanticRole,
  normalColor: isa101StyleGuide.equipment,
  abnormalColor: isa101StyleGuide.alarmHigh,
  qualityBadColor: isa101StyleGuide.qualityBad
}));

export const vectorSymbolDefinitions: VectorSymbolDefinition[] = [
  ...vectorSeeds.map(definitionForSeed),
  ...highPerformanceSymbolDefinitions
];

export const defaultEditorLibraryPreference: EditorLibraryPreference = {
  favoriteSymbolIds: [
    'symbol-isa-pump',
    'symbol-isa-tank',
    'symbol-isa-valve',
    'symbol-3d-centrifugal-pump',
    'symbol-3d-heat-exchanger'
  ],
  recentSymbolIds: [],
  showVectorOnly: true,
  thumbnailSize: 'comfortable',
  updatedAt: 0
};

export function vectorMetadataForKind(kind: ElementKind | undefined): VectorSymbolDefinition | undefined {
  if (!kind) return undefined;
  return vectorSymbolDefinitions.find((definition) => definition.elementKind === kind);
}

export function vectorPreviewForSymbolId(symbolId: string): SymbolPreviewMetadata | undefined {
  return vectorSymbolDefinitions.find((definition) => definition.id === symbolId)?.preview;
}

function definitionForSeed(seed: VectorSeed): VectorSymbolDefinition {
  return {
    id: seed.id,
    elementKind: seed.kind,
    category: seed.category,
    label: seed.label,
    defaultWidth: seed.width,
    defaultHeight: seed.height,
    bindingRoles: seed.roles,
    preview: previewForSeed(seed)
  };
}

function previewForSeed(seed: VectorSeed): SymbolPreviewMetadata {
  return {
    thumbnailKind: seed.kind,
    category: seed.category,
    isVector: true,
    accentColor: seed.accentColor,
    searchTerms: seed.terms,
    notes: seed.id.startsWith('symbol-isa-')
      ? 'ISA-101 스타일을 참고한 고성능 HMI 벡터 심볼입니다. 정상 상태 색은 절제하고 알람/품질 이상만 의미색으로 강조합니다.'
      : '내장 심볼은 PNG/JPG가 아니라 Konva 벡터 도형과 그라디언트로 렌더링되어 확대/축소에도 선명합니다.'
  };
}
