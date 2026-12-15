import type { EncPayload, VaultMeta } from './types';

// Vault cryptography: AES-GCM with a PBKDF2-derived key.
// Everything runs locally via WebCrypto; the passphrase and key never
// leave this device and the key is never persisted.

const CHECKER = 'companion-vault-ok-v1';
const PBKDF2_ITERATIONS = 180000;

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function randomSaltB64(): string {
  return bytesToB64(globalThis.crypto.getRandomValues(new Uint8Array(16)));
}

export async function deriveKey(passphrase: string, saltB64: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const base = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return globalThis.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: b64ToBytes(saltB64) as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptText(key: CryptoKey, plaintext: string): Promise<EncPayload> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipher = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return { iv: bytesToB64(iv), data: bytesToB64(new Uint8Array(cipher)) };
}

export async function decryptText(key: CryptoKey, payload: EncPayload): Promise<string> {
  const cipher = b64ToBytes(payload.data);
  const plain = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(payload.iv) as BufferSource },
    key,
    cipher as BufferSource,
  );
  return new TextDecoder().decode(plain);
}

export async function createVault(passphrase: string): Promise<{ meta: VaultMeta; key: CryptoKey }> {
  const salt = randomSaltB64();
  const key = await deriveKey(passphrase, salt);
  const checker = await encryptText(key, CHECKER);
  return { meta: { salt, checker, enabledAt: Date.now() }, key };
}

/** Returns the derived key when the passphrase is correct, otherwise null. */
export async function unlockVault(passphrase: string, meta: VaultMeta): Promise<CryptoKey | null> {
  try {
    const key = await deriveKey(passphrase, meta.salt);
    const check = await decryptText(key, meta.checker);
    return check === CHECKER ? key : null;
  } catch {
    return null;
  }
}