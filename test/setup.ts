import { webcrypto } from 'node:crypto';

// Web Crypto polyfill for older Node runtimes
if (!(globalThis as any).crypto?.subtle) {
  (globalThis as any).crypto = webcrypto;
}
