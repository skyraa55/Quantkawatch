import { openDB } from 'idb';
import { fromBase64Url, toBase64Url } from '@quantzen/shared-crypto';

interface WrappedKeyRecord {
  id: string;
  wrappedKey: ArrayBuffer;
  iv: ArrayBuffer;
  keyVersion: string;
  createdAtMs: number;
}

const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

export class WrappedKeyStore {
  private readonly dbPromise = openDB('quantzen-secrets', 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('wrappedKeys')) {
        db.createObjectStore('wrappedKeys', { keyPath: 'id' });
      }
    }
  });

  private async wrappingKey(): Promise<CryptoKey> {
    const saved = (await chrome.storage.local.get('wrappingKeyB64')).wrappingKeyB64 as
      | string
      | undefined;
    const raw = saved ? fromBase64Url(saved) : crypto.getRandomValues(new Uint8Array(32));
    if (!saved) {
      await chrome.storage.local.set({ wrappingKeyB64: toBase64Url(raw) });
    }
    return crypto.subtle.importKey('raw', toArrayBuffer(raw), { name: 'AES-GCM' }, false, [
      'encrypt',
      'decrypt'
    ]);
  }

  public async save(keyVersion: string, rawKey: Uint8Array): Promise<void> {
    const key = await this.wrappingKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const wrapped = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(Uint8Array.from(rawKey))
    );
    const db = await this.dbPromise;
    await db.put('wrappedKeys', {
      id: 'active',
      wrappedKey: wrapped,
      iv: iv.buffer,
      keyVersion,
      createdAtMs: Date.now()
    } satisfies WrappedKeyRecord);
  }

  public async get(): Promise<{ keyVersion: string; keyBytes: Uint8Array } | null> {
    const db = await this.dbPromise;
    const rec = (await db.get('wrappedKeys', 'active')) as WrappedKeyRecord | undefined;
    if (!rec) {
      return null;
    }
    const key = await this.wrappingKey();
    const keyBytes = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(rec.iv) },
      key,
      rec.wrappedKey
    );
    return { keyVersion: rec.keyVersion, keyBytes: new Uint8Array(keyBytes) };
  }
}
