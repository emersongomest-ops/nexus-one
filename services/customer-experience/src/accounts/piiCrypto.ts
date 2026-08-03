import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

const PREFIX = 'enc:v1:';
const SALT = 'nexus-cx-pii-v1';

function deriveKey(keyMaterial: string): Buffer {
  return scryptSync(keyMaterial, SALT, 32);
}

/** AES-256-GCM seal for CX contact email at rest. O(1) per field. */
export function sealPii(
  plain: string | null | undefined,
  keyMaterial: string,
): string | null {
  if (plain == null || plain === '') return null;
  if (plain.startsWith(PREFIX)) return plain;
  const key = deriveKey(keyMaterial);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, tag, enc]).toString('base64url');
}

/** Open sealed value; legacy plaintext returns as-is (migrate on next write). */
export function openPii(
  stored: string | null | undefined,
  keyMaterial: string,
): string | null {
  if (stored == null || stored === '') return null;
  if (!stored.startsWith(PREFIX)) return stored;
  const raw = Buffer.from(stored.slice(PREFIX.length), 'base64url');
  if (raw.length < 28) throw new Error('CX PII ciphertext too short');
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const data = raw.subarray(28);
  const key = deriveKey(keyMaterial);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
