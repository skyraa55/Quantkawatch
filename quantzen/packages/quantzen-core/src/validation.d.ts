import { z } from "zod";
export declare const transactionPayloadSchema: z.ZodObject<{
    amount: z.ZodNumber;
    beneficiary: z.ZodString;
    account: z.ZodString;
    user_id: z.ZodOptional<z.ZodString>;
    session_id: z.ZodOptional<z.ZodString>;
    device_id: z.ZodOptional<z.ZodString>;
    channel: z.ZodOptional<z.ZodString>;
    step_up_token: z.ZodOptional<z.ZodString>;
    client_context: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, "strip", z.ZodTypeAny, {
    amount: number;
    beneficiary: string;
    account: string;
    user_id?: string | undefined;
    session_id?: string | undefined;
    device_id?: string | undefined;
    channel?: string | undefined;
    step_up_token?: string | undefined;
    client_context?: Record<string, unknown> | undefined;
}, {
    amount: number;
    beneficiary: string;
    account: string;
    user_id?: string | undefined;
    session_id?: string | undefined;
    device_id?: string | undefined;
    channel?: string | undefined;
    step_up_token?: string | undefined;
    client_context?: Record<string, unknown> | undefined;
}>;
export declare const netbankingTransferSchema: z.ZodObject<{
    amount: z.ZodNumber;
    currency: z.ZodString;
    payer_account: z.ZodString;
    payee_account: z.ZodString;
    beneficiary_id: z.ZodString;
    channel: z.ZodString;
    transaction_type: z.ZodString;
    customer_id: z.ZodString;
    session_id: z.ZodString;
    user_id: z.ZodOptional<z.ZodString>;
    device_id: z.ZodOptional<z.ZodString>;
    step_up_token: z.ZodOptional<z.ZodString>;
    client_context: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    timestamp: z.ZodNumber;
    nonce: z.ZodString;
}, "strip", z.ZodTypeAny, {
    amount: number;
    session_id: string;
    channel: string;
    currency: string;
    payer_account: string;
    payee_account: string;
    beneficiary_id: string;
    transaction_type: string;
    customer_id: string;
    timestamp: number;
    nonce: string;
    user_id?: string | undefined;
    device_id?: string | undefined;
    step_up_token?: string | undefined;
    client_context?: Record<string, unknown> | undefined;
}, {
    amount: number;
    session_id: string;
    channel: string;
    currency: string;
    payer_account: string;
    payee_account: string;
    beneficiary_id: string;
    transaction_type: string;
    customer_id: string;
    timestamp: number;
    nonce: string;
    user_id?: string | undefined;
    device_id?: string | undefined;
    step_up_token?: string | undefined;
    client_context?: Record<string, unknown> | undefined;
}>;
export declare const upiPaymentSchema: z.ZodObject<{
    amount: z.ZodNumber;
    currency: z.ZodString;
    upi_id: z.ZodString;
    payee_name: z.ZodString;
    note: z.ZodString;
    channel: z.ZodString;
    customer_id: z.ZodString;
    session_id: z.ZodString;
    user_id: z.ZodOptional<z.ZodString>;
    device_id: z.ZodOptional<z.ZodString>;
    step_up_token: z.ZodOptional<z.ZodString>;
    client_context: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    timestamp: z.ZodNumber;
    nonce: z.ZodString;
}, "strip", z.ZodTypeAny, {
    amount: number;
    session_id: string;
    channel: string;
    currency: string;
    customer_id: string;
    timestamp: number;
    nonce: string;
    upi_id: string;
    payee_name: string;
    note: string;
    user_id?: string | undefined;
    device_id?: string | undefined;
    step_up_token?: string | undefined;
    client_context?: Record<string, unknown> | undefined;
}, {
    amount: number;
    session_id: string;
    channel: string;
    currency: string;
    customer_id: string;
    timestamp: number;
    nonce: string;
    upi_id: string;
    payee_name: string;
    note: string;
    user_id?: string | undefined;
    device_id?: string | undefined;
    step_up_token?: string | undefined;
    client_context?: Record<string, unknown> | undefined;
}>;
export declare const cardPaymentSchema: z.ZodObject<{
    amount: z.ZodNumber;
    currency: z.ZodString;
    card_last4: z.ZodString;
    card_network: z.ZodString;
    card_holder: z.ZodString;
    expiry: z.ZodString;
    note: z.ZodString;
    channel: z.ZodString;
    customer_id: z.ZodString;
    session_id: z.ZodString;
    user_id: z.ZodOptional<z.ZodString>;
    device_id: z.ZodOptional<z.ZodString>;
    step_up_token: z.ZodOptional<z.ZodString>;
    client_context: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    timestamp: z.ZodNumber;
    nonce: z.ZodString;
}, "strip", z.ZodTypeAny, {
    amount: number;
    session_id: string;
    channel: string;
    currency: string;
    customer_id: string;
    timestamp: number;
    nonce: string;
    note: string;
    card_last4: string;
    card_network: string;
    card_holder: string;
    expiry: string;
    user_id?: string | undefined;
    device_id?: string | undefined;
    step_up_token?: string | undefined;
    client_context?: Record<string, unknown> | undefined;
}, {
    amount: number;
    session_id: string;
    channel: string;
    currency: string;
    customer_id: string;
    timestamp: number;
    nonce: string;
    note: string;
    card_last4: string;
    card_network: string;
    card_holder: string;
    expiry: string;
    user_id?: string | undefined;
    device_id?: string | undefined;
    step_up_token?: string | undefined;
    client_context?: Record<string, unknown> | undefined;
}>;
export declare const policyConfigSchema: z.ZodObject<{
    version: z.ZodString;
    signature_required_for_all_transactions: z.ZodDefault<z.ZodBoolean>;
    rules: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        description: z.ZodString;
        condition: z.ZodObject<{
            field: z.ZodLiteral<"amount">;
            operator: z.ZodEnum<[">", ">=", "<", "<=", "=="]>;
            value: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            value: number;
            field: "amount";
            operator: ">" | ">=" | "<" | "<=" | "==";
        }, {
            value: number;
            field: "amount";
            operator: ">" | ">=" | "<" | "<=" | "==";
        }>;
        action: z.ZodObject<{
            requireSignature: z.ZodBoolean;
        }, "strip", z.ZodTypeAny, {
            requireSignature: boolean;
        }, {
            requireSignature: boolean;
        }>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        description: string;
        condition: {
            value: number;
            field: "amount";
            operator: ">" | ">=" | "<" | "<=" | "==";
        };
        action: {
            requireSignature: boolean;
        };
    }, {
        id: string;
        description: string;
        condition: {
            value: number;
            field: "amount";
            operator: ">" | ">=" | "<" | "<=" | "==";
        };
        action: {
            requireSignature: boolean;
        };
    }>, "many">>;
    controls: z.ZodOptional<z.ZodObject<{
        channel: z.ZodOptional<z.ZodEnum<["generic", "netbanking", "upi", "card_credit", "card_debit"]>>;
        required_profile: z.ZodOptional<z.ZodEnum<["payment-v1", "netbanking-transfer-v1", "upi-payment-v1", "card-credit-v1", "card-debit-v1"]>>;
        enforcement_mode: z.ZodOptional<z.ZodEnum<["enforce", "monitor", "disabled"]>>;
        allowed_algorithms: z.ZodOptional<z.ZodArray<z.ZodEnum<["hmac-sha256", "rsa", "ml-dsa", "hybrid"]>, "many">>;
        require_pqc: z.ZodOptional<z.ZodBoolean>;
        require_signed_request: z.ZodOptional<z.ZodBoolean>;
        require_user_context: z.ZodOptional<z.ZodBoolean>;
        require_session_context: z.ZodOptional<z.ZodBoolean>;
        require_device_context: z.ZodOptional<z.ZodBoolean>;
        require_step_up_for_amount_over: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        channel?: "generic" | "netbanking" | "upi" | "card_credit" | "card_debit" | undefined;
        required_profile?: "payment-v1" | "netbanking-transfer-v1" | "upi-payment-v1" | "card-credit-v1" | "card-debit-v1" | undefined;
        enforcement_mode?: "enforce" | "monitor" | "disabled" | undefined;
        allowed_algorithms?: ("hmac-sha256" | "rsa" | "ml-dsa" | "hybrid")[] | undefined;
        require_pqc?: boolean | undefined;
        require_signed_request?: boolean | undefined;
        require_user_context?: boolean | undefined;
        require_session_context?: boolean | undefined;
        require_device_context?: boolean | undefined;
        require_step_up_for_amount_over?: number | undefined;
    }, {
        channel?: "generic" | "netbanking" | "upi" | "card_credit" | "card_debit" | undefined;
        required_profile?: "payment-v1" | "netbanking-transfer-v1" | "upi-payment-v1" | "card-credit-v1" | "card-debit-v1" | undefined;
        enforcement_mode?: "enforce" | "monitor" | "disabled" | undefined;
        allowed_algorithms?: ("hmac-sha256" | "rsa" | "ml-dsa" | "hybrid")[] | undefined;
        require_pqc?: boolean | undefined;
        require_signed_request?: boolean | undefined;
        require_user_context?: boolean | undefined;
        require_session_context?: boolean | undefined;
        require_device_context?: boolean | undefined;
        require_step_up_for_amount_over?: number | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    version: string;
    signature_required_for_all_transactions: boolean;
    rules: {
        id: string;
        description: string;
        condition: {
            value: number;
            field: "amount";
            operator: ">" | ">=" | "<" | "<=" | "==";
        };
        action: {
            requireSignature: boolean;
        };
    }[];
    controls?: {
        channel?: "generic" | "netbanking" | "upi" | "card_credit" | "card_debit" | undefined;
        required_profile?: "payment-v1" | "netbanking-transfer-v1" | "upi-payment-v1" | "card-credit-v1" | "card-debit-v1" | undefined;
        enforcement_mode?: "enforce" | "monitor" | "disabled" | undefined;
        allowed_algorithms?: ("hmac-sha256" | "rsa" | "ml-dsa" | "hybrid")[] | undefined;
        require_pqc?: boolean | undefined;
        require_signed_request?: boolean | undefined;
        require_user_context?: boolean | undefined;
        require_session_context?: boolean | undefined;
        require_device_context?: boolean | undefined;
        require_step_up_for_amount_over?: number | undefined;
    } | undefined;
}, {
    version: string;
    signature_required_for_all_transactions?: boolean | undefined;
    rules?: {
        id: string;
        description: string;
        condition: {
            value: number;
            field: "amount";
            operator: ">" | ">=" | "<" | "<=" | "==";
        };
        action: {
            requireSignature: boolean;
        };
    }[] | undefined;
    controls?: {
        channel?: "generic" | "netbanking" | "upi" | "card_credit" | "card_debit" | undefined;
        required_profile?: "payment-v1" | "netbanking-transfer-v1" | "upi-payment-v1" | "card-credit-v1" | "card-debit-v1" | undefined;
        enforcement_mode?: "enforce" | "monitor" | "disabled" | undefined;
        allowed_algorithms?: ("hmac-sha256" | "rsa" | "ml-dsa" | "hybrid")[] | undefined;
        require_pqc?: boolean | undefined;
        require_signed_request?: boolean | undefined;
        require_user_context?: boolean | undefined;
        require_session_context?: boolean | undefined;
        require_device_context?: boolean | undefined;
        require_step_up_for_amount_over?: number | undefined;
    } | undefined;
}>;
export declare function assertValidPolicyConfig(input: unknown): {
    version: string;
    signature_required_for_all_transactions: boolean;
    rules: {
        id: string;
        description: string;
        condition: {
            value: number;
            field: "amount";
            operator: ">" | ">=" | "<" | "<=" | "==";
        };
        action: {
            requireSignature: boolean;
        };
    }[];
    controls?: {
        channel?: "generic" | "netbanking" | "upi" | "card_credit" | "card_debit" | undefined;
        required_profile?: "payment-v1" | "netbanking-transfer-v1" | "upi-payment-v1" | "card-credit-v1" | "card-debit-v1" | undefined;
        enforcement_mode?: "enforce" | "monitor" | "disabled" | undefined;
        allowed_algorithms?: ("hmac-sha256" | "rsa" | "ml-dsa" | "hybrid")[] | undefined;
        require_pqc?: boolean | undefined;
        require_signed_request?: boolean | undefined;
        require_user_context?: boolean | undefined;
        require_session_context?: boolean | undefined;
        require_device_context?: boolean | undefined;
        require_step_up_for_amount_over?: number | undefined;
    } | undefined;
};
