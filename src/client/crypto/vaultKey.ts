const PBKDF2_ITERATIONS = 600_000;

export async function generateVaultKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

async function deriveWrappingKey(passphrase: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt), iterations },
    base,
    { name: 'AES-KW', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  );
}

export async function wrapVaultKey(
  vaultKey: CryptoKey,
  passphrase: string,
  salt: Uint8Array,
): Promise<{ wrappedKey: ArrayBuffer; salt: Uint8Array }> {
  const wrappingKey = await deriveWrappingKey(passphrase, salt);
  const wrappedKey = await crypto.subtle.wrapKey('raw', vaultKey, wrappingKey, 'AES-KW');
  return { wrappedKey, salt };
}

/** Throws if the passphrase is wrong (AES-KW integrity check fails). */
export async function unwrapVaultKey(wrappedKey: ArrayBuffer, passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const wrappingKey = await deriveWrappingKey(passphrase, salt);
  return crypto.subtle.unwrapKey('raw', wrappedKey, wrappingKey, 'AES-KW', { name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ]);
}

/** Export the raw 32 bytes of a Vault_Key (needed to Shamir-split it). */
export async function exportVaultKey(vaultKey: CryptoKey): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.exportKey('raw', vaultKey));
}

export async function importVaultKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', new Uint8Array(raw), { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}
