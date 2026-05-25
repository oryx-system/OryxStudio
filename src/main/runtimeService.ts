import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import { normalizeWriteValue, evaluateAlarm } from '../shared/domain';
import { withDirectAddressTags } from '../shared/bindingRefs';
import { assertSignatureReason, hashRecord, hashSignature, utcNow } from '../shared/part11';
import type {
  AlarmEvent,
  AuditEvent,
  AuditReview,
  AuditVerificationResult,
  BackupRestoreResult,
  DriverDiagnostic,
  DriverHealth,
  DriverStatus,
  ElectronicRecord,
  ElectronicSignature,
  PeriodicReviewReport,
  Permission,
  RecipeApplyRequest,
  RecordExport,
  RuntimeSession,
  SignRequest,
  StudioProject,
  StudioTag,
  TamperReport,
  UserAccount
} from '../shared/types';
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
  private project: StudioProject;
  private drivers = new Map<string, Driver>();
  private timer?: NodeJS.Timeout;
  private status: DriverStatus = 'stopped';
  private session?: RuntimeSession;
  private alarmEvents: AlarmEvent[] = [];
  private scanCount = 0;
  private failedScans = 0;
  private retentionScanCounter = 0;

  constructor(project: StudioProject, private readonly store: RuntimeStore) {
    this.project = this.applyPersistedUserSecurity(project);
  }

  setProject(project: StudioProject): void {
    this.project = this.applyPersistedUserSecurity(project);
  }

  currentSession(): RuntimeSession | undefined {
    return this.session;
  }

  login(username: string, password: string): RuntimeSession | undefined {
    const user = this.project.users.find((item) => item.username === username);
    if (!user || !user.enabled) {
      this.audit('anonymous', 'auth.login', username, 'denied', 'Invalid username or password.');
      return undefined;
    }
    if (!this.accountMayAuthenticate(user, 'auth.login', username)) {
      return undefined;
    }
    if (!verifyPassword(user.passwordHash, password)) {
      this.recordFailedLogin(user.id);
      this.audit('anonymous', 'auth.login', username, 'denied', 'Invalid username or password.');
      return undefined;
    }
    this.migrateLegacyPasswordHash(user.id, password);
    this.resetLoginFailures(user.id);
    const currentUser = this.project.users.find((item) => item.id === user.id) ?? user;
    this.session = { userId: currentUser.id, username: currentUser.username, role: currentUser.role, permissions: [...rolePermissions[currentUser.role]], loginAt: Date.now() };
    this.audit(currentUser.id, 'auth.login', username, 'allowed', `Role ${currentUser.role}`);
    return this.session;
  }

  logout(): void {
    if (this.session) this.audit(this.session.userId, 'auth.logout', this.session.username, 'allowed', 'User logged out.');
    this.session = undefined;
  }

  changePassword(currentPassword: string, nextPassword: string): boolean {
    if (!this.session) throw new Error('Login required.');
    const user = this.project.users.find((item) => item.id === this.session?.userId && item.enabled);
    if (user && !this.accountMayAuthenticate(user, 'auth.changePassword', user.username)) return false;
    if (!user || !verifyPassword(user.passwordHash, currentPassword)) {
      this.audit(this.session.userId, 'auth.changePassword', this.session.username, 'denied', 'Current password did not match.', this.session.username, this.session.role);
      return false;
    }
    if (nextPassword.length < 8) {
      this.audit(this.session.userId, 'auth.changePassword', this.session.username, 'denied', 'Password policy rejected the new password.', this.session.username, this.session.role);
      return false;
    }
    this.updateUserSecurity(user.id, () => ({ ...user, passwordHash: hashPassword(nextPassword), passwordExpiresAt: Date.now() + 90 * 24 * 60 * 60 * 1000, failedLoginCount: 0, lockedUntil: undefined }));
    this.audit(user.id, 'auth.changePassword', user.username, 'allowed', 'Password changed.', user.username, user.role);
    return true;
  }

  lockUser(userId: string): boolean {
    this.requireSecurityManager('auth.lockUser', userId);
    this.updateUserSecurity(userId, (user) => ({ ...user, lockedUntil: Date.now() + 365 * 24 * 60 * 60 * 1000 }));
    this.audit(this.session!.userId, 'auth.lockUser', userId, 'allowed', 'User locked by administrator.', this.session!.username, this.session!.role);
    return true;
  }

  unlockUser(userId: string): boolean {
    this.requireSecurityManager('auth.unlockUser', userId);
    this.updateUserSecurity(userId, (user) => ({ ...user, failedLoginCount: 0, lockedUntil: undefined }));
    this.audit(this.session!.userId, 'auth.unlockUser', userId, 'allowed', 'User unlocked by administrator.', this.session!.username, this.session!.role);
    return true;
  }

  async start(): Promise<void> {
    this.requirePermission('runtime.operate', 'runtime.start', 'runtime');
    if (this.timer) return;
    this.project = withDirectAddressTags(this.project);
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
    this.requirePermission('runtime.operate', 'runtime.stop', 'runtime');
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
    this.requirePermission('runtime.operate', 'audit.verify', 'audit');
    return this.store.verifyAuditChain();
  }

  verifyRecords(): AuditVerificationResult {
    this.requirePermission('runtime.operate', 'records.verify', 'electronic_records');
    const records = this.store.verifyElectronicRecordChain();
    if (!records.hashChainValid) return records;
    const signatures = this.store.verifySignatureIntegrity();
    if (!signatures.hashChainValid) return signatures;
    return {
      hashChainValid: true,
      checkedRows: records.checkedRows + signatures.checkedRows,
      generatedAt: Date.now(),
      message: `${records.message} ${signatures.message}`
    };
  }

  getScanSummary(): { scanCount: number; failedScans: number } {
    return { scanCount: this.scanCount, failedScans: this.failedScans };
  }

  databaseSizeBytes(): number {
    return this.store.databaseSizeBytes();
  }

  listTags(): StudioTag[] {
    this.requirePermission('runtime.operate', 'tags.list', 'tags');
    return this.project.tags;
  }

  listAlarmEvents(): AlarmEvent[] {
    this.requirePermission('runtime.operate', 'alarms.list', 'alarms');
    return this.alarmEventsSnapshot();
  }

  ackAlarm(eventId: string, signature?: SignRequest): AlarmEvent {
    const event = this.alarmEvents.find((item) => item.id === eventId);
    if (!event) throw new Error(`Unknown alarm event: ${eventId}`);
    const user = this.requirePermission('alarm.ack', 'alarm.ack', event.tagName);
    const ackRequired = this.project.runtimeProfiles[0]?.alarmAckRequired ?? true;
    if (ackRequired && !signature) {
      this.audit(user.userId, 'alarm.ack', event.tagName, 'denied', 'Electronic signature was not provided.', user.username, user.role);
      throw new Error('Alarm acknowledge denied by runtime policy.');
    }
    let signer = user;
    if (signature) signer = this.verifySignatureCredentials(signature);
    const now = Date.now();
    event.ackAt = now;
    const record = this.createRecord('alarm-ack', user.userId, user.username, event.tagName, event.state, 'acknowledged', signature?.reason, event.message);
    if (signature && signer) this.signRecord(record.id, signature);
    this.audit(user.userId, 'alarm.ack', event.tagName, 'allowed', `Alarm ${event.id} acknowledged.`, user.username, user.role);
    this.emitTags();
    return event;
  }

  queryHistory(tagNames: string[], from: number, to: number) {
    this.requirePermission('runtime.operate', 'history.query', 'history');
    return this.store.queryHistory(tagNames, from, to);
  }

  listAudit(): AuditEvent[] {
    this.requirePermission('runtime.operate', 'audit.list', 'audit');
    return this.store.listAudit();
  }

  async writeTag(name: string, value: number | string, signature?: SignRequest): Promise<StudioTag> {
    const tag = this.project.tags.find((item) => item.name === name);
    if (!tag) throw new Error(`Unknown tag: ${name}`);
    if (!tag.writable) {
      this.audit(this.session?.userId ?? 'anonymous', 'tag.write', name, 'denied', 'Tag is read-only.', this.session?.username, this.session?.role);
      throw new Error('Write denied because the tag is read-only.');
    }
    const policy = this.project.runtimeProfiles[0]?.writePolicy;
    const user = this.requirePermission('tag.write', 'tag.write', name);
    const allowed = Boolean(policy?.allowedRoles.includes(user.role));
    if (!allowed || (policy?.requireConfirmation && !signature)) {
      this.audit(user.userId, 'tag.write', name, 'denied', allowed ? 'Electronic signature was not provided.' : 'Role is not allowed by the runtime write policy.', user.username, user.role);
      throw new Error('Write denied by runtime policy.');
    }
    let signer = user;
    if (signature) signer = this.verifySignatureCredentials(signature);
    const nextValue = normalizeWriteValue(tag.type, value, tag.min, tag.max);
    const driver = this.drivers.get(tag.connectionId);
    const result = driver ? await driver.write(tag, nextValue) : { value: nextValue, quality: 'bad' as const, timestamp: Date.now(), diagnostic: 'No active driver.', tagName: tag.name };
    const nextTag = { ...tag, value: result.value, quality: result.quality, diagnostic: result.diagnostic, updatedAt: result.timestamp };
    this.project = { ...this.project, tags: this.project.tags.map((item) => (item.id === tag.id ? nextTag : item)) };
    const record = this.createRecord('tag-write', user.userId, user.username, name, String(tag.value), String(nextValue), signature?.reason, `Quality=${result.quality}`);
    if (signature && signer) this.signRecord(record.id, signature);
    this.audit(user.userId, 'tag.write', name, result.quality === 'good' ? 'allowed' : 'failed', `Value=${String(nextValue)} Quality=${result.quality}`, user.username, user.role);
    this.emitTags();
    return nextTag;
  }

  listRecords(): ElectronicRecord[] {
    this.requirePermission('runtime.operate', 'records.list', 'electronic_records');
    return this.store.listElectronicRecords();
  }

  getRecord(id: string): ElectronicRecord | undefined {
    this.requirePermission('runtime.operate', 'records.get', id);
    return this.store.getElectronicRecord(id);
  }

  listSignatures(): ElectronicSignature[] {
    this.requirePermission('runtime.operate', 'signatures.list', 'electronic_signatures');
    return this.store.listSignatures();
  }

  signRecord(recordId: string, request: SignRequest): ElectronicSignature {
    this.requirePermission('signature.execute', 'signature.execute', recordId);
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
    const session = this.requirePermission('records.export', 'records.export', format);
    const exportDirectory = path.join(app.getPath('userData'), 'part11-exports');
    fs.mkdirSync(exportDirectory, { recursive: true });
    const id = `export-${Date.now()}`;
    const filePath = path.join(exportDirectory, `${id}.${format}`);
    const exportedAt = Date.now();
    const exportedBy = session.userId;
    this.createRecord('records-export', session.userId, session.username, filePath, undefined, format, 'Electronic records export', 'Human-readable electronic records export generated.');
    const records = this.store.listElectronicRecords();
    const signatures = this.store.listSignatures();
    const audit = this.store.listAudit();
    const payload = {
      exportedAt: new Date(exportedAt).toISOString(),
      exportedBy,
      records,
      signatures,
      audit,
      alcoaPlus: alcoaPlusEvidence(),
      annex11: annex11Evidence()
    };
    fs.writeFileSync(filePath, format === 'json' ? JSON.stringify(payload, null, 2) : toCsv(payload), 'utf8');
    const recordExport = { id, exportedAt, exportedBy, format, recordCount: records.length, filePath };
    this.store.addExport(recordExport);
    this.audit(exportedBy, 'records.export', format, 'allowed', `${records.length} records exported to ${filePath}.`, session.username, session.role);
    return recordExport;
  }

  createBackup(): BackupRestoreResult {
    const session = this.requirePermission('records.export', 'runtime.backup.create', 'runtime-db');
    const backupDirectory = path.join(app.getPath('userData'), 'runtime-backups');
    fs.mkdirSync(backupDirectory, { recursive: true });
    const generatedAt = Date.now();
    const filePath = path.join(backupDirectory, `oryx-runtime-${generatedAt}.sqlite`);
    fs.copyFileSync(this.store.databasePath(), filePath);
    const sizeBytes = fs.statSync(filePath).size;
    this.createRecord('runtime-backup', session.userId, session.username, filePath, undefined, String(sizeBytes), 'Runtime backup created', 'Annex 11 backup evidence generated.');
    this.audit(session.userId, 'runtime.backup.create', filePath, 'allowed', `Runtime database backup created. Size=${sizeBytes}`, session.username, session.role);
    return { status: sizeBytes > 0 ? 'passed' : 'failed', filePath, generatedAt, message: sizeBytes > 0 ? 'Runtime database backup created.' : 'Runtime database backup file is empty.', sizeBytes };
  }

  verifyLatestBackup(): BackupRestoreResult {
    const session = this.requirePermission('records.export', 'runtime.backup.verify', 'runtime-db');
    const backupDirectory = path.join(app.getPath('userData'), 'runtime-backups');
    const generatedAt = Date.now();
    const latest = fs.existsSync(backupDirectory)
      ? fs.readdirSync(backupDirectory)
          .filter((name) => name.endsWith('.sqlite'))
          .map((name) => path.join(backupDirectory, name))
          .sort()
          .at(-1)
      : undefined;
    if (!latest) {
      this.audit(session.userId, 'runtime.backup.verify', backupDirectory, 'failed', 'No runtime backup file was found.', session.username, session.role);
      return { status: 'failed', generatedAt, message: 'No runtime backup file was found.' };
    }
    const sizeBytes = fs.statSync(latest).size;
    const status = sizeBytes > 0 ? 'passed' : 'failed';
    this.createRecord('runtime-backup', session.userId, session.username, latest, undefined, status, 'Runtime backup verified', `Size=${sizeBytes}`);
    this.audit(session.userId, 'runtime.backup.verify', latest, status === 'passed' ? 'allowed' : 'failed', `Runtime backup verification size=${sizeBytes}`, session.username, session.role);
    return { status, filePath: latest, generatedAt, message: status === 'passed' ? 'Latest runtime backup is readable.' : 'Latest runtime backup is empty.', sizeBytes };
  }

  applyRecipe(request: RecipeApplyRequest): ElectronicRecord {
    const user = this.requirePermission('tag.write', 'runtime.recipe.apply', request.recipeId);
    assertSignatureReason(request.signature);
    const signer = this.verifySignatureCredentials(request.signature);
    const recipe = this.project.recipes.find((item) => item.id === request.recipeId);
    if (!recipe) throw new Error(`Unknown recipe: ${request.recipeId}`);
    const record = this.createRecord('recipe-apply', user.userId, user.username, recipe.name, '', JSON.stringify(recipe.tagNames), request.reason || request.signature.reason, 'Recipe apply requires validated field procedure for final PLC writes.');
    if (signer) this.signRecord(record.id, request.signature);
    this.audit(user.userId, 'runtime.recipe.apply', recipe.name, 'allowed', `Recipe ${recipe.name} approved for ${recipe.tagNames.length} tags.`, user.username, user.role);
    return record;
  }

  exportTamperReport(): TamperReport {
    const session = this.requirePermission('records.export', 'records.tamperReport', 'part11');
    const audit = this.verifyAudit();
    const records = this.verifyRecords();
    const status = audit.hashChainValid && records.hashChainValid ? 'passed' : 'failed';
    const exportDirectory = path.join(app.getPath('userData'), 'part11-exports');
    fs.mkdirSync(exportDirectory, { recursive: true });
    const generatedAt = Date.now();
    const filePath = path.join(exportDirectory, `tamper-report-${generatedAt}.json`);
    const report: TamperReport = { generatedAt, audit, records, status, filePath };
    fs.writeFileSync(filePath, JSON.stringify(report, null, 2), 'utf8');
    this.createRecord('tamper-report', session.userId, session.username, filePath, undefined, status, 'Tamper report export', `Audit=${audit.hashChainValid} Records=${records.hashChainValid}`);
    this.audit(session.userId, 'records.tamperReport', filePath, status === 'passed' ? 'allowed' : 'failed', `Audit=${audit.hashChainValid} Records=${records.hashChainValid}`, session.username, session.role);
    return report;
  }

  listAuditReviews(): AuditReview[] {
    this.requirePermission('records.export', 'audit.review.list', 'audit');
    return this.readAuditReviews();
  }

  reviewAudit(scope: AuditReview['scope'], comment: string, result: AuditReview['result']): AuditReview {
    const session = this.requirePermission('records.export', 'audit.review', scope);
    const verification = scope === 'audit' ? this.verifyAudit() : this.verifyRecords();
    const review: AuditReview = {
      id: `audit-review-${Date.now()}`,
      reviewedAt: Date.now(),
      reviewerUserId: session.userId,
      reviewerUsername: session.username,
      scope,
      result,
      comment,
      verification
    };
    const reviews = [review, ...this.readAuditReviews()].slice(0, 500);
    this.writeAuditReviews(reviews);
    this.createRecord('audit-review', session.userId, session.username, scope, undefined, result, 'Audit trail review completed', comment);
    this.audit(session.userId, 'audit.review', scope, 'allowed', `${result}: ${comment}`, session.username, session.role);
    return review;
  }

  exportPeriodicReviewReport(): PeriodicReviewReport {
    const session = this.requirePermission('records.export', 'audit.periodicReview.export', 'audit');
    const exportDirectory = path.join(app.getPath('userData'), 'part11-exports');
    fs.mkdirSync(exportDirectory, { recursive: true });
    const generatedAt = Date.now();
    const auditVerification = this.verifyAudit();
    const recordVerification = this.verifyRecords();
    const report: PeriodicReviewReport = {
      id: `periodic-review-${generatedAt}`,
      generatedAt,
      generatedBy: session.userId,
      periodStart: generatedAt - 30 * 24 * 60 * 60 * 1000,
      periodEnd: generatedAt,
      auditVerification,
      recordVerification,
      openIssues: Number(!auditVerification.hashChainValid) + Number(!recordVerification.hashChainValid),
      filePath: path.join(exportDirectory, `periodic-review-${generatedAt}.json`)
    };
    fs.writeFileSync(report.filePath!, JSON.stringify(report, null, 2), 'utf8');
    this.createRecord('periodic-review', session.userId, session.username, report.filePath!, undefined, String(report.openIssues), 'Periodic review report exported', 'Annex 11 periodic review evidence generated.');
    this.audit(session.userId, 'audit.periodicReview.export', report.filePath!, 'allowed', `Open issues=${report.openIssues}`, session.username, session.role);
    return report;
  }

  private auditReviewPath(): string {
    const directory = path.join(app.getPath('userData'), 'part11-exports');
    fs.mkdirSync(directory, { recursive: true });
    return path.join(directory, 'audit-reviews.json');
  }

  private readAuditReviews(): AuditReview[] {
    const filePath = this.auditReviewPath();
    if (!fs.existsSync(filePath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeAuditReviews(reviews: AuditReview[]): void {
    fs.writeFileSync(this.auditReviewPath(), JSON.stringify(reviews, null, 2), 'utf8');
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
    const session = this.requirePermission('signature.execute', 'signature.execute', request.username);
    if (request.username !== session.username) {
      this.audit(session.userId, 'signature.execute', request.username, 'denied', 'Signature username must match the active Runtime session.', session.username, session.role);
      throw new Error('Electronic signature must be executed by the logged-in user.');
    }
    const user = this.project.users.find((item) => item.username === request.username);
    if (!user || !user.enabled) {
      this.audit(session.userId, 'signature.execute', request.username, 'denied', 'Invalid electronic signature credentials.', session.username, session.role);
      throw new Error('Electronic signature credentials rejected.');
    }
    if (!this.accountMayAuthenticate(user, 'signature.execute', request.username)) {
      throw new Error('Electronic signature credentials rejected.');
    }
    if (!user || !verifyPassword(user.passwordHash, request.password)) {
      this.recordFailedLogin(user.id);
      this.audit(session.userId, 'signature.execute', request.username, 'denied', 'Invalid electronic signature credentials.', session.username, session.role);
      throw new Error('Electronic signature credentials rejected.');
    }
    this.migrateLegacyPasswordHash(user.id, request.password);
    this.resetLoginFailures(user.id);
    const currentUser = this.project.users.find((item) => item.id === user.id) ?? user;
    const permissions = [...rolePermissions[currentUser.role]];
    if (!permissions.includes('signature.execute')) throw new Error('User cannot execute electronic signatures.');
    return { userId: currentUser.id, username: currentUser.username, role: currentUser.role, permissions, loginAt: Date.now() };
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
    const previous = this.store.latestElectronicRecordHash();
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

  private requirePermission(permission: Permission, action: string, target: string): RuntimeSession {
    const session = this.session;
    if (!session) {
      this.audit('anonymous', action, target, 'denied', `${permission} permission requires an active Runtime session.`);
      throw new Error('Login required.');
    }
    const user = this.project.users.find((item) => item.id === session.userId);
    if (!user || !user.enabled) {
      this.audit(session.userId, action, target, 'denied', 'Active account is disabled or missing.', session.username, session.role);
      this.session = undefined;
      throw new Error('Active account is disabled or missing.');
    }
    if (!this.accountMayAuthenticate(user, action, target)) {
      throw new Error('Active account is not allowed to perform this action.');
    }
    const permissions = [...rolePermissions[user.role]];
    if (!permissions.includes(permission)) {
      this.audit(session.userId, action, target, 'denied', `Missing permission: ${permission}.`, session.username, session.role);
      throw new Error(`Permission required: ${permission}`);
    }
    const refreshed = { ...session, role: user.role, permissions };
    this.session = refreshed;
    return refreshed;
  }

  private accountMayAuthenticate(user: UserAccount, action: string, target: string): boolean {
    const now = Date.now();
    if (user.lockedUntil && user.lockedUntil > now) {
      this.audit(user.id, action, target, 'denied', `Account locked until ${new Date(user.lockedUntil).toISOString()}.`, user.username, user.role);
      return false;
    }
    if (user.passwordExpiresAt && user.passwordExpiresAt < now) {
      this.audit(user.id, action, target, 'denied', 'Password expired.', user.username, user.role);
      return false;
    }
    return true;
  }

  private updateUserSecurity(userId: string, update: (user: UserAccount) => UserAccount): UserAccount | undefined {
    const current = this.project.users.find((user) => user.id === userId);
    if (!current) return undefined;
    const next = update(current);
    this.project = { ...this.project, users: this.project.users.map((user) => (user.id === userId ? next : user)) };
    this.store.upsertUserSecurityState(next);
    if (this.session?.userId === userId) {
      this.session = { ...this.session, role: next.role, permissions: [...rolePermissions[next.role]] };
    }
    return next;
  }

  private migrateLegacyPasswordHash(userId: string, password: string): void {
    const user = this.project.users.find((item) => item.id === userId);
    if (!user?.passwordHash.startsWith('sha256:')) return;
    this.updateUserSecurity(userId, (current) => ({ ...current, passwordHash: hashPassword(password) }));
    this.audit(user.id, 'auth.passwordHashMigration', user.username, 'allowed', 'Legacy SHA-256 password hash migrated to PBKDF2.', user.username, user.role);
  }

  private applyPersistedUserSecurity(project: StudioProject): StudioProject {
    const persisted = this.store.loadUserSecurityStates();
    return {
      ...project,
      users: project.users.map((user) => ({ ...user, ...(persisted[user.id] ?? {}) }))
    };
  }

  private recordFailedLogin(userId: string): void {
    const now = Date.now();
    this.updateUserSecurity(userId, (user) => {
      const failedLoginCount = (user.failedLoginCount ?? 0) + 1;
      return { ...user, failedLoginCount, lockedUntil: failedLoginCount >= 5 ? now + 15 * 60 * 1000 : user.lockedUntil };
    });
  }

  private resetLoginFailures(userId: string): void {
    this.updateUserSecurity(userId, (user) => ({ ...user, failedLoginCount: 0, lockedUntil: undefined }));
  }

  private applyHistorianRetention(): void {
    this.retentionScanCounter += 1;
    if (this.retentionScanCounter < 20) return;
    this.retentionScanCounter = 0;
    const retention = this.project.runtimeProfiles[0]?.historianRetention;
    if (retention) this.store.applyHistoryRetention(retention);
  }

  private requireSecurityManager(action: string, target: string): void {
    this.requirePermission('security.manage', action, target);
  }

  private emitTags(): void {
    BrowserWindow.getAllWindows().forEach((window) => {
      window.webContents.send('tags:update', this.project.tags);
      window.webContents.send('alarms:update', this.alarmEventsSnapshot());
    });
  }

  private alarmEventsSnapshot(): AlarmEvent[] {
    return this.alarmEvents.slice().sort((a, b) => b.activeAt - a.activeAt);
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

function alcoaPlusEvidence(): Record<string, string> {
  return {
    attributable: 'Every record links to createdBy, username, role-aware audit events, workstation metadata in audit storage, and optional electronic signature.',
    legible: 'Exports include JSON/CSV human-readable copies with record, signature, and audit details.',
    contemporaneous: 'Runtime events are written at action time with local timestamp and UTC timestamp.',
    originalTrueCopy: 'SQLite append-only records remain source records; exports are controlled true-copy evidence.',
    accurate: 'Record and signature hashes are calculated from canonical payloads and verified by hash-chain checks.',
    complete: 'Tag writes, alarm ack, recipe apply, exports, backups, reviews, and tamper reports are represented in audit/e-records.',
    consistent: 'Sequence/hash chain verification detects missing or altered audit and electronic record rows.',
    enduring: 'Runtime database, backups, and exported evidence are written to durable app data paths.',
    available: 'Runtime API exposes list/export/verify functions for records, signatures, audit, backup, and review evidence.'
  };
}

function annex11Evidence(): Record<string, string> {
  return {
    validatedUse: 'Oryx supports validated use; site SOPs, training, predicate-rule assessment, and executed qualification remain customer responsibilities.',
    backupRestore: 'Runtime backup create and verify operations create audit and electronic record evidence.',
    accessControl: 'Runtime login, role permissions, lockout, password policy, and signature re-authentication guard controlled actions.',
    auditTrailReview: 'Audit review and periodic review exports create review evidence and verification summaries.',
    changeControl: 'Recipe apply and critical runtime actions require reason/comment and signature where configured.',
    dataIntegrity: 'Audit and electronic record hash-chain verification plus tamper report export are available.'
  };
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
