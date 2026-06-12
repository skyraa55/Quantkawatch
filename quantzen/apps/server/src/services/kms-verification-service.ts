import { KMSClient, VerifyCommand } from '@aws-sdk/client-kms';
import type { Verifier } from '../types/deps.js';

export class KmsVerificationService implements Verifier {
  private readonly client: KMSClient;

  public constructor(region: string, private readonly keyId: string) {
    this.client = new KMSClient({ region });
  }

  public async verify(payloadHash: Uint8Array, signature: Uint8Array): Promise<boolean> {
    const out = await this.client.send(
      new VerifyCommand({
        KeyId: this.keyId,
        Message: payloadHash,
        Signature: signature,
        MessageType: 'DIGEST',
        SigningAlgorithm: 'ML_DSA_SHAKE_256'
      })
    );
    return out.SignatureValid === true;
  }
}
