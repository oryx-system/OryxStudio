import path from 'node:path';
import fs from 'node:fs';
import { app } from 'electron';
import Database from 'better-sqlite3';
import { hashAuditEvent } from '../shared/part11';
import type { AuditEvent, AuditVerificationResult, ElectronicRecord, ElectronicSignature, HistorianRetention, HistoryPoint, RecordExport } from '../shared/types';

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

  databaseSizeBytes(): number {
    try {
      return fs.statSync(this.dbPath).size;
    } catch {
      return 0;
    }
  }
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
