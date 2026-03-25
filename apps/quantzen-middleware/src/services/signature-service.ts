import { createHmac, createSign, createVerify, generateKeyPairSync } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { DeploymentEnvironment } from "../types/service-registry";
import type { KeyRegistryEntry } from "../types/key-registry";

export type SupportedAlgorithm = "hmac-sha256" | "rsa" | "ml-dsa" | "hybrid";
export type HybridComponentAlgorithm = "hmac-sha256" | "rsa" | "ml-dsa";

export type KeyMetadata = {
  key_id: string;
  algorithm: SupportedAlgorithm;
  provider: "local-env" | "local-file" | "local-generated";
  version: string;
  status: "active" | "inactive" | "deprecated";
  environment: DeploymentEnvironment;
  created_at: string;
  expires_at?: string;
};

export type VerificationMetadata = {
  algorithmUsed: SupportedAlgorithm;
  signatureType: "single" | "hybrid";
  verificationTimeMs: number;
  keyMetadata: KeyMetadata[];
  pqcVerified: boolean;
  componentResults?: Record<string, { valid: boolean; error?: string }>;
};

export type VerificationOutput = {
  valid: boolean;
  error?: string;
  metadata: VerificationMetadata;
};

export type SigningOutput = {
  signature: string;
  algorithm: SupportedAlgorithm;
  keyMetadata: KeyMetadata[];
};

export interface KeyProvider {
  getHmacSecret(): { secret: string; metadata: KeyMetadata };
  getRsaPrivateKey(): { privateKeyPem: string; metadata: KeyMetadata };
  getRsaPublicKey(): { publicKeyPem: string; metadata: KeyMetadata };
  getMlDsaKeyPair(): { publicKey: Uint8Array; secretKey: Uint8Array; metadata: { public: KeyMetadata; private: KeyMetadata } };
  getMlDsaImplementation(): MlDsaImpl | undefined;
  isAlgorithmAvailable(algorithm: SupportedAlgorithm): { available: boolean; reason?: string };
}

export interface SignatureProvider {
  signCanonical(canonicalPayload: string, algorithm: SupportedAlgorithm): SigningOutput;
}

export interface SignatureVerifier {
  verify(
    canonicalPayload: string,
    signature: string,
    algorithm: SupportedAlgorithm,
    options?: { requiredHybridComponents?: HybridComponentAlgorithm[] }
  ): VerificationOutput;
}

type MlDsaImpl = {
  keygen(seed?: Uint8Array): { publicKey: Uint8Array; secretKey: Uint8Array };
  sign(msg: Uint8Array, secretKey: Uint8Array): Uint8Array;
  verify(sig: Uint8Array, msg: Uint8Array, publicKey: Uint8Array): boolean;
};

export type CryptoServiceOptions = {
  hmacSecret: string;
  rsaPrivateKeyPath: string;
  rsaPublicKeyPath: string;
  mlDsaEnabled: boolean;
  mlDsaSeedB64Url?: string;
  environment: DeploymentEnvironment;
  resolveActiveKey?: (algorithm: "hmac-sha256" | "rsa" | "ml-dsa", environment: DeploymentEnvironment) => KeyRegistryEntry | undefined;
};

export type CryptoCapability = {
  algorithm: SupportedAlgorithm;
  status: "real" | "local-demo" | "unavailable";
  provider: string;
  notes: string;
};

export class LocalKeyProvider implements KeyProvider {
  private readonly hmacMeta: KeyMetadata;
  private readonly rsaPrivateMeta: KeyMetadata;
  private readonly rsaPublicMeta: KeyMetadata;
  private readonly mlDsaPublicMeta: KeyMetadata;
  private readonly mlDsaPrivateMeta: KeyMetadata;
  private mlDsaKeys?: { publicKey: Uint8Array; secretKey: Uint8Array };

  constructor(
    private readonly options: CryptoServiceOptions,
    private readonly mlDsaImpl?: MlDsaImpl,
    private readonly mlDsaLoadError?: string
  ) {
    this.hmacMeta = resolveKeyMeta(this.options, "hmac-sha256");
    this.rsaPrivateMeta = resolveKeyMeta(this.options, "rsa");
    this.rsaPublicMeta = resolveKeyMeta(this.options, "rsa");
    this.mlDsaPublicMeta = resolveKeyMeta(this.options, "ml-dsa");
    this.mlDsaPrivateMeta = resolveKeyMeta(this.options, "ml-dsa");

    this.ensureRsaKeyFiles();
  }

  getHmacSecret() {
    return { secret: this.options.hmacSecret, metadata: this.hmacMeta };
  }

  getRsaPrivateKey() {
    return { privateKeyPem: readFileSync(this.options.rsaPrivateKeyPath, "utf-8"), metadata: this.rsaPrivateMeta };
  }

  getRsaPublicKey() {
    return { publicKeyPem: readFileSync(this.options.rsaPublicKeyPath, "utf-8"), metadata: this.rsaPublicMeta };
  }

  getMlDsaKeyPair() {
    if (!this.mlDsaImpl) {
      throw new Error(
        `[ERROR] ML-DSA provider unavailable. ${this.mlDsaLoadError ?? "Library not loaded."}\n[ACTION] Install @noble/post-quantum and set QZ_ML_DSA_ENABLED=true.`
      );
    }

    if (!this.mlDsaKeys) {
      const seed = this.options.mlDsaSeedB64Url ? decodeBase64Url(this.options.mlDsaSeedB64Url) : undefined;
      this.mlDsaKeys = this.mlDsaImpl.keygen(seed);
    }

    return {
      ...this.mlDsaKeys,
      metadata: {
        public: this.mlDsaPublicMeta,
        private: this.mlDsaPrivateMeta
      }
    };
  }

  getMlDsaImplementation() {
    return this.mlDsaImpl;
  }

  isAlgorithmAvailable(algorithm: SupportedAlgorithm) {
    if (algorithm === "ml-dsa") {
      if (!this.options.mlDsaEnabled) {
        return {
          available: false,
          reason: "ml_dsa_disabled_by_config"
        };
      }
      if (!this.mlDsaImpl) {
        return {
          available: false,
          reason: this.mlDsaLoadError ?? "ml_dsa_library_unavailable"
        };
      }
    }
    return { available: true };
  }

  private ensureRsaKeyFiles() {
    const privateExists = existsSync(this.options.rsaPrivateKeyPath);
    const publicExists = existsSync(this.options.rsaPublicKeyPath);

    if (privateExists && publicExists) {
      return;
    }

    mkdirSync(dirname(this.options.rsaPrivateKeyPath), { recursive: true });
    mkdirSync(dirname(this.options.rsaPublicKeyPath), { recursive: true });

    const pair = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" }
    });

    writeFileSync(this.options.rsaPrivateKeyPath, pair.privateKey, { mode: 0o600 });
    writeFileSync(this.options.rsaPublicKeyPath, pair.publicKey, { mode: 0o644 });
  }
}

export class LocalSignatureProvider implements SignatureProvider {
  constructor(private readonly keyProvider: KeyProvider) {}

  signCanonical(canonicalPayload: string, algorithm: SupportedAlgorithm): SigningOutput {
    switch (algorithm) {
      case "hmac-sha256": {
        const { secret, metadata } = this.keyProvider.getHmacSecret();
        const signature = createHmac("sha256", secret).update(canonicalPayload).digest("base64url");
        return { signature, algorithm, keyMetadata: [metadata] };
      }
      case "rsa": {
        const { privateKeyPem, metadata } = this.keyProvider.getRsaPrivateKey();
        const signer = createSign("sha256");
        signer.update(canonicalPayload);
        signer.end();
        const signature = signer.sign(privateKeyPem).toString("base64url");
        return { signature, algorithm, keyMetadata: [metadata] };
      }
      case "ml-dsa": {
        const keys = this.keyProvider.getMlDsaKeyPair();
        const impl = getMlDsaImplOrThrow(this.keyProvider, "ml-dsa");
        const signature = Buffer.from(impl.sign(toBytes(canonicalPayload), keys.secretKey)).toString("base64url");
        return { signature, algorithm, keyMetadata: [keys.metadata.private] };
      }
      case "hybrid": {
        const hmac = this.signCanonical(canonicalPayload, "hmac-sha256");
        const rsa = this.signCanonical(canonicalPayload, "rsa");
        return {
          signature: `hmac=${hmac.signature};rsa=${rsa.signature}`,
          algorithm,
          keyMetadata: [...hmac.keyMetadata, ...rsa.keyMetadata]
        };
      }
      default:
        throw new Error(`[ERROR] Unsupported signing algorithm ${algorithm}\n[ACTION] Use supported algorithms.`);
    }
  }
}

export class LocalSignatureVerifier implements SignatureVerifier {
  constructor(private readonly keyProvider: KeyProvider) {}

  verify(
    canonicalPayload: string,
    signature: string,
    algorithm: SupportedAlgorithm,
    options?: { requiredHybridComponents?: HybridComponentAlgorithm[] }
  ): VerificationOutput {
    const availability = this.keyProvider.isAlgorithmAvailable(algorithm);
    if (!availability.available) {
      return {
        valid: false,
        error: `algorithm_unavailable:${availability.reason}`,
        metadata: {
          algorithmUsed: algorithm,
          signatureType: algorithm === "hybrid" ? "hybrid" : "single",
          verificationTimeMs: 0,
          keyMetadata: [],
          pqcVerified: false
        }
      };
    }

    switch (algorithm) {
      case "hmac-sha256":
        return this.verifyHmac(canonicalPayload, signature);
      case "rsa":
        return this.verifyRsa(canonicalPayload, signature);
      case "ml-dsa":
        return this.verifyMlDsa(canonicalPayload, signature);
      case "hybrid":
        return this.verifyHybrid(canonicalPayload, signature, options?.requiredHybridComponents ?? ["hmac-sha256", "ml-dsa"]);
      default:
        return {
          valid: false,
          error: "unsupported_algorithm",
          metadata: {
            algorithmUsed: algorithm,
            signatureType: "single",
            verificationTimeMs: 0,
            keyMetadata: [],
            pqcVerified: false
          }
        };
    }
  }

  private verifyHmac(canonicalPayload: string, signature: string): VerificationOutput {
    const started = Date.now();
    const { secret, metadata } = this.keyProvider.getHmacSecret();
    const expected = createHmac("sha256", secret).update(canonicalPayload).digest("base64url");
    const valid = expected === signature;

    return {
      valid,
      error: valid ? undefined : "signature_mismatch",
      metadata: {
        algorithmUsed: "hmac-sha256",
        signatureType: "single",
        verificationTimeMs: Date.now() - started,
        keyMetadata: [metadata],
        pqcVerified: false
      }
    };
  }

  private verifyRsa(canonicalPayload: string, signature: string): VerificationOutput {
    const started = Date.now();
    const { publicKeyPem, metadata } = this.keyProvider.getRsaPublicKey();
    const verifier = createVerify("sha256");
    verifier.update(canonicalPayload);
    verifier.end();

    let valid = false;
    try {
      valid = verifier.verify(publicKeyPem, Buffer.from(signature, "base64url"));
    } catch {
      valid = false;
    }

    return {
      valid,
      error: valid ? undefined : "signature_mismatch",
      metadata: {
        algorithmUsed: "rsa",
        signatureType: "single",
        verificationTimeMs: Date.now() - started,
        keyMetadata: [metadata],
        pqcVerified: false
      }
    };
  }

  private verifyMlDsa(canonicalPayload: string, signature: string): VerificationOutput {
    const started = Date.now();
    const keys = this.keyProvider.getMlDsaKeyPair();
    const impl = getMlDsaImplOrThrow(this.keyProvider, "ml-dsa");

    let valid = false;
    try {
      valid = impl.verify(Buffer.from(signature, "base64url"), toBytes(canonicalPayload), keys.publicKey);
    } catch {
      valid = false;
    }

    return {
      valid,
      error: valid ? undefined : "signature_mismatch",
      metadata: {
        algorithmUsed: "ml-dsa",
        signatureType: "single",
        verificationTimeMs: Date.now() - started,
        keyMetadata: [keys.metadata.public],
        pqcVerified: valid
      }
    };
  }

  private verifyHybrid(
    canonicalPayload: string,
    signature: string,
    requiredComponents: HybridComponentAlgorithm[]
  ): VerificationOutput {
    const started = Date.now();
    const parsed = Object.fromEntries(
      signature.split(";").map((part) => {
        const [key, value] = part.split("=");
        return [key?.trim(), value?.trim()];
      })
    );

    const componentSignatures: Partial<Record<HybridComponentAlgorithm, string>> = {
      "hmac-sha256": parsed.hmac,
      rsa: parsed.rsa,
      "ml-dsa": parsed["ml-dsa"] ?? parsed.mldsa
    };

    for (const component of requiredComponents) {
      if (!componentSignatures[component]) {
        return {
          valid: false,
          error: `hybrid_component_missing:${component}`,
          metadata: {
            algorithmUsed: "hybrid",
            signatureType: "hybrid",
            verificationTimeMs: Date.now() - started,
            keyMetadata: [],
            pqcVerified: false
          }
        };
      }
    }

    const componentResults: Record<string, { valid: boolean; error?: string }> = {};
    const keyMetadata: KeyMetadata[] = [];
    let allValid = true;
    let pqcVerified = false;

    for (const component of requiredComponents) {
      const availability = this.keyProvider.isAlgorithmAvailable(component);
      if (!availability.available) {
        return {
          valid: false,
          error: `required_algorithm_unavailable:${component}:${availability.reason ?? "unavailable"}`,
          metadata: {
            algorithmUsed: "hybrid",
            signatureType: "hybrid",
            verificationTimeMs: Date.now() - started,
            keyMetadata: [],
            pqcVerified: false
          }
        };
      }

      const sig = componentSignatures[component] as string;
      const result =
        component === "hmac-sha256"
          ? this.verifyHmac(canonicalPayload, sig)
          : component === "rsa"
            ? this.verifyRsa(canonicalPayload, sig)
            : this.verifyMlDsa(canonicalPayload, sig);

      componentResults[component] = { valid: result.valid, error: result.error };
      keyMetadata.push(...result.metadata.keyMetadata);
      allValid = allValid && result.valid;
      if (component === "ml-dsa" && result.valid) {
        pqcVerified = true;
      }
    }

    if (requiredComponents.length === 0) {
      return {
        valid: false,
        error: "hybrid_policy_components_empty",
        metadata: {
          algorithmUsed: "hybrid",
          signatureType: "hybrid",
          verificationTimeMs: Date.now() - started,
          keyMetadata: [],
          pqcVerified: false
        }
      };
    }

    return {
      valid: allValid,
      error: allValid ? undefined : "hybrid_component_verification_failed",
      metadata: {
        algorithmUsed: "hybrid",
        signatureType: "hybrid",
        verificationTimeMs: Date.now() - started,
        keyMetadata,
        pqcVerified,
        componentResults
      }
    };
  }
}

export async function createCryptoServices(options: CryptoServiceOptions): Promise<{
  keyProvider: KeyProvider;
  signatureProvider: SignatureProvider;
  signatureVerifier: SignatureVerifier;
  capabilities: CryptoCapability[];
}> {
  let mlDsaImpl: MlDsaImpl | undefined;
  let mlDsaLoadError: string | undefined;

  if (options.mlDsaEnabled) {
    try {
      const module = await import("@noble/post-quantum/ml-dsa.js");
      mlDsaImpl = module.ml_dsa65 as MlDsaImpl;
    } catch (error) {
      mlDsaLoadError = error instanceof Error ? error.message : "unknown_ml_dsa_import_error";
    }
  }

  const keyProvider = new LocalKeyProvider(options, mlDsaImpl, mlDsaLoadError);
  return {
    keyProvider,
    signatureProvider: new LocalSignatureProvider(keyProvider),
    signatureVerifier: new LocalSignatureVerifier(keyProvider),
    capabilities: buildCapabilities(keyProvider)
  };
}

function getMlDsaImplOrThrow(keyProvider: KeyProvider, algorithm: SupportedAlgorithm): MlDsaImpl {
  const availability = keyProvider.isAlgorithmAvailable(algorithm);
  if (!availability.available) {
    throw new Error(
      `[ERROR] ML-DSA algorithm unavailable: ${availability.reason ?? "unknown"}\n[ACTION] Install @noble/post-quantum and enable QZ_ML_DSA_ENABLED=true.`
    );
  }

  const impl = keyProvider.getMlDsaImplementation();
  if (!impl) {
    throw new Error(
      "[ERROR] ML-DSA provider is unavailable at runtime.\n[ACTION] Verify @noble/post-quantum is installed and QZ_ML_DSA_ENABLED=true."
    );
  }
  return impl;
}

function toBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = "=".repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(`${normalized}${padding}`, "base64");
}

function resolveKeyMeta(options: CryptoServiceOptions, algorithm: "hmac-sha256" | "rsa" | "ml-dsa"): KeyMetadata {
  const found = options.resolveActiveKey?.(algorithm, options.environment);
  if (found) {
    return {
      key_id: found.key_id,
      algorithm,
      provider: found.provider,
      version: found.version,
      status: found.status,
      environment: found.environment,
      created_at: found.created_at,
      expires_at: found.expires_at
    };
  }

  return {
    key_id: `qz-${algorithm}-local-fallback`,
    algorithm,
    provider: algorithm === "hmac-sha256" ? "local-env" : algorithm === "rsa" ? "local-file" : "local-generated",
    version: "v1",
    status: "active",
    environment: options.environment,
    created_at: new Date().toISOString()
  };
}

function buildCapabilities(keyProvider: KeyProvider): CryptoCapability[] {
  const mlDsa = keyProvider.isAlgorithmAvailable("ml-dsa");
  return [
    {
      algorithm: "hmac-sha256",
      status: "real",
      provider: "local-env",
      notes: "HMAC-SHA256 verification is real and active"
    },
    {
      algorithm: "rsa",
      status: "real",
      provider: "local-file",
      notes: "RSA verification uses real local keypair"
    },
    {
      algorithm: "ml-dsa",
      status: mlDsa.available ? "local-demo" : "unavailable",
      provider: "local-generated",
      notes: mlDsa.available
        ? "ML-DSA enabled with deterministic local seed; demo lifecycle model"
        : `ML-DSA unavailable: ${mlDsa.reason ?? "unknown"}`
    },
    {
      algorithm: "hybrid",
      status: mlDsa.available ? "local-demo" : "real",
      provider: mlDsa.available ? "composite(hmac+ml-dsa)" : "composite(hmac+rsa)",
      notes: mlDsa.available
        ? "Hybrid can enforce PQC component when policy requires"
        : "Hybrid operates with classical components only while ML-DSA unavailable"
    }
  ];
}
