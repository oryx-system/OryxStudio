import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';

describe('runtime password hashing', () => {
  it('stores new passwords with salted PBKDF2 hashes', () => {
    const hash = hashPassword('operator');
    expect(hash.startsWith('pbkdf2-sha256:')).toBe(true);
    expect(verifyPassword(hash, 'operator')).toBe(true);
    expect(verifyPassword(hash, 'wrong')).toBe(false);
  });

  it('keeps legacy sha256 accounts readable for migration compatibility', () => {
    expect(verifyPassword('sha256:06e55b633481f7bb072957eabcf110c972e86691c3cfedabe088024bffe42f23', 'operator')).toBe(true);
  });
});
