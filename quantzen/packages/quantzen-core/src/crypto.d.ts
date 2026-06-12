import type { VerificationResult } from "./types";
export interface Signer {
    algorithm(): string;
    sign(payload: string): string;
}
export interface Verifier {
    verify(payload: string, signature: string): VerificationResult;
}
export declare class HmacSha256Signer implements Signer {
    private readonly secret;
    constructor(secret: string);
    algorithm(): string;
    sign(payload: string): string;
}
export declare class HmacSha256Verifier implements Verifier {
    private readonly secret;
    constructor(secret: string);
    verify(payload: string, signature: string): VerificationResult;
}
export declare function sha256Base64Url(input: string): string;
