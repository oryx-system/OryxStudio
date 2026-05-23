import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import { normalizeWriteValue, evaluateAlarm } from '../shared/domain';
import { assertSignatureReason, hashRecord, hashSignature, utcNow } from '../shared/part11';
import type { AlarmEvent, AuditEvent, AuditVerificationResult, DriverDiagnostic, DriverHealth, DriverStatus, ElectronicRecord, ElectronicSignature, RecordExport, RuntimeSession, SignRequest, StudioProject, StudioTag } from '../shared/types';
import type { Driver } from './drivers/driver';
import { createDriver } from './drivers/driverFactory';
import { hashPassword, verifyPassword } from './password';
import { RuntimeStore } from './runtimeStore';

const rolePermissions = {
  admin: ['project.edit', 'runtime.operate', 'tag.write', 'alarm.ack', 'security.manage', 'deploy.create', 'signature.execute', 'records.export'],
  engineer: ['project.edit', 'runtime.operate', 'tag.write', 'alarm.ack', 'deploy.create', 'signature.execute', 'records.export'],
  operator: ['runtime.operate', 'tag.write', 'alarm.ack', 'signature.execute'],
  viewer: []
} satisfies Record<string, import('../shared/types').Permission[]>;

export class RuntimeService {
  private drivers = new Map<string, Driver>();
  private timer?: NodeJS.Timeout;
  private status: DriverStatus = 'stopped';
  private session?: RuntimeSession;
  private alarmEvents: AlarmEvent[] = [];
  private scanCount = 0;
  private failedScans = 0;
  private retentionScanCounter = 0;

  constructor(private project: StudioProject, private readonly store: RuntimeStore) {}

  setProject(project: StudioProject): void {
    this.project = project;
  }

  currentSession(): RuntimeSession | undefined {
    return this.session;
  }

  login(username: string, password: string): RuntimeSession | undefined {
    const user = this.project.users.find((item) => item.username === username && item.enabled);
    const now = Date.now();
    if (user?.lockedUntil && user.lockedUntil > now) {
      this.audit(user.id, 'auth.login', username, 'denied', `Account locked until ${new Date(user.lockedUntil).toISOString()}.`, user.username, user.role);
      return undefined;
    }
    if (user?.passwordExpiresAt && user.passwordExpiresAt < now) {
      this.audit(user.id, 'auth.login', username, 'denied', 'Password expired.', user.username, user.role);
      return undefined;
    }
    if (!user || !verifyPassword(user.passwordHash, password)) {
      if (user) this.recordFailedLogin(user.id);
      this.audit('anonymous', 'auth.login', username, 'denied', 'Invalid username or password.');
      return undefined;
    }
    this.resetLoginFailures(user.id);
    this.session = { userId: user.id, username: user.username, role: user.role, permissions: [...rolePermissions[user.role]], loginAt: Date.now() };
    this.audit(user.id, 'auth.login', username, 'allowed', `Role ${user.role}`);
    return this.session;
  }

  logout(): void {
    if (this.session) this.audit(this.session.userId, 'auth.logout', this.session.username, 'allowed', 'User logged out.');
    this.session = undefined;
  }

  changePassword(currentPassword: string, nextPassword: string): boolean {
    if (!this.session) throw new Error('Login required.');
    const user = this.project.users.find((item) => item.id === this.session?.userId && item.enabled);
    if (!user || !verifyPassword(user.passwordHash, currentPassword)) {
      this.audit(this.session.userId, 'auth.changePassword', this.session.username, 'denied', 'Current password did not match.', this.session.username, this.session.role);
      return false;
    }
    if (nextPassword.length < 8) {
      this.audit(this.session.userId, 'auth.changePassword', this.session.username, 'denied', 'Password policy rejected the new password.', this.session.username, this.session.role);
      return false;
    }
    this.project = {
      ...this.project,
      users: this.project.users.map((item) =>
        item.id === user.id ? { ...item, passwordHash: hashPassword(nextPassword), passwordExpiresAt: Date.now() + 90 * 24 * 60 * 60 * 1000, failedLoginCount: 0, lockedUntil: undefined } : item
      )
    };
    this.audit(user.id, 'auth.changePassword', user.username, 'allowed', 'Password changed.', user.username, user.role);
    return true;
  }

  lockUser(userId: string): boolean {
    this.requireSecurityManager('auth.lockUser', userId);
    this.project = { ...this.project, users: this.project.users.map((user) => (user.id === userId ? { ...user, lockedUntil: Date.now() + 365 * 24 * 60 * 60 * 1000 } : user)) };
    this.audit(this.session!.userId, 'auth.lockUser', userId, 'allowed', 'User locked by administrator.', this.session!.username, this.session!.role);
    return true;
  }

  unlockUser(userId: string): boolean {
    this.requireSecurityManager('auth.unlockUser', userId);
    this.project = { ...this.project, users: this.project.users.map((user) => (user.id === userId ? { ...user, failedLoginCount: 0, lockedUntil: undefined } : user)) };
    this.audit(this.session!.userId, 'auth.unlockUser', userId, 'allowed', 'User unlocked by administrator.', this.session!.username, this.session!.role);
    return true;
  }

  async start(): Promise<void> {
    if (this.timer) return;
    this.drivers.clear();
    for (const connection of this.project.connections.filter((item) => item.enabled)) {
      const driver = createDriver(connection);
      try {
        await driver.connect();
        this.drivers.set(connection.id, driver);
      } catch {
        this.drivers.set(connection.id, driver);
      }
    }
    this.status = 'running';
    this.createRecord('runtime-event', 'system', 'system', 'runtime.start', undefined, 'running', 'Runtime start', '');
    this.timer = setInterval(() => void this.scan(), 750);
    await this.scan();
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    for (const driver of this.drivers.values()) await driver.disconnect();
    this.status = 'stopped';
    this.createRecord('runtime-event', 'system', 'system', 'runtime.stop', 'running', 'stopped', 'Runtime stop', '');
  }

  getStatus(): DriverStatus {
    return this.status;
  }

  diagnostics(): DriverDiagnostic[] {
    return [...this.drivers.values()].flatMap((driver) => driver.diagnostics());
  }

  health(): DriverHealth[] {
    return [...this.drivers.values()].map((driver) => driver.health());
  }

  verifyAudit(): AuditVerificationResult {
    return this.store.verifyAuditChain();
  }

  getScanSummary(): { scanCount: number; failedScans: number } {
    return { scanCount: this.scanCount, failedScans: this.failedScans };
  }

  databaseSizeBytes(): number {
    return this.store.databaseSizeBytes();
  }

  listAlarmEvents(): AlarmEvent[] {
    return this.alarmEvents.slice().sort((a, b) => b.activeAt - a.activeAt);
  }

  ackAlarm(eventId: string, signature?: SignRequest): AlarmEvent {
    const event = this.alarmEvents.find((item) => item.id === eventId);
    if (!event) throw new Error(`Unknown alarm event: ${eventId}`);
    const user = this.session;
    const ackRequired = this.project.runtimeProfiles[0]?.alarmAckRequired ?? true;
    const allowed = Boolean(user?.permissions.includes('alarm.ack'));
    if (!allowed || (ackRequired && !signature)) {
      this.audit(user?.userId ?? 'anonymous', 'alarm.ack', event.tagName, 'denied', allowed ? 'Electronic signature was not provided.' : 'Missing alarm acknowledge permission.');
      throw new Error('Alarm acknowledge denied by runtime policy.');
    }
    let signer = user;
    if (signature) signer = this.verifySignatureCredentials(signature);
    const now = Date.now();
    event.ackAt = now;
    const record = this.createRecord('alarm-ack', user!.userId, user!.username, event.tagName, event.state, 'acknowledged', signature?.reason, event.message);
    if (signature && signer) this.signRecord(record.id, signature);
    this.audit(user!.userId, 'alarm.ack', event.tagName, 'allowed', `Alarm ${event.id} acknowledged.`, user!.username, user!.role);
    this.emitTags();
    return event;
  }

  queryHistory(tagNames: string[], from: number, to: number) {
    return this.store.queryHistory(tagNames, from, to);
  }

  listAudit(): AuditEvent[] {
    return this.store.listAudit();
  }

  async writeTag(name: string, value: number | string, signature?: SignRequest): Promise<StudioTag> {
    const tag = this.project.tags.find((item) => item.name === name);
    if (!tag) throw new Error(`Unknown tag: ${name}`);
    const policy = this.project.runtimeProfiles[0]?.writePolicy;
    const user = this.session;
    const allowed = Boolean(user && user.permissions.includes('tag.write') && policy?.allowedRoles.includes(user.role));
    if (!allowed || (policy?.requireConfirmation && !signature)) {
      this.audit(user?.userId ?? 'anonymous', 'tag.write', name, 'denied', allowed ? 'Electronic signature was not provided.' : 'Missing write permission.');
      throw new Error('Write denied by runtime policy.');
    }
    let signer = user;
    if (signature) signer = this.verifySignatureCredentials(signature);
    const nextValue = normalizeWriteValue(tag.type, value, tag.min, tag.max);
    const driver = this.drivers.get(tag.connectionId);
    const result = driver ? await driver.write(tag, nextValue) : { value: nextValue, quality: 'bad' as const, timestamp: Date.now(), diagnostic: 'No active driver.', tagName: tag.name };
    const nextTag = { ...tag, value: result.value, quality: result.quality, diagnostic: result.diagnostic, updatedAt: result.timestamp };
    this.project = { ...this.project, tags: this.project.tags.map((item) => (item.id === tag.id ? nextTag : item)) };
    const record = this.createRecord('tag-write', user!.userId, user!.username, name, String(tag.value), String(nextValue), signature?.reason, `Quality=${result.quality}`);
    if (signature && signer) this.signRecord(record.id, signature);
    this.audit(user!.userId, 'tag.write', name, result.quality === 'good' ? 'allowed' : 'failed', `Value=${String(nextValue)} Quality=${result.quality}`, user!.username, user!.role);
    this.emitTags();
    return nextTag;
  }

  listRecords(): ElectronicRecord[] {
    return this.store.listElectronicRecords();
  }

  getRecord(id: string): ElectronicRecord | undefined {
    return this.store.getElectronicRecord(id);
  }

  listSignatures(): ElectronicSignature[] {
    return this.store.listSignatures();
  }

  signRecord(recordId: string, request: SignRequest): ElectronicSignature {
    assertSignatureReason(request);
    const signer = this.verifySignatureCredentials(request);
    const record = this.store.getElectronicRecord(recordId);
    if (!record) throw new Error(`Unknown electronic record: ${recordId}`);
    const unsigned = {
      id: `sig-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      recordId: record.id,
      recordHash: record.recordHash,
      signerUserId: signer.userId,
      signerUsername: signer.username,
      signerPrintedName: signer.username,
      meaning: request.meaning,
      reason: request.reason,
      signedAt: Date.now(),
      utcTimestamp: utcNow()
    };
    const signature: ElectronicSignature = { ...unsigned, signatureHash: hashSignature(unsigned) };
    this.store.addSignature(signature);
    this.audit(signer.userId, 'signature.execute', record.recordRef, 'allowed', `${request.meaning}: ${request.reason}`, signer.username, signer.role);
    return signature;
  }

  exportRecords(format: 'json' | 'csv'): RecordExport {
    const records = this.store.listElectronicRecords();
    const signatures = this.store.listSignatures();
    const audit = this.store.listAudit();
    const exportDirectory = path.join(app.getPath('userData'), 'part11-exports');
    fs.mkdirSync(exportDirectory, { recursive: true });
    const id = `export-${Date.now()}`;
    const filePath = path.join(exportDirectory, `${id}.${format}`);
    const exportedAt = Date.now();
    const exportedBy = this.session?.userId ?? 'anonymous';
    const payload = { exportedAt: new Date(exportedAt).toISOString(), exportedBy, records, signatures, audit };
    fs.writeFileSync(filePath, format === 'json' ? JSON.stringify(payload, null, 2) : toCsv(payload), 'utf8');
    const recordExport = { id, exportedAt, exportedBy, format, recordCount: records.length, filePath };
    this.store.addExport(recordExport);
    this.audit(exportedBy, 'records.export', format, 'allowed', `${records.length} records exported to ${filePath}.`, this.session?.username, this.session?.role);
    return recordExport;
  }

  private async scan(): Promise<void> {
    const scanStartedAt = Date.now();
    let scanFailed = false;
    const nextTags: StudioTag[] = [];
    for (const tag of this.project.tags) {
      const driver = this.drivers.get(tag.connectionId);
      if (!driver || !tag.readable) {
        nextTags.push({ ...tag, quality: driver ? tag.quality : 'bad', diagnostic: driver ? tag.diagnostic : 'No active driver.' });
        continue;
      }
      const result = await driver.read(tag);
      const stale = result.quality !== 'good' && isStale(tag, result.timestamp);
      const nextTag = { ...tag, value: result.value, quality: stale ? 'stale' as const : result.quality, diagnostic: stale ? `Stale tag. Last good update exceeded ${staleLimitMs(tag)} ms. ${result.diagnostic ?? ''}`.trim() : result.diagnostic, updatedAt: result.timestamp };
      if (result.quality !== 'good') scanFailed = true;
      nextTags.push(nextTag);
      if (typeof result.value === 'number' && result.quality === 'good') this.store.addHistory({ tagName: tag.name, value: result.value, sampledAt: result.timestamp });
    }
    this.project = { ...this.project, tags: nextTags };
    this.scanCount += 1;
    if (scanFailed || Date.now() - scanStartedAt > maxScanTimeoutMs(this.project.tags)) this.failedScans += 1;
    this.applyHistorianRetention();
    this.syncAlarms();
    this.emitTags();
  }

  private syncAlarms(): void {
    const now = Date.now();
    for (const alarm of this.project.alarms.filter((item) => item.enabled)) {
      const tag = this.project.tags.find((item) => item.name === alarm.tagName);
      if (!tag || typeof tag.value !== 'number') continue;
      const active = evaluateAlarm(tag.value, alarm.condition, alarm.threshold);
      const open = this.alarmEvents.find((event) => event.alarmId === alarm.id && !event.clearedAt);
      if (active && !open) {
        const event = { id: `event-${now}-${alarm.id}`, alarmId: alarm.id, tagName: alarm.tagName, severity: alarm.severity, message: alarm.message, state: 'active' as const, activeAt: now };
        this.alarmEvents.push(event);
        this.createRecord('alarm-event', 'system', 'system', alarm.tagName, undefined, alarm.message, 'Alarm active', JSON.stringify(event));
      }
      if (!active && open) {
        open.state = 'cleared';
        open.clearedAt = now;
      }
    }
  }

  private verifySignatureCredentials(request: SignRequest): RuntimeSession {
    const user = this.project.users.find((item) => item.username === request.username && item.enabled);
    if (!user || !verifyPassword(user.passwordHash, request.password)) {
      this.audit(this.session?.userId ?? 'anonymous', 'signature.execute', request.username, 'denied', 'Invalid electronic signature credentials.', this.session?.username, this.session?.role);
      throw new Error('Electronic signature credentials rejected.');
    }
    const permissions = [...rolePermissions[user.role]];
    if (!permissions.includes('signature.execute')) throw new Error('User cannot execute electronic signatures.');
    return { userId: user.id, username: user.username, role: user.role, permissions, loginAt: Date.now() };
  }

  private createRecord(
    type: ElectronicRecord['type'],
    createdBy: string,
    username: string,
    recordRef: string,
    previousValue?: string,
    newValue?: string,
    reason?: string,
    comment?: string
  ): ElectronicRecord {
    const previous = this.store.listElectronicRecords()[0]?.recordHash;
    const unsigned = {
      id: `record-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      type,
      version: 1,
      createdAt: Date.now(),
      utcTimestamp: utcNow(),
      createdBy,
      username,
      recordRef,
      previousValue,
      newValue,
      reason,
      comment,
      payload: JSON.stringify({ type, recordRef, previousValue, newValue, reason, comment }),
      previousHash: previous
    };
    const record = { ...unsigned, recordHash: hashRecord(unsigned) };
    this.store.addElectronicRecord(record);
    return record;
  }

  private audit(userId: string, action: string, target: string, result: AuditEvent['result'], details: string, username?: string, role?: AuditEvent['role']): void {
    this.store.addAudit({ id: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`, timestamp: Date.now(), userId, username, role, action, target, result, details });
  }

  private recordFailedLogin(userId: string): void {
    const now = Date.now();
    this.project = {
      ...this.project,
      users: this.project.users.map((user) => {
        if (user.id !== userId) return user;
        const failedLoginCount = (user.failedLoginCount ?? 0) + 1;
        return { ...user, failedLoginCount, lockedUntil: failedLoginCount >= 5 ? now + 15 * 60 * 1000 : user.lockedUntil };
      })
    };
  }

  private resetLoginFailures(userId: string): void {
    this.project = {
      ...this.project,
      users: this.project.users.map((user) => (user.id === userId ? { ...user, failedLoginCount: 0, lockedUntil: undefined } : user))
    };
  }

  private applyHistorianRetention(): void {
    this.retentionScanCounter += 1;
    if (this.retentionScanCounter < 20) return;
    this.retentionScanCounter = 0;
    const retention = this.project.runtimeProfiles[0]?.historianRetention;
    if (retention) this.store.applyHistoryRetention(retention);
  }

  private requireSecurityManager(action: string, target: string): void {
    if (!this.session?.permissions.includes('security.manage')) {
      this.audit(this.session?.userId ?? 'anonymous', action, target, 'denied', 'Security management permission required.', this.session?.username, this.session?.role);
      throw new Error('Security management permission required.');
    }
  }

  private emitTags(): void {
    BrowserWindow.getAllWindows().forEach((window) => {
      window.webContents.send('tags:update', this.project.tags);
      window.webContents.send('alarms:update', this.listAlarmEvents());
    });
  }
}

function toCsv(payload: { records: ElectronicRecord[]; signatures: ElectronicSignature[]; audit: AuditEvent[] }): string {
  const rows = [
    ['section', 'id', 'timestamp', 'user', 'type_or_action', 'target_or_record', 'result_or_meaning', 'reason_or_details', 'hash'],
    ...payload.records.map((record) => [
      'electronic_record',
      record.id,
      record.utcTimestamp,
      record.username,
      record.type,
      record.recordRef,
      '',
      record.reason ?? record.comment ?? '',
      record.recordHash
    ]),
    ...payload.signatures.map((signature) => [
      'electronic_signature',
      signature.id,
      signature.utcTimestamp,
      signature.signerUsername,
      signature.meaning,
      signature.recordId,
      signature.meaning,
      signature.reason,
      signature.signatureHash
    ]),
    ...payload.audit.map((event) => [
      'audit_event',
      event.id,
      event.utcTimestamp ?? new Date(event.timestamp).toISOString(),
      event.username ?? event.userId,
      event.action,
      event.target,
      event.result,
      event.details,
      event.hash ?? ''
    ])
  ];
  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
}

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

function staleLimitMs(tag: StudioTag): number {
  return Math.max(3000, tag.scanCycleMs * 3);
}

function isStale(tag: StudioTag, timestamp: number): boolean {
  return timestamp - tag.updatedAt > staleLimitMs(tag);
}

function maxScanTimeoutMs(tags: StudioTag[]): number {
  return Math.max(3000, ...tags.map((tag) => tag.scanCycleMs * 2));
}
