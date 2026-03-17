import { KMSClient, GenerateRandomCommand } from '@aws-sdk/client-kms';
import type { RandomSource } from '../types/deps.js';

export class KmsRandomService implements RandomSource {
  private readonly client: KMSClient;

  public constructor(region: string) {
    this.client = new KMSClient({ region });
  }

  public async randomBytes(length: number): Promise<Uint8Array> {
    const out = await this.client.send(new GenerateRandomCommand({ NumberOfBytes: length }));
    if (!out.Plaintext) {
      throw new Error('KMS random failed');
    }
    return new Uint8Array(out.Plaintext as Uint8Array);
  }
}
