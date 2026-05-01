import { ConfigManager } from '../lib/config-manager.js';
import { EntropyPool } from '../lib/entropy-pool.js';
import { ExtensionTelemetry } from '../lib/extension-telemetry.js';
import { HandshakeClient } from '../lib/handshake-client.js';
import { WrappedKeyStore } from '../lib/wrapped-key-store.js';

const bootstrap = async (): Promise<void> => {
  const config = await new ConfigManager().load();
  const telemetry = new ExtensionTelemetry();
  const entropy = new EntropyPool();
  await entropy.bootstrap();

  const handshake = new HandshakeClient(config);
  const keys = new WrappedKeyStore();
  const hs = await handshake.performHandshake(crypto.randomUUID());
  await keys.save(hs.keyVersion, hs.keyBytes);

  await telemetry.setStatus({
    keyVersion: hs.keyVersion,
    entropyBytes: await entropy.size(),
    entropyHealthy: true,
    lastHandshakeMs: Date.now(),
    fallbackActive: false,
    lastError: null
  });
};

chrome.runtime.onInstalled.addListener(() => {
  void bootstrap();
});

chrome.runtime.onStartup.addListener(() => {
  void bootstrap();
});
