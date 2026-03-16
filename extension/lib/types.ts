export interface ExtensionStatus {
  keyVersion: string | null;
  entropyBytes: number;
  entropyHealthy: boolean;
  lastHandshakeMs: number | null;
  fallbackActive: boolean;
  lastError: string | null;
}

export interface ExtensionConfig {
  apiBaseUrl: string;
  targetOrigins: string[];
}
