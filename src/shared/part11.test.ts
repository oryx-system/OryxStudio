import { describe, expect, it } from 'vitest';
import { canonicalize, hashRecord, hashSignature } from './part11';

describe('Part 11 record integrity helpers', () => {
  it('canonicalizes object keys deterministically', () => {
    expect(canonicalize({ b: 2, a: 1 })).toBe(canonicalize({ a: 1, b: 2 }));
  });

  it('changes record hash when content changes', () => {
    const base = {
      id: 'r1',
      type: 'tag-write' as const,
      version: 1,
      createdAt: 1,
      utcTimestamp: '2026-01-01T00:00:00.000Z',
      createdBy: 'u1',
      username: 'operator',
      recordRef: 'TAG_A',
      previousValue: '0',
      newValue: '1',
      reason: 'test',
      comment: '',
      payload: '{}'
    };
    expect(hashRecord(base)).not.toBe(hashRecord({ ...base, newValue: '2' }));
  });

  it('links signature hash to the record hash', () => {
    const signature = {
      id: 's1',
      recordId: 'r1',
      recordHash: 'abc',
      signerUserId: 'u1',
      signerUsername: 'operator',
      signerPrintedName: 'Operator',
      meaning: 'responsibility' as const,
      reason: 'PLC write',
      signedAt: 1,
      utcTimestamp: '2026-01-01T00:00:00.000Z'
    };
    expect(hashSignature(signature)).not.toBe(hashSignature({ ...signature, recordHash: 'def' }));
  });
});
