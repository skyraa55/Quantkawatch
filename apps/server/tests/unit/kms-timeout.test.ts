import { describe, expect, it } from 'vitest';
import type { KMSClient } from '@aws-sdk/client-kms';
import { KmsSigningService } from '../../src/services/kms-signing-service.js';

describe('KMS timeout handling', () => {
  it('fails with timeout', async () => {
    const fakeClient = {
      send: async () =>
        await new Promise((resolve) => {
          setTimeout(resolve, 50);
        })
    } as unknown as KMSClient;

    const svc = new KmsSigningService('us-east-1', 'test', 1, fakeClient);
    await expect(svc.sign(new Uint8Array(32), 'r1')).rejects.toThrow('KMS timeout');
  });
});
