import { KMSClient, SignCommand } from '@aws-sdk/client-kms';
import type { Signer } from '../types/deps.js';

export class KmsSigningService implements Signer {
  public constructor(
    region: string,
    private readonly keyId: string,
    private readonly timeoutMs = 5000,
    private readonly client: KMSClient = new KMSClient({ region })
  ) {
    void region;
  }

  public async sign(payloadHash: Uint8Array, _requestId: string): Promise<Uint8Array> {
    const output = await Promise.race([
      this.client.send(
        new SignCommand({
          KeyId: this.keyId,
          Message: payloadHash,
          MessageType: 'DIGEST',
          SigningAlgorithm: 'ML_DSA_SHAKE_256'
        })
      ),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('KMS timeout')), this.timeoutMs))
    ]);

    if (!output.Signature) {
      throw new Error('KMS Sign returned empty signature');
    }
    return new Uint8Array(output.Signature as Uint8Array);
  }
}
