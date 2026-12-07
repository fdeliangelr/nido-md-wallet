import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { compare, hash } from 'bcryptjs';

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: string,
  keylen: number
) => Promise<Buffer>;

const KEY_LENGTH = 64;
const BCRYPT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, storedPassword: string): Promise<boolean> {
  if (storedPassword.startsWith('$2')) {
    return compare(password, storedPassword);
  }

  const [scheme, salt, storedHash] = storedPassword.split(':');

  if (scheme !== 'scrypt' || !salt || !storedHash) {
    return false;
  }

  const derivedKey = await scrypt(password, salt, KEY_LENGTH);
  const expected = Buffer.from(storedHash, 'hex');

  if (expected.length !== derivedKey.length) {
    return false;
  }

  return timingSafeEqual(expected, derivedKey);
}
