import type { ExtensionStatus } from './types.js';

export class ExtensionTelemetry {
  public async setStatus(partial: Partial<ExtensionStatus>): Promise<void> {
    const current = (await chrome.storage.local.get('quantzenStatus')).quantzenStatus ?? {};
    await chrome.storage.local.set({ quantzenStatus: { ...current, ...partial } });
  }

  public async getStatus(): Promise<ExtensionStatus> {
    const status = (await chrome.storage.local.get('quantzenStatus')).quantzenStatus as
      | ExtensionStatus
      | undefined;
    return (
      status ?? {
        keyVersion: null,
        entropyBytes: 0,
        entropyHealthy: false,
        lastHandshakeMs: null,
        fallbackActive: false,
        lastError: null
      }
    );
  }
}
