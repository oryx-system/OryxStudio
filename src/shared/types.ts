export type TagType = 'number' | 'boolean' | 'string';
export type TagDataFormat = 'bool' | 'uint16' | 'int16' | 'uint32' | 'int32' | 'real32' | 'string';
export type WordOrder = 'low-high' | 'high-low';
export type DriverType = 'simulated' | 'xgt-tcp' | 'modbus-tcp' | 'modbus-rtu' | 'opc-ua';
export type DriverStatus = 'stopped' | 'running' | 'error';
export type TagQuality = 'good' | 'bad' | 'uncertain' | 'stale';
export type RuntimeMode = 'studio' | 'runtime';
export type ScreenType = 'base' | 'popup' | 'frame' | 'master' | 'image';
export type ResourceType = 'image' | 'svg' | 'font' | 'sound' | 'script' | 'report' | 'recipe' | 'template' | 'symbol';
export type DockPanelId = 'projectExplorer' | 'tagBrowser' | 'objectLibrary' | 'symbolLibrary' | 'properties' | 'output' | 'diagnostics' | 'searchResults' | 'tagWatch';
export type CommandScope = 'project' | 'screen' | 'edit' | 'object' | 'align' | 'tool' | 'preview' | 'transfer' | 'validation' | 'layout';
export type CommandStatus = 'enabled' | 'disabled' | 'planned';
export type UiFeedbackSeverity = 'success' | 'info' | 'warning' | 'error';
export type AddressArea = 'coil' | 'discrete-input' | 'input-register' | 'holding-register' | 'memory-bit' | 'memory-word';
export type Role = 'admin' | 'engineer' | 'operator' | 'viewer';
export type Permission = 'project.edit' | 'runtime.operate' | 'tag.write' | 'alarm.ack' | 'security.manage' | 'deploy.create' | 'signature.execute' | 'records.export';
export type SignatureMeaning = 'authorship' | 'approval' | 'review' | 'responsibility' | 'acknowledgement';
export type ElectronicRecordType =
  | 'tag-write'
  | 'alarm-event'
  | 'alarm-ack'
  | 'runtime-event'
  | 'history-sample'
  | 'deployment-approval'
  | 'audit-event'
  | 'recipe-apply'
  | 'critical-setting-change'
  | 'records-export'
  | 'runtime-backup'
  | 'audit-review'
  | 'tamper-report'
  | 'periodic-review';
export type AlarmCondition = '>' | '<' | '=' | '!=';
export type AlarmSeverity = 'info' | 'warning' | 'critical';
export type ElementKind =
  | 'text'
  | 'number'
  | 'string'
  | 'button'
  | 'lamp'
  | 'tank'
  | 'pump'
  | 'valve'
  | 'gauge'
  | 'trend'
  | 'alarmView'
  | 'motor'
  | 'pipe'
  | 'switch'
  | 'input'
  | 'image'
  | 'shape'
  | 'pageLink'
  | 'historyTable'
  | 'tagWatch'
  | 'slide'
  | 'rotatingIndicator'
  | 'popupWindow'
  | 'centrifugalPump'
  | 'verticalPump'
  | 'compressor'
  | 'blower'
  | 'fan'
  | 'agitator'
  | 'mixer'
  | 'conveyor'
  | 'heatExchanger'
  | 'filter'
  | 'separator'
  | 'silo'
  | 'reactor'
  | 'boiler'
  | 'chiller'
  | 'coolingTower'
  | 'robotArm'
  | 'plcRack'
  | 'controlPanel'
  | 'sensor'
  | 'actuator'
  | 'flowMeter';

export type ConditionType = 'always' | 'bit' | 'word' | 'string' | 'schedule' | 'event';
export type ConditionLogic = 'AND' | 'OR';
export type BitConditionMode = 'on' | 'off' | 'rising' | 'falling' | 'changed';
export type WordOperator = '>' | '>=' | '<' | '<=' | '=' | '!=' | 'between';
export type StringOperator = 'equals' | 'notEquals' | 'contains' | 'startsWith' | 'endsWith';
export type HmiEventType = 'click' | 'press' | 'release' | 'screen-open';
export type EffectType =
  | 'visibility'
  | 'enabled'
  | 'blink'
  | 'invert'
  | 'fillColor'
  | 'strokeColor'
  | 'textColor'
  | 'moveX'
  | 'moveY'
  | 'width'
  | 'height'
  | 'trackMove'
  | 'rotate'
  | 'image'
  | 'slideFrame';
export type ActionType = 'tagWrite' | 'bitSet' | 'bitReset' | 'bitToggle' | 'bitPulse' | 'wordSet' | 'wordAdd' | 'stringWrite' | 'screenNavigate' | 'popupOpen' | 'popupClose' | 'script';
export type CoordinateMode = 'absolute' | 'relative';
export type CycleMode = 'begin-end' | 'end-begin' | 'ping-pong' | 'reverse-ping-pong';
export type ScriptLanguage = 'javascript';
export type ScriptScope = 'object' | 'screen' | 'global';
export type ScriptTrigger = 'object-click' | 'screen-open' | 'tag-change' | 'preview-tick' | 'manual';

export type TagBindingTarget = 'value' | 'write' | 'state' | 'color' | 'image';
export type BindingRole = 'value' | 'write' | 'state' | 'text' | 'color' | 'image' | 'alarm' | 'quality';
export type BindingRefKind = 'tag' | 'directAddress';
export type SymbolCategory = 'basic' | 'process' | 'rotating' | 'vessel' | 'utility' | 'logistics' | 'electrical' | 'instrument' | 'data' | 'screen' | 'user';
export type SymbolBindingRole = 'valueTag' | 'stateTag' | 'writeTag' | 'alarmTag' | 'colorTag' | 'imageTag';
export type SymbolSemanticRole = 'equipment' | 'state' | 'command' | 'measurement' | 'alarm' | 'quality' | 'navigation';

export interface DirectAddressBinding {
  kind: 'directAddress';
  connectionId: string;
  address: string;
  dataType: TagType;
  dataFormat?: TagDataFormat;
  wordOrder?: WordOrder;
  scale?: number;
  offset?: number;
  writable?: boolean;
  label?: string;
}

export interface TagNameBinding {
  kind: 'tag';
  tagName: string;
}

export type BindingRef = string | TagNameBinding | DirectAddressBinding;

export interface SymbolPreviewMetadata {
  thumbnailKind: ElementKind;
  category: SymbolCategory;
  isVector: boolean;
  accentColor?: string;
  searchTerms: string[];
  notes?: string;
}

export interface VectorSymbolDefinition {
  id: string;
  elementKind: ElementKind;
  category: SymbolCategory;
  label: string;
  defaultWidth: number;
  defaultHeight: number;
  bindingRoles: SymbolBindingRole[];
  preview: SymbolPreviewMetadata;
}

export interface HighPerformanceSymbolDefinition extends VectorSymbolDefinition {
  styleGuide: 'isa-101';
  semanticRole: SymbolSemanticRole;
  normalColor: string;
  abnormalColor: string;
  qualityBadColor: string;
}

export interface HmiStyleGuide {
  id: string;
  name: string;
  description: string;
  background: string;
  foreground: string;
  equipment: string;
  line: string;
  alarmHigh: string;
  alarmMedium: string;
  alarmLow: string;
  qualityBad: string;
  qualityStale: string;
}

export interface SymbolFavorite {
  symbolId: string;
  updatedAt: number;
}

export interface EditorLibraryPreference {
  favoriteSymbolIds: string[];
  recentSymbolIds: string[];
  showVectorOnly: boolean;
  thumbnailSize: 'compact' | 'comfortable';
  updatedAt: number;
}

export interface ProjectManifest {
  id: string;
  name: string;
  version: string;
  schemaVersion: number;
  createdAt: number;
  updatedAt: number;
}

export type NewProjectScreenTemplate = 'blank' | 'pump-tank' | 'overview-nav' | 'purified-water-isa101';
export type NewProjectDriverPreset = 'none' | 'simulated' | 'purified-water-simulated' | 'ls-xgk-xgt-tcp' | 'ls-xgk-xgt-readonly' | 'ls-xgk-modbus-tcp' | 'modbus-rtu';

export interface NewProjectOptions {
  name: string;
  author?: string;
  customer?: string;
  width: number;
  height: number;
  backgroundColor?: string;
  screenTemplate: NewProjectScreenTemplate;
  driverPreset: NewProjectDriverPreset;
  includeXgkSampleTags?: boolean;
  xgtHost?: string;
  xgtPort?: number;
}

export interface DriverConnection {
  id: string;
  name: string;
  type: DriverType;
  enabled: boolean;
  scanCycleMs: number;
  preset?: 'generic-modbus' | 'ls-xgk-xgt-tcp' | 'ls-xgk-modbus-tcp' | 'ls-xgk-modbus-rtu';
  settings: Record<string, string | number | boolean>;
}

export interface AddressModel {
  raw: string;
  preset: DriverConnection['preset'];
  area: AddressArea;
  register: number;
  bitIndex?: number;
  dataType: TagType;
  dataFormat?: TagDataFormat;
  size: number;
  endian: 'big' | 'little' | 'word-swap';
  scale?: number;
  offset?: number;
}

export interface AddressValidationResult {
  valid: boolean;
  normalized?: string;
  model?: AddressModel;
  severity: 'ok' | 'warning' | 'error';
  message: string;
  hints: string[];
}

export interface AddressBookEntry {
  id: string;
  connectionId: string;
  area: AddressArea;
  address: string;
  dataFormat: TagDataFormat;
  wordOrder?: WordOrder;
  label: string;
  description?: string;
}

export interface RecentAddress {
  connectionId: string;
  address: string;
  dataFormat: TagDataFormat;
  wordOrder?: WordOrder;
  usedAt: number;
}

export interface BindingValidationResult {
  ok: boolean;
  ref?: BindingRef;
  address?: AddressValidationResult;
  message: string;
}

export interface BindingPickerState {
  mode: BindingRefKind;
  role: BindingRole;
  tagName?: string;
  directAddress?: DirectAddressBinding;
  recentAddresses: RecentAddress[];
}

export interface DevicePreset {
  id: NonNullable<DriverConnection['preset']>;
  name: string;
  driverType: DriverType;
  description: string;
  examples: string[];
}

export interface TagGroup {
  id: string;
  name: string;
  parentId?: string;
  description?: string;
}

export interface TagMember {
  id: string;
  name: string;
  type: TagType;
  addressOffset?: number;
  bitIndex?: number;
  unit?: string;
}

export interface TagUdt {
  id: string;
  name: string;
  description?: string;
  members: TagMember[];
}

export interface StudioTag {
  id: string;
  name: string;
  type: TagType;
  dataFormat?: TagDataFormat;
  wordOrder?: WordOrder;
  connectionId: string;
  address: string;
  scanCycleMs: number;
  readable: boolean;
  writable: boolean;
  initialValue: number | string;
  value: number | string;
  quality: TagQuality;
  diagnostic?: string;
  groupId?: string;
  udtId?: string;
  memberPath?: string;
  systemTag?: boolean;
  virtualTag?: boolean;
  addressModel?: AddressModel;
  unit: string;
  min: number;
  max: number;
  simulator: string;
  updatedAt: number;
}

export interface DriverReadResult {
  tagName: string;
  value: number | string;
  quality: TagQuality;
  timestamp: number;
  diagnostic?: string;
}

export interface DriverDiagnostic {
  connectionId: string;
  status: DriverStatus;
  message: string;
  timestamp: number;
}

export type ConnectionHardwareStatus = 'not-applicable' | 'skipped' | 'passed' | 'failed';

export interface ConnectionTestResult {
  connectionId: string;
  connectionName: string;
  status: DriverStatus;
  hardwareStatus: ConnectionHardwareStatus;
  preset?: DriverConnection['preset'];
  message: string;
  diagnostic?: string;
  profilePath?: string;
  hardwareResults?: HardwareTestResult[];
  testedAt: number;
}

export interface HardwareTestResult {
  connectionId: string;
  protocol: DriverType;
  address: string;
  dataFormat?: TagDataFormat;
  value?: number | string;
  status: 'passed' | 'failed' | 'skipped';
  skippedReason?: string;
  message?: string;
  timestamp: number;
}

export interface DriverHealth {
  connectionId: string;
  status: DriverStatus;
  lastScanAt?: number;
  lastGoodScanAt?: number;
  lastError?: string;
  reconnectCount: number;
  staleTags: string[];
  latencyMs?: number;
}

export type ConnectionHealth = DriverHealth;

export interface HmiElement {
  id: string;
  kind: ElementKind;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  caption?: string;
  showCaption?: boolean;
  showBindingBadge?: boolean;
  tagName?: string;
  color?: string;
  resourceId?: string;
  resourcePath?: string;
  setValue?: number | string;
  targetScreenId?: string;
  locked?: boolean;
  hidden?: boolean;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  groupId?: string;
  layerId?: string;
  bindings?: ElementBindings;
  rules?: ElementRule[];
  security?: ElementSecurity;
}

export interface TagDropSuggestion {
  id: string;
  label: string;
  kind: ElementKind;
  width: number;
  height: number;
  confidence: number;
  tagNames: string[];
  bindings: ElementBindings;
  reason: string;
}

export interface AuthoringPreset {
  id: string;
  name: string;
  category: 'symbol' | 'screen' | 'binding' | 'animation';
  description: string;
  targetKinds: ElementKind[];
}

export interface AnimationPreset extends AuthoringPreset {
  category: 'animation';
  createRule: 'pump-run' | 'valve-open' | 'tank-level' | 'lamp-blink' | 'pipe-flow' | 'alarm-color' | 'number-threshold';
}

export interface SymbolWizardRequest {
  screenId: string;
  symbolKind: 'pump' | 'tank' | 'valve' | 'alarm' | 'trend' | 'overview' | 'utility' | 'packaging' | 'rotating' | 'vessel' | 'isaOverview' | 'faceplate';
  tagPrefix: string;
  label: string;
  x: number;
  y: number;
  color?: string;
  requireSignature?: boolean;
  directBindings?: Partial<Record<BindingRole, DirectAddressBinding>>;
  styleGuideId?: string;
}

export interface ObjectSnapGuide {
  axis: 'x' | 'y';
  position: number;
  source: 'grid' | 'object-edge' | 'object-center' | 'spacing';
  targetIds: string[];
}

export interface GuideLine extends ObjectSnapGuide {
  label?: string;
}

export interface SnapCandidate {
  axis: 'x' | 'y';
  source: 'edge' | 'center' | 'spacing' | 'grid';
  position: number;
  distance: number;
  targetId?: string;
}

export interface MarqueeSelection {
  active: boolean;
  origin: { x: number; y: number };
  rect: { x: number; y: number; width: number; height: number };
}

export interface TransformBoxState {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  selectedIds: string[];
}

export interface AuthoringSelectionState {
  selectedIds: string[];
  primaryId?: string;
  marquee?: MarqueeSelection;
  transformBox?: TransformBoxState;
}

export interface StyleClipboard {
  color?: string;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  width?: number;
  height?: number;
  bindings?: ElementBindings;
  rules?: ElementRule[];
}

export interface BulkPropertyPatch {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  color?: string;
  tagPrefix?: string;
  locked?: boolean;
  hidden?: boolean;
  rule?: ElementRule;
}

export interface EditorPreference {
  snapGrid: number;
  objectSnap: boolean;
  smartGuides: boolean;
  showRulers: boolean;
  defaultTagDrop: 'suggest' | 'number' | 'lamp' | 'bind';
}

export interface ElementBindings {
  valueTag?: string;
  writeTag?: string;
  stateTag?: string;
  textTag?: string;
  colorTag?: string;
  imageTag?: string;
  alarmTag?: string;
  valueRef?: BindingRef;
  writeRef?: BindingRef;
  stateRef?: BindingRef;
  textRef?: BindingRef;
  colorRef?: BindingRef;
  imageRef?: BindingRef;
  alarmRef?: BindingRef;
  qualityRef?: BindingRef;
}

export interface ElementRule {
  id: string;
  name: string;
  enabled: boolean;
  logic: ConditionLogic;
  conditions: ElementCondition[];
  effects: ElementEffect[];
  actions: ElementAction[];
  execution?: ActionExecution;
}

export interface ElementCondition {
  id: string;
  type: ConditionType;
  tagName?: string;
  tagRef?: BindingRef;
  bitMode?: BitConditionMode;
  operator?: WordOperator | StringOperator;
  value?: number | string;
  secondValue?: number;
  event?: HmiEventType;
  schedule?: string;
}

export interface ElementEffect {
  id: string;
  type: EffectType;
  enabled: boolean;
  tagName?: string;
  tagRef?: BindingRef;
  value?: number | string | boolean;
  secondValue?: number;
  color?: string;
  periodMs?: number;
  step?: number;
  coordinateMode?: CoordinateMode;
  cycleMode?: CycleMode;
  points?: Array<{ x: number; y: number }>;
  scale?: { inputMin: number; inputMax: number; outputMin: number; outputMax: number };
}

export interface ElementAction {
  id: string;
  type: ActionType;
  enabled: boolean;
  tagName?: string;
  tagRef?: BindingRef;
  value?: number | string | boolean;
  targetScreenId?: string;
  script?: string;
  requireSignature?: boolean;
}

export interface ActionExecution {
  maxCount: number;
  intervalMs: number;
  delayMs: number;
}

export interface ElementSecurity {
  requiredRole?: Role;
  requireSignature?: boolean;
  signatureMeaning?: SignatureMeaning;
}

export interface ResolvedElementState {
  visible: boolean;
  enabled: boolean;
  opacity: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  fillColor?: string;
  strokeColor?: string;
  textColor?: string;
  invert: boolean;
  slideFrame?: number;
}

export interface ElementActionIntent {
  type: ActionType;
  tagName?: string;
  value?: number | string | boolean;
  targetScreenId?: string;
  requireSignature?: boolean;
  script?: string;
}

export interface ScriptDefinition {
  id: string;
  name: string;
  description?: string;
  language: ScriptLanguage;
  scope: ScriptScope;
  trigger: ScriptTrigger;
  enabled: boolean;
  code: string;
  timeoutMs: number;
  updatedAt: number;
}

export interface ScriptSnippet {
  id: string;
  name: string;
  description: string;
  scope: ScriptScope;
  trigger: ScriptTrigger;
  code: string;
}

export interface ScriptTestRequest {
  script: ScriptDefinition;
  event?: HmiEventType | 'manual';
  screenId?: string;
  elementId?: string;
}

export interface ScriptTestResult extends ScriptExecutionResult {
  validationIssues: string[];
}

export interface ScriptTagWrite {
  tagName: string;
  value: number | string;
  requireSignature?: boolean;
  reason?: string;
}

export interface ScriptObjectPatch {
  elementId: string;
  patch: Partial<Pick<HmiElement, 'label' | 'color' | 'hidden' | 'x' | 'y' | 'width' | 'height' | 'rotation' | 'flipX' | 'flipY'>>;
}

export interface ScriptExecutionResult {
  ok: boolean;
  scriptId?: string;
  durationMs: number;
  writes: ScriptTagWrite[];
  patches: ScriptObjectPatch[];
  navigation?: { targetScreenId: string };
  auditMessages: string[];
  error?: string;
}

export interface HmiScreen {
  id: string;
  name: string;
  screenType?: ScreenType;
  masterScreenId?: string;
  frameRefs?: Array<{ frameId: string; screenId: string; x: number; y: number; width: number; height: number }>;
  popupOptions?: { modal: boolean; width: number; height: number; closeOnOutsideClick: boolean };
  width: number;
  height: number;
  backgroundColor?: string;
  layers: string[];
  elements: HmiElement[];
  updatedAt: number;
}

export interface AlarmRule {
  id: string;
  tagName: string;
  condition: AlarmCondition;
  threshold: number;
  severity: AlarmSeverity;
  message: string;
  enabled: boolean;
  ackRequired: boolean;
}

export interface AlarmEvent {
  id: string;
  alarmId: string;
  tagName: string;
  severity: AlarmSeverity;
  message: string;
  state: 'active' | 'cleared';
  activeAt: number;
  clearedAt?: number;
  ackAt?: number;
}

export interface TrendGroup {
  id: string;
  name: string;
  tagNames: string[];
  windowMinutes: number;
}

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  passwordHash: string;
  enabled: boolean;
  failedLoginCount?: number;
  lockedUntil?: number;
  passwordExpiresAt?: number;
}

export interface RuntimeSession {
  userId: string;
  username: string;
  role: Role;
  permissions: Permission[];
  loginAt: number;
}

export interface AuditEvent {
  id: string;
  sequence?: number;
  timestamp: number;
  utcTimestamp?: string;
  timezone?: string;
  workstation?: string;
  userId: string;
  username?: string;
  role?: Role;
  action: string;
  target: string;
  result: 'allowed' | 'denied' | 'failed';
  details: string;
  previousHash?: string;
  hash?: string;
}

export interface ElectronicRecord {
  id: string;
  type: ElectronicRecordType;
  version: number;
  createdAt: number;
  utcTimestamp: string;
  createdBy: string;
  username: string;
  recordRef: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
  comment?: string;
  payload: string;
  previousHash?: string;
  recordHash: string;
}

export interface ElectronicSignature {
  id: string;
  recordId: string;
  recordHash: string;
  signerUserId: string;
  signerUsername: string;
  signerPrintedName: string;
  meaning: SignatureMeaning;
  reason: string;
  signedAt: number;
  utcTimestamp: string;
  signatureHash: string;
}

export interface SignRequest {
  username: string;
  password: string;
  meaning: SignatureMeaning;
  reason: string;
}

export interface RecordExport {
  id: string;
  exportedAt: number;
  exportedBy: string;
  format: 'json' | 'csv';
  recordCount: number;
  filePath?: string;
}

export interface AuditVerificationResult {
  hashChainValid: boolean;
  firstInvalidSequence?: number;
  checkedRows: number;
  generatedAt: number;
  message: string;
}

export interface TamperReport {
  generatedAt: number;
  audit: AuditVerificationResult;
  records: AuditVerificationResult;
  status: 'passed' | 'failed';
  filePath?: string;
}

export interface BackupRestoreResult {
  status: 'passed' | 'failed';
  filePath?: string;
  generatedAt: number;
  message: string;
  sizeBytes?: number;
}

export interface AuditReview {
  id: string;
  reviewedAt: number;
  reviewerUserId: string;
  reviewerUsername: string;
  scope: 'audit' | 'records' | 'signatures' | 'all';
  from?: number;
  to?: number;
  result: 'accepted' | 'requires-action';
  comment: string;
  verification: AuditVerificationResult;
}

export interface PeriodicReviewReport {
  id: string;
  generatedAt: number;
  generatedBy: string;
  periodStart: number;
  periodEnd: number;
  auditVerification: AuditVerificationResult;
  recordVerification: AuditVerificationResult;
  openIssues: number;
  filePath?: string;
}

export interface RecipeApplyRequest {
  recipeId: string;
  signature: SignRequest;
  reason: string;
}

export interface CriticalSettingChangeRecord {
  id: string;
  settingKey: string;
  previousValue: string;
  newValue: string;
  changedAt: number;
  changedBy: string;
  reason: string;
  signatureId?: string;
}

export interface WritePolicy {
  requireLogin: boolean;
  requireConfirmation: boolean;
  allowedRoles: Role[];
}

export interface HistorianRetention {
  maxDays: number;
  maxRows: number;
}

export interface RuntimeProfile {
  id: string;
  name: string;
  startScreenId: string;
  writePolicy: WritePolicy;
  historianRetention: HistorianRetention;
  alarmAckRequired: boolean;
}

export interface DeploymentProfile {
  id: string;
  name: string;
  runtimeProfileId: string;
  outputName: string;
}

export interface StudioResource {
  id: string;
  name: string;
  type: ResourceType;
  path: string;
  originalPath?: string;
  mimeType?: string;
  dataUrl?: string;
  size?: number;
  hash?: string;
  updatedAt: number;
}

export interface SymbolDefinition {
  id: string;
  name: string;
  category: string;
  description?: string;
  width: number;
  height: number;
  elements: HmiElement[];
  defaultTagPrefix?: string;
  variables: Array<{ name: string; type: TagType; role: 'value' | 'state' | 'command' | 'alarm' }>;
  updatedAt: number;
}

export interface SymbolInstance {
  id: string;
  symbolId: string;
  name: string;
  x: number;
  y: number;
  instanceOverrides: {
    tagPrefix?: string;
    label?: string;
    color?: string;
    security?: ElementSecurity;
    alarmClass?: string;
  };
}

export interface TemplateDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  screenType: ScreenType;
  width: number;
  height: number;
  elements: HmiElement[];
  requiredTags: string[];
}

export interface FaceplateTemplate extends TemplateDefinition {
  faceplateKind: 'pump' | 'tank' | 'valve' | 'motor' | 'generic';
  bindingRoles: BindingRole[];
}

export interface TemplateApplyRequest {
  templateId: string;
  screenId: string;
  tagPrefix?: string;
  directBindings?: Partial<Record<BindingRole, DirectAddressBinding>>;
  x?: number;
  y?: number;
}

export interface DockPanelState {
  id: DockPanelId;
  area: 'left' | 'right' | 'bottom' | 'center';
  order: number;
  size: number;
  visible: boolean;
  pinned: boolean;
}

export interface DockLayout {
  id: string;
  name: string;
  panels: DockPanelState[];
  updatedAt: number;
}

export interface Command {
  id: string;
  label: string;
  description: string;
  scope: CommandScope;
  category: string;
  status: CommandStatus;
  defaultShortcut?: string;
  disabledReason?: string;
  enabled: boolean;
}

export interface ShortcutBinding {
  commandId: string;
  shortcut: string;
  userDefined?: boolean;
}

export interface UiFeedbackEvent {
  id: string;
  timestamp: number;
  severity: UiFeedbackSeverity;
  source: string;
  message: string;
  detail?: string;
  commandId?: string;
}

export interface UxAuditResult {
  generatedAt: number;
  checkedActions: number;
  enabledActions: number;
  disabledActions: number;
  plannedActions: number;
  findings: string[];
}

export interface EmptyStateDefinition {
  title: string;
  message: string;
  actionLabel?: string;
  commandId?: string;
}

export interface RecipeDefinition {
  id: string;
  name: string;
  description?: string;
  tagNames: string[];
}

export interface ReportDefinition {
  id: string;
  name: string;
  description?: string;
  sections: Array<{ id: string; title: string; source: 'alarms' | 'history' | 'audit' | 'records' }>;
}

export interface LocalizationTable {
  id: string;
  locale: string;
  entries: Record<string, string>;
  updatedAt: number;
}

export interface AcceptanceTestResult {
  id: string;
  name: string;
  status: 'passed' | 'failed' | 'blocked';
  evidencePath?: string;
  executedAt: number;
}

export interface VisualCheckResult {
  id: string;
  viewport: string;
  screenshotPath: string;
  status: 'passed' | 'failed';
  notes: string;
}

export interface ValidationRun {
  id: string;
  startedAt: number;
  completedAt: number;
  issues: ValidationIssue[];
  acceptanceTests: AcceptanceTestResult[];
  visualChecks: VisualCheckResult[];
  hardwareTests?: ConnectionTestResult[];
  projectTemplate?: string;
  runtimeMode?: RuntimeMode | 'offline';
  hardwareStatus?: ConnectionHardwareStatus;
  part11Scope?: string[];
  annex11Scope?: string[];
  evidencePath?: string;
}

export interface LicenseInfo {
  customer: string;
  product: 'Oryx Studio' | 'Oryx Runtime';
  edition: 'pilot' | 'standard';
  issuedAt?: number;
  expiresAt?: number;
  machineId?: string;
  features: string[];
  signatureAlgorithm?: 'rsa-sha256';
  signature?: string;
}

export interface LicenseVerificationResult {
  valid: boolean;
  customer?: string;
  product?: LicenseInfo['product'];
  edition?: LicenseInfo['edition'];
  expiresAt?: number;
  machineMatched: boolean;
  features: string[];
  machineId: string;
  signed: boolean;
  message: string;
}

export interface HistoryPoint {
  tagName: string;
  value: number;
  sampledAt: number;
}

export interface RuntimeSoakReport {
  id: string;
  startedAt: number;
  completedAt: number;
  durationMs: number;
  scanCount: number;
  failedScans: number;
  avgLatencyMs: number;
  maxLatencyMs: number;
  memoryTrend: Array<{ timestamp: number; rss: number; heapUsed: number }>;
  dbSizeBytes: number;
  alarmCount: number;
  health: DriverHealth[];
  status: 'passed' | 'failed';
  message: string;
}

export interface StudioProject {
  manifest: ProjectManifest;
  connections: DriverConnection[];
  tagGroups: TagGroup[];
  tagUdts: TagUdt[];
  tags: StudioTag[];
  screens: HmiScreen[];
  symbols: SymbolDefinition[];
  vectorSymbols?: VectorSymbolDefinition[];
  symbolFavorites?: SymbolFavorite[];
  editorLibraryPreference?: EditorLibraryPreference;
  templates: TemplateDefinition[];
  alarms: AlarmRule[];
  trends: TrendGroup[];
  users: UserAccount[];
  runtimeProfiles: RuntimeProfile[];
  deploymentProfiles: DeploymentProfile[];
  studioResources: StudioResource[];
  scripts: ScriptDefinition[];
  recipes: RecipeDefinition[];
  reports: ReportDefinition[];
  localizationTables: LocalizationTable[];
  dockLayout: DockLayout;
  shortcuts: ShortcutBinding[];
  validationRuns: ValidationRun[];
  resources: string[];
}

export interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  source: string;
  message: string;
}

export interface ProjectSaveResult {
  project: StudioProject;
  filePath?: string;
}

export interface DeployResult {
  filePath: string;
  profileId: string;
}

export interface OryxApi {
  app: {
    mode: () => Promise<RuntimeMode>;
  };
  project: {
    current: () => Promise<StudioProject>;
    new: (options?: NewProjectOptions) => Promise<StudioProject>;
    open: () => Promise<ProjectSaveResult | undefined>;
    save: () => Promise<ProjectSaveResult>;
    saveAs: () => Promise<ProjectSaveResult | undefined>;
    validate: () => Promise<ValidationIssue[]>;
  };
  studio: {
    layout: {
      get: () => Promise<DockLayout>;
      save: (layout: DockLayout) => Promise<DockLayout>;
      reset: () => Promise<DockLayout>;
    };
    commands: {
      list: () => Promise<Command[]>;
      execute: (commandId: string) => Promise<boolean>;
    };
    search: {
      global: (query: string) => Promise<Array<{ type: string; id: string; label: string; detail: string }>>;
    };
  };
  editor: {
    preferences: {
      get: () => Promise<EditorPreference>;
      save: (preferences: EditorPreference) => Promise<EditorPreference>;
    };
    library: {
      getPreferences: () => Promise<EditorLibraryPreference>;
      savePreferences: (preferences: EditorLibraryPreference) => Promise<EditorLibraryPreference>;
    };
    presets: {
      list: () => Promise<AnimationPreset[]>;
      apply: (element: HmiElement, presetId: string, tagName?: string) => Promise<HmiElement>;
    };
  };
  deploy: {
    createBundle: (profileId: string) => Promise<DeployResult | undefined>;
  };
  license: {
    load: () => Promise<LicenseInfo | undefined>;
    current: () => Promise<LicenseInfo | undefined>;
    verify: () => Promise<LicenseVerificationResult>;
  };
  connections: {
    list: () => Promise<DriverConnection[]>;
    save: (connections: DriverConnection[]) => Promise<StudioProject>;
    test: (connectionId: string) => Promise<ConnectionTestResult>;
  };
  tags: {
    list: () => Promise<StudioTag[]>;
    save: (tags: StudioTag[]) => Promise<StudioProject>;
    saveGroups: (groups: TagGroup[]) => Promise<StudioProject>;
    write: (name: string, value: number | string, signature?: SignRequest) => Promise<StudioTag>;
    subscribe: (callback: (tags: StudioTag[]) => void) => () => void;
    importCsv: (csv: string) => Promise<StudioProject>;
    exportCsv: () => Promise<string>;
    validateAddress: (address: string, connectionId?: string) => Promise<AddressValidationResult>;
    suggestObjects: (tagNames: string[]) => Promise<TagDropSuggestion[]>;
  };
  screens: {
    list: () => Promise<Array<Pick<HmiScreen, 'id' | 'name' | 'updatedAt'>>>;
    get: (id: string) => Promise<HmiScreen>;
    save: (screen: HmiScreen) => Promise<StudioProject>;
    create: (name: string, screenType: ScreenType) => Promise<StudioProject>;
    duplicate: (screenId: string) => Promise<StudioProject>;
    rename: (screenId: string, name: string) => Promise<StudioProject>;
    delete: (screenId: string) => Promise<StudioProject>;
    setType: (screenId: string, screenType: ScreenType) => Promise<StudioProject>;
  };
  symbols: {
    list: () => Promise<SymbolDefinition[]>;
    save: (symbols: SymbolDefinition[]) => Promise<StudioProject>;
    createInstance: (symbolId: string, screenId: string, tagPrefix?: string) => Promise<StudioProject>;
    createFromSelection: (screenId: string, elementIds: string[], name: string) => Promise<StudioProject>;
    createWizardInstance: (request: SymbolWizardRequest) => Promise<StudioProject>;
    favorites: {
      list: () => Promise<SymbolFavorite[]>;
      save: (favorites: SymbolFavorite[]) => Promise<StudioProject>;
    };
    preview: {
      render: (symbolId: string) => Promise<SymbolPreviewMetadata | undefined>;
    };
  };
  templates: {
    list: () => Promise<TemplateDefinition[]>;
    apply: (templateId: string, screenId: string) => Promise<StudioProject>;
  };
  validation: {
    run: () => Promise<ValidationRun>;
    exportEvidence: () => Promise<string>;
  };
  recipes: {
    save: (recipes: RecipeDefinition[]) => Promise<StudioProject>;
  };
  resources: {
    save: (resources: StudioResource[]) => Promise<StudioProject>;
    importFile: () => Promise<StudioProject | undefined>;
  };
  scripts: {
    list: () => Promise<ScriptDefinition[]>;
    save: (scripts: ScriptDefinition[]) => Promise<StudioProject>;
    listSnippets: () => Promise<ScriptSnippet[]>;
    test: (request: ScriptTestRequest) => Promise<ScriptTestResult>;
  };
  security: {
    saveUsers: (users: UserAccount[]) => Promise<StudioProject>;
  };
  preview: {
    start: () => Promise<StudioProject>;
    stop: () => Promise<StudioProject>;
    status: () => Promise<DriverStatus>;
  };
  runtime: {
    start: () => Promise<void>;
    stop: () => Promise<void>;
    status: () => Promise<DriverStatus>;
    diagnostics: () => Promise<DriverDiagnostic[]>;
    health: () => Promise<DriverHealth[]>;
    backup: {
      create: () => Promise<BackupRestoreResult>;
      verify: () => Promise<BackupRestoreResult>;
    };
    recipes: {
      apply: (request: RecipeApplyRequest) => Promise<ElectronicRecord>;
    };
  };
  auth: {
    login: (username: string, password: string) => Promise<RuntimeSession | undefined>;
    logout: () => Promise<void>;
    current: () => Promise<RuntimeSession | undefined>;
    changePassword: (currentPassword: string, nextPassword: string) => Promise<boolean>;
    lockUser: (userId: string) => Promise<boolean>;
    unlockUser: (userId: string) => Promise<boolean>;
  };
  audit: {
    list: () => Promise<AuditEvent[]>;
    export: (format: 'json' | 'csv') => Promise<RecordExport>;
    verify: () => Promise<AuditVerificationResult>;
    review: (scope: AuditReview['scope'], comment: string, result: AuditReview['result']) => Promise<AuditReview>;
    listReviews: () => Promise<AuditReview[]>;
    exportReview: () => Promise<PeriodicReviewReport>;
  };
  records: {
    list: () => Promise<ElectronicRecord[]>;
    get: (id: string) => Promise<ElectronicRecord | undefined>;
    export: (format: 'json' | 'csv') => Promise<RecordExport>;
    verify: () => Promise<AuditVerificationResult>;
    exportTamperReport: () => Promise<TamperReport>;
  };
  signatures: {
    list: () => Promise<ElectronicSignature[]>;
    sign: (recordId: string, request: SignRequest) => Promise<ElectronicSignature>;
  };
  alarms: {
    list: () => Promise<AlarmEvent[]>;
    ack: (eventId: string, signature: SignRequest) => Promise<AlarmEvent>;
    rules: () => Promise<AlarmRule[]>;
    saveRules: (rules: AlarmRule[]) => Promise<StudioProject>;
  };
  trends: {
    save: (trends: TrendGroup[]) => Promise<StudioProject>;
  };
  history: {
    query: (tagNames: string[], from: number, to: number) => Promise<HistoryPoint[]>;
  };
}
