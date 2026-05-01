import { createHash, createHmac, timingSafeEqual } from "node:crypto";
export class HmacSha256Signer {
    secret;
    constructor(secret) {
        this.secret = secret;
    }
    algorithm() {
        return "hmac-sha256";
    }
    sign(payload) {
        return createHmac("sha256", this.secret).update(payload).digest("base64url");
    }
}
export class HmacSha256Verifier {
    secret;
    constructor(secret) {
        this.secret = secret;
    }
    verify(payload, signature) {
        try {
            const expected = createHmac("sha256", this.secret).update(payload).digest("base64url");
            const isValid = safeEqual(expected, signature);
            if (!isValid) {
                return { valid: false, error: "signature_mismatch" };
            }
            return { valid: true };
        }
        catch (error) {
            return {
                valid: false,
                error: error instanceof Error ? error.message : "signature_verification_failed"
            };
        }
    }
}
export function sha256Base64Url(input) {
    return createHash("sha256").update(input).digest("base64url");
}
function safeEqual(left, right) {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);
    if (leftBuffer.length !== rightBuffer.length) {
        return false;
    }
    return timingSafeEqual(leftBuffer, rightBuffer);
}
