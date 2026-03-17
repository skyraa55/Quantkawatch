import type { ExtensionStatus } from '../lib/types.js';

export const readStatus = async (): Promise<ExtensionStatus> => {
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
};
