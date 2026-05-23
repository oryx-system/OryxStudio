import type { ElementKind, EditorLibraryPreference, SymbolCategory, SymbolPreviewMetadata, VectorSymbolDefinition } from './types';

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

const rotatingRoles: VectorSymbolDefinition['bindingRoles'] = ['stateTag', 'writeTag', 'valueTag', 'alarmTag'];
const vesselRoles: VectorSymbolDefinition['bindingRoles'] = ['valueTag', 'stateTag', 'alarmTag'];
const utilityRoles: VectorSymbolDefinition['bindingRoles'] = ['stateTag', 'valueTag', 'alarmTag'];
const instrumentRoles: VectorSymbolDefinition['bindingRoles'] = ['valueTag', 'stateTag', 'alarmTag'];

const vectorSeeds: VectorSeed[] = [
  { id: 'symbol-vector-pump', kind: 'pump', label: '펌프/모터', category: 'process', width: 230, height: 170, accentColor: '#5fe3bd', roles: rotatingRoles, terms: ['pump', 'motor', '펌프', '모터'] },
  { id: 'symbol-vector-tank', kind: 'tank', label: '탱크', category: 'vessel', width: 250, height: 430, accentColor: '#5fa7ff', roles: vesselRoles, terms: ['tank', 'level', '탱크', '수위'] },
  { id: 'symbol-vector-valve', kind: 'valve', label: '밸브', category: 'instrument', width: 190, height: 140, accentColor: '#69cf63', roles: ['stateTag', 'writeTag', 'alarmTag'], terms: ['valve', 'open', '밸브'] },
  { id: 'symbol-vector-gauge', kind: 'gauge', label: '게이지', category: 'instrument', width: 190, height: 150, accentColor: '#35d0ba', roles: instrumentRoles, terms: ['gauge', 'meter', '게이지'] },
  { id: 'symbol-3d-centrifugal-pump', kind: 'centrifugalPump', label: '3D 원심 펌프', category: 'rotating', width: 280, height: 190, accentColor: '#5fe3bd', roles: rotatingRoles, terms: ['centrifugal', 'pump', '원심', '펌프'] },
  { id: 'symbol-3d-vertical-pump', kind: 'verticalPump', label: '3D 수직 펌프', category: 'rotating', width: 190, height: 270, accentColor: '#69d391', roles: rotatingRoles, terms: ['vertical', 'pump', '수직'] },
  { id: 'symbol-3d-compressor', kind: 'compressor', label: '3D 컴프레서', category: 'rotating', width: 300, height: 200, accentColor: '#69d391', roles: rotatingRoles, terms: ['compressor', 'air', '컴프레서'] },
  { id: 'symbol-3d-blower', kind: 'blower', label: '3D 블로워', category: 'rotating', width: 280, height: 190, accentColor: '#69d391', roles: rotatingRoles, terms: ['blower', 'fan', '블로워'] },
  { id: 'symbol-3d-fan', kind: 'fan', label: '3D 팬', category: 'rotating', width: 200, height: 200, accentColor: '#89e4cf', roles: rotatingRoles, terms: ['fan', 'vent', '팬'] },
  { id: 'symbol-3d-agitator', kind: 'agitator', label: '3D 교반기', category: 'vessel', width: 230, height: 300, accentColor: '#bffff2', roles: vesselRoles, terms: ['agitator', 'mixer', '교반'] },
  { id: 'symbol-3d-mixer', kind: 'mixer', label: '3D 믹서 탱크', category: 'vessel', width: 270, height: 330, accentColor: '#5fa7ff', roles: vesselRoles, terms: ['mixer', 'tank', '믹서'] },
  { id: 'symbol-3d-silo', kind: 'silo', label: '3D 사일로', category: 'vessel', width: 240, height: 370, accentColor: '#74e4ec', roles: vesselRoles, terms: ['silo', 'hopper', '사일로'] },
  { id: 'symbol-3d-reactor', kind: 'reactor', label: '3D 반응기', category: 'vessel', width: 280, height: 360, accentColor: '#67c7a2', roles: vesselRoles, terms: ['reactor', 'vessel', '반응기'] },
  { id: 'symbol-3d-separator', kind: 'separator', label: '3D 세퍼레이터', category: 'vessel', width: 340, height: 220, accentColor: '#5fa7ff', roles: vesselRoles, terms: ['separator', '분리기', '세퍼레이터'] },
  { id: 'symbol-3d-filter', kind: 'filter', label: '3D 필터', category: 'vessel', width: 230, height: 310, accentColor: '#74e4ec', roles: vesselRoles, terms: ['filter', '필터'] },
  { id: 'symbol-3d-heat-exchanger', kind: 'heatExchanger', label: '3D 열교환기', category: 'utility', width: 370, height: 180, accentColor: '#7bdcff', roles: utilityRoles, terms: ['heat exchanger', '열교환'] },
  { id: 'symbol-3d-boiler', kind: 'boiler', label: '3D 보일러', category: 'utility', width: 310, height: 270, accentColor: '#ffb86b', roles: utilityRoles, terms: ['boiler', 'steam', '보일러'] },
  { id: 'symbol-3d-chiller', kind: 'chiller', label: '3D 칠러', category: 'utility', width: 330, height: 230, accentColor: '#68d8ff', roles: utilityRoles, terms: ['chiller', '냉동기', '칠러'] },
  { id: 'symbol-3d-cooling-tower', kind: 'coolingTower', label: '3D 냉각탑', category: 'utility', width: 270, height: 320, accentColor: '#8fe8ff', roles: utilityRoles, terms: ['cooling tower', '냉각탑'] },
  { id: 'symbol-3d-conveyor', kind: 'conveyor', label: '3D 컨베이어', category: 'logistics', width: 370, height: 160, accentColor: '#74e4ec', roles: ['stateTag', 'writeTag', 'alarmTag'], terms: ['conveyor', '컨베이어', '물류'] },
  { id: 'symbol-3d-robot-arm', kind: 'robotArm', label: '3D 로봇 암', category: 'logistics', width: 270, height: 260, accentColor: '#74e4ec', roles: ['stateTag', 'writeTag', 'alarmTag'], terms: ['robot', 'arm', '로봇'] },
  { id: 'symbol-3d-plc-rack', kind: 'plcRack', label: '3D PLC 랙', category: 'electrical', width: 260, height: 190, accentColor: '#69d391', roles: ['stateTag', 'alarmTag'], terms: ['plc', 'rack', '제어'] },
  { id: 'symbol-3d-control-panel', kind: 'controlPanel', label: '3D 제어반', category: 'electrical', width: 240, height: 310, accentColor: '#69d391', roles: ['stateTag', 'alarmTag'], terms: ['panel', 'cabinet', '제어반'] },
  { id: 'symbol-3d-sensor', kind: 'sensor', label: '3D 센서', category: 'instrument', width: 140, height: 160, accentColor: '#69d391', roles: instrumentRoles, terms: ['sensor', 'transmitter', '센서'] },
  { id: 'symbol-3d-actuator', kind: 'actuator', label: '3D 액추에이터', category: 'instrument', width: 220, height: 110, accentColor: '#69d391', roles: ['stateTag', 'writeTag', 'alarmTag'], terms: ['actuator', '액추에이터'] },
  { id: 'symbol-3d-flow-meter', kind: 'flowMeter', label: '3D 유량계', category: 'instrument', width: 220, height: 140, accentColor: '#74e4ec', roles: instrumentRoles, terms: ['flow', 'meter', '유량'] }
];

export const vectorSymbolDefinitions: VectorSymbolDefinition[] = vectorSeeds.map((seed) => ({
  id: seed.id,
  elementKind: seed.kind,
  category: seed.category,
  label: seed.label,
  defaultWidth: seed.width,
  defaultHeight: seed.height,
  bindingRoles: seed.roles,
  preview: previewForSeed(seed)
}));

export const defaultEditorLibraryPreference: EditorLibraryPreference = {
  favoriteSymbolIds: ['symbol-3d-centrifugal-pump', 'symbol-vector-tank', 'symbol-vector-valve', 'symbol-3d-heat-exchanger', 'symbol-3d-control-panel'],
  recentSymbolIds: [],
  showVectorOnly: true,
  thumbnailSize: 'comfortable',
  updatedAt: 0
};

export function vectorMetadataForKind(kind: ElementKind): VectorSymbolDefinition | undefined {
  return vectorSymbolDefinitions.find((definition) => definition.elementKind === kind);
}

export function vectorPreviewForSymbolId(symbolId: string): SymbolPreviewMetadata | undefined {
  return vectorSymbolDefinitions.find((definition) => definition.id === symbolId)?.preview;
}

function previewForSeed(seed: VectorSeed): SymbolPreviewMetadata {
  return {
    thumbnailKind: seed.kind,
    category: seed.category,
    isVector: true,
    accentColor: seed.accentColor,
    searchTerms: seed.terms,
    notes: '내장 심볼은 PNG/JPG가 아니라 Konva 벡터 도형과 그라디언트로 렌더링됩니다.'
  };
}
