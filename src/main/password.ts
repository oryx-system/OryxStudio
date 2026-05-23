import crypto from 'node:crypto';

const PBKDF2_PREFIX = 'pbkdf2-sha256';
const ITERATIONS = 210_000;
const KEY_LENGTH = 32;

export function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')): string {
  const digest = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, 'sha256').toString('hex');
  return `${PBKDF2_PREFIX}:${ITERATIONS}:${salt}:${digest}`;
}

export function verifyPassword(storedHash: string, password: string): boolean {
  if (storedHash.startsWith(`${PBKDF2_PREFIX}:`)) {
    const [, iterationsText, salt, digest] = storedHash.split(':');
    const iterations = Number(iterationsText);
    if (!iterations || !salt || !digest) return false;
    const next = crypto.pbkdf2Sync(password, salt, iterations, Buffer.from(digest, 'hex').length, 'sha256');
    return safeEqual(Buffer.from(digest, 'hex'), next);
  }
  if (storedHash.startsWith('sha256:')) {
    const legacyDigest = storedHash.slice('sha256:'.length);
    const next = crypto.createHash('sha256').update(password).digest();
    return safeEqual(Buffer.from(legacyDigest, 'hex'), next);
  }
  return false;
}

function safeEqual(left: Buffer, right: Buffer): boolean {
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
