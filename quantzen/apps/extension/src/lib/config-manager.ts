import { z } from 'zod';
import type { ExtensionConfig } from './types.js';

const configSchema = z.object({
  apiBaseUrl: z.string().url().default('https://localhost:3000'),
  targetOrigins: z.array(z.string().url()).default(['https://localhost:3000'])
});

export class ConfigManager {
  public async load(): Promise<ExtensionConfig> {
    const raw = await chrome.storage.local.get(['apiBaseUrl', 'targetOrigins']);
    return configSchema.parse({
      apiBaseUrl: raw.apiBaseUrl,
      targetOrigins: raw.targetOrigins
    });
  }
}
