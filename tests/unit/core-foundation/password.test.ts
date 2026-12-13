import { describe, expect, it } from 'vitest';
import {
  generateRandomPassword,
  hashPassword,
  PasswordSchema,
  verifyPassword,
} from '@/features/core-foundation/auth/password';
import { generateOpaqueToken, hashToken } from '@/features/core-foundation/auth/crypto-tokens';

describe('password hashing & policy', () => {
  it('hashes and verifies matching passwords with unique per-call salts', () => {
    const hashA = hashPassword('RegistryPass123');
    const hashB = hashPassword('RegistryPass123');

    expect(hashA).not.toBe(hashB);
    expect(verifyPassword('RegistryPass123', hashA)).toBe(true);
    expect(verifyPassword('RegistryPass123', hashB)).toBe(true);
    expect(verifyPassword('WrongPass123', hashA)).toBe(false);
  });

  it('safely rejects malformed or tampered hashes without throwing', () => {
    expect(verifyPassword('Password123', '')).toBe(false);
    expect(verifyPassword('Password123', 'bcrypt:invalid')).toBe(false);
    expect(verifyPassword('Password123', 'scrypt:abc:def')).toBe(false);
  });

  it('enforces minimum length, letter, and digit password rules', () => {
    expect(PasswordSchema.safeParse('short1').success).toBe(false);
    expect(PasswordSchema.safeParse('onlyletters').success).toBe(false);
    expect(PasswordSchema.safeParse('12345678').success).toBe(false);
    expect(PasswordSchema.safeParse('ValidPass1').success).toBe(true);
  });

  it('generates random temporary passwords that satisfy PasswordSchema', () => {
    for (let i = 0; i < 10; i++) {
      const candidate = generateRandomPassword();
      expect(PasswordSchema.safeParse(candidate).success).toBe(true);
    }
  });
});

describe('opaque token hashing', () => {
  it('generates distinct high-entropy tokens and deterministic SHA-256 digests', () => {
    const t1 = generateOpaqueToken();
    const t2 = generateOpaqueToken();

    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(hashToken(t1)).toBe(hashToken(t1));
    expect(hashToken(t1)).not.toBe(t1);
    expect(hashToken(t1)).toHaveLength(64);
  });
});
