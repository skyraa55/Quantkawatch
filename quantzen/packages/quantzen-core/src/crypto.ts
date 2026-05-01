import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { VerificationResult } from "./types";

export interface Signer {
  algorithm(): string;
  sign(payload: string): string;
}

export interface Verifier {
  verify(payload: string, signature: string): VerificationResult;
}

export class HmacSha256Signer implements Signer {
  constructor(private readonly secret: string) {}

  algorithm(): string {
    return "hmac-sha256";
  }

  sign(payload: string): string {
    return createHmac("sha256", this.secret).update(payload).digest("base64url");
  }
}

export class HmacSha256Verifier implements Verifier {
  constructor(private readonly secret: string) {}

  verify(payload: string, signature: string): VerificationResult {
    try {
      const expected = createHmac("sha256", this.secret).update(payload).digest("base64url");
      const isValid = safeEqual(expected, signature);
      if (!isValid) {
        return { valid: false, error: "signature_mismatch" };
      }
      return { valid: true };
    } catch (error) {
      return {
        valid: false,
        error: error instanceof Error ? error.message : "signature_verification_failed"
      };
    }
  }
}

export function sha256Base64Url(input: string): string {
  return createHash("sha256").update(input).digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}
