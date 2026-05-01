import type { CanonicalTransactionPayload, CardPaymentPayload, NetbankingTransferPayload, TransactionProfile, UpiPaymentPayload } from "./types";
export declare function canonicalizePayload(payload: CanonicalTransactionPayload): string;
export declare function canonicalizeNetbankingTransfer(payload: NetbankingTransferPayload): string;
export declare function canonicalizeUpiPayment(payload: UpiPaymentPayload): string;
export declare function canonicalizeCardPayment(payload: CardPaymentPayload): string;
export declare function canonicalizeByProfile(profile: TransactionProfile, payload: CanonicalTransactionPayload | NetbankingTransferPayload | UpiPaymentPayload | CardPaymentPayload): string;
export declare function canonicalizeWithProfileContext(profile: TransactionProfile, payload: CanonicalTransactionPayload | NetbankingTransferPayload | UpiPaymentPayload | CardPaymentPayload): string;
