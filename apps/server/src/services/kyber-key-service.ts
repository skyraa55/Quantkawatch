import { fromBase64Url, kyberDecapsulate, kyberKeygen, toBase64Url } from '@quantzen/shared-crypto';

export class KyberKeyService {
  private publicKey = new Uint8Array() as Uint8Array<ArrayBufferLike>;
  private secretKey = new Uint8Array() as Uint8Array<ArrayBufferLike>;
  private currentVersion = 'kyber-v1';

  public async initialize(seedB64Url?: string): Promise<void> {
    const seed = seedB64Url ? fromBase64Url(seedB64Url) : undefined;
    const kp = await kyberKeygen(seed);
    this.publicKey = kp.publicKey;
    this.secretKey = kp.secretKey;
  }

  public getPublicKey(): { publicKeyB64Url: string; keyVersion: string } {
    return { publicKeyB64Url: toBase64Url(this.publicKey), keyVersion: this.currentVersion };
  }

  public async decapsulate(cipherTextB64Url: string): Promise<Uint8Array> {
    const ct = fromBase64Url(cipherTextB64Url);
    return kyberDecapsulate(ct, this.secretKey);
  }

  public bumpVersion(): string {
    const parts = this.currentVersion.split('-v');
    const v = Number(parts[1] ?? '1');
    this.currentVersion = `${parts[0]}-v${v + 1}`;
    return this.currentVersion;
  }
}
