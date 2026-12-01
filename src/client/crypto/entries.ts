export async function encryptEntry(
  plaintext: string,
  vaultKey: CryptoKey,
): Promise<{ ciphertext: Uint8Array; iv: Uint8Array }> {
  const iv = crypto.getRandomValues(new Uint8Array(12)); // fresh IV per call
  const buf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, vaultKey, new TextEncoder().encode(plaintext));
  return { ciphertext: new Uint8Array(buf), iv };
}

/** Rejects (no partial plaintext) if authentication fails. */
export async function decryptEntry(ciphertext: Uint8Array, iv: Uint8Array, vaultKey: CryptoKey): Promise<string> {
  const buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(iv) }, vaultKey, new Uint8Array(ciphertext));
  return new TextDecoder().decode(buf);
}
