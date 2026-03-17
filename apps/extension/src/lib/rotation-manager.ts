import type { WrappedKeyStore } from './wrapped-key-store.js';
import type { HandshakeClient } from './handshake-client.js';
import type { ExtensionTelemetry } from './extension-telemetry.js';

export class RotationManager {
  private requestCount = 0;
  private lastRotationMs = 0;

  public constructor(
    private readonly handshake: HandshakeClient,
    private readonly keys: WrappedKeyStore,
    private readonly telemetry: ExtensionTelemetry
  ) {}

  public async maybeRotate(): Promise<void> {
    this.requestCount += 1;
    const age = Date.now() - this.lastRotationMs;
    if (this.requestCount < 1000 && age < 60 * 60 * 1000) {
      return;
    }
    const hs = await this.handshake.performHandshake(`rotation-${Date.now()}`);
    await this.keys.save(hs.keyVersion, hs.keyBytes);
    await this.telemetry.setStatus({ keyVersion: hs.keyVersion, lastHandshakeMs: Date.now() });
    this.requestCount = 0;
    this.lastRotationMs = Date.now();
  }
}
