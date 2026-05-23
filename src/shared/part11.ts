import crypto from 'node:crypto';
import type { AuditEvent, ElectronicRecord, ElectronicSignature, SignRequest } from './types';

export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalize(item)).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entryValue]) => entryValue !== undefined)
    .sort(([left], [right]) => left.localeCompare(right));
  return `{${entries.map(([key, entryValue]) => `${JSON.stringify(key)}:${canonicalize(entryValue)}`).join(',')}}`;
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function hashRecord(record: Omit<ElectronicRecord, 'recordHash'>): string {
  return sha256(canonicalize(record));
}

export function hashAuditEvent(event: Omit<AuditEvent, 'hash'>): string {
  return sha256(canonicalize(event));
}

export function hashSignature(input: Omit<ElectronicSignature, 'signatureHash'>): string {
  return sha256(canonicalize(input));
}

export function utcNow(timestamp = Date.now()): string {
  return new Date(timestamp).toISOString();
}

export function assertSignatureReason(request: SignRequest): void {
  if (!request.reason.trim()) throw new Error('Electronic signature reason is required.');
}
