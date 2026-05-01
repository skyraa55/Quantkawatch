import { z } from "zod";
export const transactionPayloadSchema = z.object({
    amount: z.number().finite().positive(),
    beneficiary: z.string().min(1),
    account: z.string().min(1),
    user_id: z.string().min(1).optional(),
    session_id: z.string().min(1).optional(),
    device_id: z.string().min(1).optional(),
    channel: z.string().min(1).optional(),
    step_up_token: z.string().min(1).optional(),
    client_context: z.record(z.string(), z.unknown()).optional()
});
export const netbankingTransferSchema = z.object({
    amount: z.number().finite().positive(),
    currency: z.string().length(3),
    payer_account: z.string().min(1),
    payee_account: z.string().min(1),
    beneficiary_id: z.string().min(1),
    channel: z.string().min(1),
    transaction_type: z.string().min(1),
    customer_id: z.string().min(1),
    session_id: z.string().min(1),
    user_id: z.string().min(1).optional(),
    device_id: z.string().min(1).optional(),
    step_up_token: z.string().min(1).optional(),
    client_context: z.record(z.string(), z.unknown()).optional(),
    timestamp: z.number().int().positive(),
    nonce: z.string().min(1)
});
export const upiPaymentSchema = z.object({
    amount: z.number().finite().positive(),
    currency: z.string().length(3),
    upi_id: z.string().min(1),
    payee_name: z.string().min(1),
    note: z.string().min(1),
    channel: z.string().min(1),
    customer_id: z.string().min(1),
    session_id: z.string().min(1),
    user_id: z.string().min(1).optional(),
    device_id: z.string().min(1).optional(),
    step_up_token: z.string().min(1).optional(),
    client_context: z.record(z.string(), z.unknown()).optional(),
    timestamp: z.number().int().positive(),
    nonce: z.string().min(1)
});
export const cardPaymentSchema = z.object({
    amount: z.number().finite().positive(),
    currency: z.string().length(3),
    card_last4: z.string().regex(/^\d{4}$/),
    card_network: z.string().min(1),
    card_holder: z.string().min(1),
    expiry: z.string().min(4),
    note: z.string().min(1),
    channel: z.string().min(1),
    customer_id: z.string().min(1),
    session_id: z.string().min(1),
    user_id: z.string().min(1).optional(),
    device_id: z.string().min(1).optional(),
    step_up_token: z.string().min(1).optional(),
    client_context: z.record(z.string(), z.unknown()).optional(),
    timestamp: z.number().int().positive(),
    nonce: z.string().min(1)
});
export const policyConfigSchema = z.object({
    version: z.string().min(1),
    signature_required_for_all_transactions: z.boolean().default(false),
    rules: z
        .array(z.object({
        id: z.string().min(1),
        description: z.string().min(1),
        condition: z.object({
            field: z.literal("amount"),
            operator: z.enum([">", ">=", "<", "<=", "=="]),
            value: z.number().finite()
        }),
        action: z.object({
            requireSignature: z.boolean()
        })
    }))
        .default([]),
    controls: z
        .object({
        channel: z.enum(["generic", "netbanking", "upi", "card_credit", "card_debit"]).optional(),
        required_profile: z.enum(["payment-v1", "netbanking-transfer-v1", "upi-payment-v1", "card-credit-v1", "card-debit-v1"]).optional(),
        enforcement_mode: z.enum(["enforce", "monitor", "disabled"]).optional(),
        allowed_algorithms: z.array(z.enum(["hmac-sha256", "rsa", "ml-dsa", "hybrid"])).optional(),
        require_pqc: z.boolean().optional(),
        require_signed_request: z.boolean().optional(),
        require_user_context: z.boolean().optional(),
        require_session_context: z.boolean().optional(),
        require_device_context: z.boolean().optional(),
        require_step_up_for_amount_over: z.number().finite().positive().optional()
    })
        .optional()
});
export function assertValidPolicyConfig(input) {
    return policyConfigSchema.parse(input);
}
