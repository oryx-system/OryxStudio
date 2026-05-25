import path from 'node:path';
import fs from 'node:fs';
import { app } from 'electron';
import Database from 'better-sqlite3';
import { hashAuditEvent, hashRecord, hashSignature } from '../shared/part11';
import type { AuditEvent, AuditVerificationResult, ElectronicRecord, ElectronicSignature, HistorianRetention, HistoryPoint, RecordExport, UserAccount } from '../shared/types';

export class RuntimeStore {
  private db: Database.Database;
  private readonly dbPath: string;

  constructor() {
    this.dbPath = path.join(app.getPath('userData'), 'oryx-runtime.sqlite');
    this.db = new Database(this.dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.exec(`
      create table if not exists history (
        id integer primary key,
        tagName text not null,
        value real not null,
        sampledAt integer not null
      );
      create table if not exists audit (
        id text primary key,
        sequence integer,
        timestamp integer not null,
        utcTimestamp text,
        timezone text,
        workstation text,
        userId text not null,
        username text,
        role text,
        action text not null,
        target text not null,
        result text not null,
        details text not null,
        previousHash text,
        hash text
      );
      create table if not exists electronic_records (
        id text primary key,
        type text not null,
        version integer not null,
        createdAt integer not null,
        utcTimestamp text not null,
        createdBy text not null,
        username text not null,
        recordRef text not null,
        previousValue text,
        newValue text,
        reason text,
        comment text,
        payload text not null,
        previousHash text,
        recordHash text not null
      );
      create table if not exists electronic_signatures (
        id text primary key,
        recordId text not null,
        recordHash text not null,
        signerUserId text not null,
        signerUsername text not null,
        signerPrintedName text not null,
        meaning text not null,
        reason text not null,
        signedAt integer not null,
        utcTimestamp text not null,
        signatureHash text not null
      );
      create table if not exists record_exports (
        id text primary key,
        exportedAt integer not null,
        exportedBy text not null,
        format text not null,
        recordCount integer not null,
        filePath text
      );
      create table if not exists runtime_user_security (
        userId text primary key,
        passwordHash text not null,
        enabled integer not null,
        failedLoginCount integer,
        lockedUntil integer,
        passwordExpiresAt integer,
        updatedAt integer not null
      );
    `);
  }

  addHistory(point: HistoryPoint): void {
    this.db.prepare('insert into history (tagName, value, sampledAt) values (?, ?, ?)').run(point.tagName, point.value, point.sampledAt);
  }

  queryHistory(tagNames: string[], from: number, to: number): HistoryPoint[] {
    if (tagNames.length === 0) return [];
    const placeholders = tagNames.map(() => '?').join(',');
    return this.db.prepare(`select tagName, value, sampledAt from history where tagName in (${placeholders}) and sampledAt between ? and ? order by sampledAt`).all(...tagNames, from, to) as HistoryPoint[];
  }

  applyHistoryRetention(retention: HistorianRetention): void {
    if (retention.maxDays > 0) {
      const cutoff = Date.now() - retention.maxDays * 24 * 60 * 60 * 1000;
      this.db.prepare('delete from history where sampledAt < ?').run(cutoff);
    }
    if (retention.maxRows > 0) {
      this.db.prepare(`
        delete from history
        where id in (
          select id from history
          order by sampledAt desc
          limit -1 offset ?
        )
      `).run(retention.maxRows);
    }
  }

  addAudit(event: AuditEvent): void {
    const last = this.db.prepare('select sequence, hash from audit order by sequence desc limit 1').get() as { sequence?: number; hash?: string } | undefined;
    const complete: AuditEvent = {
      ...event,
      sequence: (last?.sequence ?? 0) + 1,
      utcTimestamp: event.utcTimestamp ?? new Date(event.timestamp).toISOString(),
      timezone: event.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
      workstation: event.workstation ?? process.env.COMPUTERNAME ?? process.env.HOSTNAME ?? 'unknown',
      previousHash: last?.hash
    };
    const hash = hashAuditEvent(complete);
    this.db.prepare(`insert into audit
      (id, sequence, timestamp, utcTimestamp, timezone, workstation, userId, username, role, action, target, result, details, previousHash, hash)
      values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        complete.id,
        complete.sequence,
        complete.timestamp,
        complete.utcTimestamp,
        complete.timezone,
        complete.workstation,
        complete.userId,
        complete.username,
        complete.role,
        complete.action,
        complete.target,
        complete.result,
        complete.details,
        complete.previousHash,
        hash
      );
  }

  listAudit(): AuditEvent[] {
    return this.db.prepare('select * from audit order by sequence desc limit 500').all() as AuditEvent[];
  }

  verifyAuditChain(): AuditVerificationResult {
    const rows = this.db.prepare('select * from audit order by sequence asc').all() as AuditEvent[];
    let previousHash: string | undefined;
    for (const row of rows) {
      const normalized = normalizeAuditEvent(row);
      if (normalized.previousHash !== previousHash) {
        return {
          hashChainValid: false,
          firstInvalidSequence: normalized.sequence,
          checkedRows: rows.length,
          generatedAt: Date.now(),
          message: `Audit chain previous hash mismatch at sequence ${normalized.sequence ?? 'unknown'}.`
        };
      }
      const { hash, ...unsigned } = normalized;
      const expected = hashAuditEvent(unsigned);
      if (hash !== expected) {
        return {
          hashChainValid: false,
          firstInvalidSequence: normalized.sequence,
          checkedRows: rows.length,
          generatedAt: Date.now(),
          message: `Audit hash mismatch at sequence ${normalized.sequence ?? 'unknown'}.`
        };
      }
      previousHash = hash;
    }
    return {
      hashChainValid: true,
      checkedRows: rows.length,
      generatedAt: Date.now(),
      message: rows.length === 0 ? 'No audit rows have been recorded yet.' : `Audit hash chain verified for ${rows.length} rows.`
    };
  }

  verifyElectronicRecordChain(): AuditVerificationResult {
    const rows = this.db.prepare('select * from electronic_records order by rowid asc').all() as ElectronicRecord[];
    let previousHash: string | undefined;
    for (let index = 0; index < rows.length; index += 1) {
      const normalized = normalizeElectronicRecord(rows[index]);
      if (normalized.previousHash !== previousHash) {
        return {
          hashChainValid: false,
          firstInvalidSequence: index + 1,
          checkedRows: rows.length,
          generatedAt: Date.now(),
          message: `Electronic record chain previous hash mismatch at row ${index + 1}.`
        };
      }
      const { recordHash, ...unsigned } = normalized;
      const expected = hashRecord(unsigned);
      if (recordHash !== expected) {
        return {
          hashChainValid: false,
          firstInvalidSequence: index + 1,
          checkedRows: rows.length,
          generatedAt: Date.now(),
          message: `Electronic record hash mismatch at row ${index + 1}.`
        };
      }
      previousHash = recordHash;
    }
    return {
      hashChainValid: true,
      checkedRows: rows.length,
      generatedAt: Date.now(),
      message: rows.length === 0 ? 'No electronic records have been recorded yet.' : `Electronic record hash chain verified for ${rows.length} rows.`
    };
  }

  verifySignatureIntegrity(): AuditVerificationResult {
    const signatures = this.db.prepare('select * from electronic_signatures order by signedAt asc').all() as ElectronicSignature[];
    const records = this.db.prepare('select * from electronic_records').all() as ElectronicRecord[];
    const recordById = new Map(records.map((record) => [record.id, normalizeElectronicRecord(record)]));
    for (let index = 0; index < signatures.length; index += 1) {
      const signature = normalizeSignature(signatures[index]);
      const record = recordById.get(signature.recordId);
      if (!record) {
        return {
          hashChainValid: false,
          firstInvalidSequence: index + 1,
          checkedRows: signatures.length,
          generatedAt: Date.now(),
          message: `Electronic signature references missing record ${signature.recordId}.`
        };
      }
      if (record.recordHash !== signature.recordHash) {
        return {
          hashChainValid: false,
          firstInvalidSequence: index + 1,
          checkedRows: signatures.length,
          generatedAt: Date.now(),
          message: `Electronic signature record hash mismatch for ${signature.id}.`
        };
      }
      const { signatureHash, ...unsigned } = signature;
      const expected = hashSignature(unsigned);
      if (signatureHash !== expected) {
        return {
          hashChainValid: false,
          firstInvalidSequence: index + 1,
          checkedRows: signatures.length,
          generatedAt: Date.now(),
          message: `Electronic signature hash mismatch for ${signature.id}.`
        };
      }
    }
    return {
      hashChainValid: true,
      checkedRows: signatures.length,
      generatedAt: Date.now(),
      message: signatures.length === 0 ? 'No electronic signatures have been recorded yet.' : `Electronic signatures verified for ${signatures.length} rows.`
    };
  }

  addElectronicRecord(record: ElectronicRecord): void {
    this.db.prepare(`insert into electronic_records
      (id, type, version, createdAt, utcTimestamp, createdBy, username, recordRef, previousValue, newValue, reason, comment, payload, previousHash, recordHash)
      values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        record.id,
        record.type,
        record.version,
        record.createdAt,
        record.utcTimestamp,
        record.createdBy,
        record.username,
        record.recordRef,
        record.previousValue,
        record.newValue,
        record.reason,
        record.comment,
        record.payload,
        record.previousHash,
        record.recordHash
      );
  }

  listElectronicRecords(): ElectronicRecord[] {
    return this.db.prepare('select * from electronic_records order by createdAt desc limit 1000').all() as ElectronicRecord[];
  }

  getElectronicRecord(id: string): ElectronicRecord | undefined {
    return this.db.prepare('select * from electronic_records where id = ?').get(id) as ElectronicRecord | undefined;
  }

  latestElectronicRecordHash(): string | undefined {
    const row = this.db.prepare('select recordHash from electronic_records order by rowid desc limit 1').get() as { recordHash?: string } | undefined;
    return row?.recordHash;
  }

  addSignature(signature: ElectronicSignature): void {
    this.db.prepare(`insert into electronic_signatures
      (id, recordId, recordHash, signerUserId, signerUsername, signerPrintedName, meaning, reason, signedAt, utcTimestamp, signatureHash)
      values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        signature.id,
        signature.recordId,
        signature.recordHash,
        signature.signerUserId,
        signature.signerUsername,
        signature.signerPrintedName,
        signature.meaning,
        signature.reason,
        signature.signedAt,
        signature.utcTimestamp,
        signature.signatureHash
      );
  }

  listSignatures(): ElectronicSignature[] {
    return this.db.prepare('select * from electronic_signatures order by signedAt desc limit 1000').all() as ElectronicSignature[];
  }

  addExport(recordExport: RecordExport): void {
    this.db.prepare('insert into record_exports (id, exportedAt, exportedBy, format, recordCount, filePath) values (?, ?, ?, ?, ?, ?)').run(
      recordExport.id,
      recordExport.exportedAt,
      recordExport.exportedBy,
      recordExport.format,
      recordExport.recordCount,
      recordExport.filePath
    );
  }

  loadUserSecurityStates(): Record<string, Partial<Pick<UserAccount, 'passwordHash' | 'enabled' | 'failedLoginCount' | 'lockedUntil' | 'passwordExpiresAt'>>> {
    const rows = this.db.prepare('select * from runtime_user_security').all() as RuntimeUserSecurityRow[];
    return Object.fromEntries(rows.map((row) => [
      row.userId,
      {
        passwordHash: row.passwordHash,
        enabled: Boolean(row.enabled),
        failedLoginCount: row.failedLoginCount ?? undefined,
        lockedUntil: row.lockedUntil ?? undefined,
        passwordExpiresAt: row.passwordExpiresAt ?? undefined
      }
    ]));
  }

  upsertUserSecurityState(user: UserAccount): void {
    this.db.prepare(`
      insert into runtime_user_security (userId, passwordHash, enabled, failedLoginCount, lockedUntil, passwordExpiresAt, updatedAt)
      values (?, ?, ?, ?, ?, ?, ?)
      on conflict(userId) do update set
        passwordHash = excluded.passwordHash,
        enabled = excluded.enabled,
        failedLoginCount = excluded.failedLoginCount,
        lockedUntil = excluded.lockedUntil,
        passwordExpiresAt = excluded.passwordExpiresAt,
        updatedAt = excluded.updatedAt
    `).run(
      user.id,
      user.passwordHash,
      user.enabled ? 1 : 0,
      user.failedLoginCount ?? null,
      user.lockedUntil ?? null,
      user.passwordExpiresAt ?? null,
      Date.now()
    );
  }

  databaseSizeBytes(): number {
    try {
      return fs.statSync(this.dbPath).size;
    } catch {
      return 0;
    }
  }

  databasePath(): string {
    return this.dbPath;
  }
}

interface RuntimeUserSecurityRow {
  userId: string;
  passwordHash: string;
  enabled: number;
  failedLoginCount?: number | null;
  lockedUntil?: number | null;
  passwordExpiresAt?: number | null;
}

function normalizeAuditEvent(row: AuditEvent): AuditEvent {
  return {
    ...row,
    username: row.username ?? undefined,
    role: row.role ?? undefined,
    utcTimestamp: row.utcTimestamp ?? undefined,
    timezone: row.timezone ?? undefined,
    workstation: row.workstation ?? undefined,
    previousHash: row.previousHash ?? undefined,
    hash: row.hash ?? undefined
  };
}

function normalizeElectronicRecord(row: ElectronicRecord): ElectronicRecord {
  return {
    ...row,
    previousValue: row.previousValue ?? undefined,
    newValue: row.newValue ?? undefined,
    reason: row.reason ?? undefined,
    comment: row.comment ?? undefined,
    previousHash: row.previousHash ?? undefined
  };
}

function normalizeSignature(row: ElectronicSignature): ElectronicSignature {
  return { ...row };
}
