import { generateKeyPairSync } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { canonicalizePayload } from "@quantzen/core";
import { createCryptoServices } from "../../src/services/signature-service";

describe("signature provider layer", () => {
  let rsaPrivateKeyPem = "";
  let rsaPublicKeyPem = "";

  beforeEach(() => {
    const pair = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" }
    });
    rsaPrivateKeyPem = pair.privateKey;
    rsaPublicKeyPem = pair.publicKey;
  });

  function canonical() {
    return canonicalizePayload({
      amount: 1200,
      beneficiary: "alice",
      account: "A-1",
      timestamp: 1710000000000,
      nonce: "nonce-1"
    });
  }

  async function setup(mlDsaEnabled = false) {
    return createCryptoServices({
      hmacSecret: "unit-secret",
      rsaPrivateKeyPem,
      rsaPublicKeyPem,
      mlDsaEnabled,
      environment: "local",
      mlDsaSeedB64Url: "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8"
    });
  }

  it("verifies hmac-sha256 signatures", async () => {
    const services = await setup();
    const signature = services.signatureProvider.signCanonical(canonical(), "hmac-sha256").signature;

    const result = services.signatureVerifier.verify(canonical(), signature, "hmac-sha256");
    expect(result.valid).toBe(true);
    expect(result.metadata.algorithmUsed).toBe("hmac-sha256");
    expect(result.metadata.keyMetadata[0]?.provider).toBe("local-env");
  });

  it("verifies rsa signatures with generated local keys", async () => {
    const services = await setup();
    const signature = services.signatureProvider.signCanonical(canonical(), "rsa").signature;

    const result = services.signatureVerifier.verify(canonical(), signature, "rsa");
    expect(result.valid).toBe(true);
    expect(result.metadata.algorithmUsed).toBe("rsa");
    expect(result.metadata.keyMetadata[0]?.algorithm).toBe("rsa");
  });

  it("verifies hybrid signatures (hmac + rsa)", async () => {
    const services = await setup();
    const signature = services.signatureProvider.signCanonical(canonical(), "hybrid").signature;

    const result = services.signatureVerifier.verify(canonical(), signature, "hybrid", {
      requiredHybridComponents: ["hmac-sha256", "rsa"]
    });
    expect(result.valid).toBe(true);
    expect(result.metadata.signatureType).toBe("hybrid");
    expect(result.metadata.keyMetadata.length).toBe(2);
  });

  it("blocks hybrid when a required component is missing", async () => {
    const services = await setup();
    const hmacOnly = services.signatureProvider.signCanonical(canonical(), "hmac-sha256").signature;

    const result = services.signatureVerifier.verify(canonical(), `hmac=${hmacOnly}`, "hybrid", {
      requiredHybridComponents: ["hmac-sha256", "rsa"]
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("hybrid_component_missing:rsa");
  });

  it("blocks hybrid when one required component fails", async () => {
    const services = await setup();
    const hmac = services.signatureProvider.signCanonical(canonical(), "hmac-sha256").signature;
    const tampered = `hmac=${hmac};rsa=broken`;

    const result = services.signatureVerifier.verify(canonical(), tampered, "hybrid", {
      requiredHybridComponents: ["hmac-sha256", "rsa"]
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("hybrid_component_verification_failed");
    expect(result.metadata.componentResults?.rsa?.valid).toBe(false);
  });

  it("reports ml-dsa unavailability clearly when disabled", async () => {
    const services = await setup(false);
    const result = services.signatureVerifier.verify(canonical(), "abc", "ml-dsa");

    expect(result.valid).toBe(false);
    expect(result.error).toContain("algorithm_unavailable:ml_dsa_disabled_by_config");
  });

  it("reports required algorithm unavailable for strict hybrid requirement", async () => {
    const services = await setup(false);
    const hmac = services.signatureProvider.signCanonical(canonical(), "hmac-sha256").signature;
    const hybrid = `hmac=${hmac};ml-dsa=placeholder`;

    const result = services.signatureVerifier.verify(canonical(), hybrid, "hybrid", {
      requiredHybridComponents: ["hmac-sha256", "ml-dsa"]
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("required_algorithm_unavailable:ml-dsa");
  });
});
