export type PaymentPayload = {
  amount: number;
  beneficiary: string;
  account: string;
  user_id?: string;
  session_id?: string;
  device_id?: string;
  channel?: string;
  step_up_token?: string;
  client_context?: Record<string, unknown>;
};

export type NetbankingTransferPayload = {
  amount: number;
  currency: string;
  payer_account: string;
  payee_account: string;
  beneficiary_id: string;
  channel: string;
  transaction_type: string;
  customer_id: string;
  session_id: string;
  user_id?: string;
  device_id?: string;
  step_up_token?: string;
  client_context?: Record<string, unknown>;
  timestamp?: number;
  nonce?: string;
};

export type UpiPaymentPayload = {
  amount: number;
  currency: string;
  upi_id: string;
  payee_name: string;
  note: string;
  channel: string;
  customer_id: string;
  session_id: string;
  user_id?: string;
  device_id?: string;
  step_up_token?: string;
  client_context?: Record<string, unknown>;
  timestamp?: number;
  nonce?: string;
};

export type CardPaymentPayload = {
  amount: number;
  currency: string;
  card_last4: string;
  card_network: string;
  card_holder: string;
  expiry: string;
  note: string;
  channel: string;
  customer_id: string;
  session_id: string;
  user_id?: string;
  device_id?: string;
  step_up_token?: string;
  client_context?: Record<string, unknown>;
  timestamp?: number;
  nonce?: string;
};

export type QuantZenProfile =
  | "payment-v1"
  | "netbanking-transfer-v1"
  | "upi-payment-v1"
  | "card-credit-v1"
  | "card-debit-v1";
export type QuantZenAlgorithm = "hmac-sha256" | "rsa" | "ml-dsa" | "hybrid";

export type QuantZenSignInput = {
  profile: QuantZenProfile;
  payload: Record<string, unknown>;
  algorithm: QuantZenAlgorithm;
  timestamp?: number;
  nonce?: string;
};

export type QuantZenSignOutput = {
  headers: Record<string, string>;
  signedPayload: Record<string, unknown>;
  metadata: {
    timestamp: number;
    nonce: string;
    algorithm: QuantZenAlgorithm;
  };
};

export interface QuantZenSigner {
  sign(input: QuantZenSignInput): Promise<QuantZenSignOutput>;
}

export type QuantZenClientOptions = {
  baseUrl: string;
  signEndpoint?: string;
  signer?: QuantZenSigner;
  fetchImpl?: typeof fetch;
};

export class QuantZenClient {
  private readonly baseUrl: string;
  private readonly signEndpoint: string;
  private readonly fetchImpl: typeof fetch;
  private readonly signer?: QuantZenSigner;

  constructor(options: QuantZenClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.signEndpoint = options.signEndpoint ?? "/api/sdk/sign";
    this.fetchImpl = options.fetchImpl
      ? ((input: RequestInfo | URL, init?: RequestInit) => options.fetchImpl!(input, init))
      : globalThis.fetch.bind(globalThis);
    this.signer = options.signer;
  }

  private sanitizePayload(payload: Record<string, unknown>): Record<string, unknown> {
    const next = { ...payload };
    const stepUpToken = typeof next.step_up_token === "string" ? next.step_up_token.trim() : undefined;
    if (!stepUpToken) {
      delete next.step_up_token;
    } else {
      next.step_up_token = stepUpToken;
    }
    return next;
  }

  async sign(input: QuantZenSignInput): Promise<QuantZenSignOutput> {
    const normalizedInput: QuantZenSignInput = {
      ...input,
      payload: this.sanitizePayload(input.payload)
    };

    if (this.signer) {
      return this.signer.sign(normalizedInput);
    }

    const response = await this.fetchImpl(`${this.baseUrl}${this.signEndpoint}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(normalizedInput)
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const reason = typeof body.reason === "string" ? body.reason : "sdk_signing_failed";
      throw new Error(`[ERROR] QuantZen signing failed: ${reason}`);
    }

    const headers = body.headers as Record<string, string> | undefined;
    const signedPayload = body.signed_payload as Record<string, unknown> | undefined;
    if (!headers || !signedPayload) {
      throw new Error("[ERROR] Invalid signing response from QuantZen.\n[ACTION] Verify /api/sdk/sign response schema.");
    }

    const timestampRaw = headers["x-qz-timestamp"];
    const nonceRaw = headers["x-qz-nonce"];
    const algRaw = headers["x-qz-alg"] as QuantZenAlgorithm | undefined;
    if (!timestampRaw || !nonceRaw || !algRaw) {
      throw new Error("[ERROR] Missing QuantZen signing headers in signing response.");
    }

    return {
      headers,
      signedPayload,
      metadata: {
        timestamp: Number(timestampRaw),
        nonce: nonceRaw,
        algorithm: algRaw
      }
    };
  }

  async postPayment(
    payload: PaymentPayload,
    algorithm: QuantZenAlgorithm = "hmac-sha256"
  ): Promise<{ ok: boolean; status: number; body: unknown; signing: QuantZenSignOutput }> {
    const signing = await this.sign({
      profile: "payment-v1",
      payload,
      algorithm
    });
    const response = await this.fetchImpl(`${this.baseUrl}/api/payment`, {
      method: "POST",
      headers: signing.headers,
      body: JSON.stringify(signing.signedPayload)
    });

    return {
      ok: response.ok,
      status: response.status,
      body: await response.json().catch(() => ({})),
      signing
    };
  }

  async postNetbankingTransfer(
    payload: NetbankingTransferPayload,
    algorithm: QuantZenAlgorithm
  ): Promise<{ ok: boolean; status: number; body: unknown; signing: QuantZenSignOutput }> {
    const signing = await this.sign({
      profile: "netbanking-transfer-v1",
      payload,
      algorithm
    });

    const response = await this.fetchImpl(`${this.baseUrl}/api/netbanking/transfer`, {
      method: "POST",
      headers: signing.headers,
      body: JSON.stringify(signing.signedPayload)
    });

    return {
      ok: response.ok,
      status: response.status,
      body: await response.json().catch(() => ({})),
      signing
    };
  }

  async postUpiPayment(
    payload: UpiPaymentPayload,
    algorithm: QuantZenAlgorithm
  ): Promise<{ ok: boolean; status: number; body: unknown; signing: QuantZenSignOutput }> {
    const signing = await this.sign({
      profile: "upi-payment-v1",
      payload,
      algorithm
    });

    const response = await this.fetchImpl(`${this.baseUrl}/api/upi/pay`, {
      method: "POST",
      headers: signing.headers,
      body: JSON.stringify(signing.signedPayload)
    });

    return {
      ok: response.ok,
      status: response.status,
      body: await response.json().catch(() => ({})),
      signing
    };
  }

  async postCardCreditPayment(
    payload: CardPaymentPayload,
    algorithm: QuantZenAlgorithm
  ): Promise<{ ok: boolean; status: number; body: unknown; signing: QuantZenSignOutput }> {
    const signing = await this.sign({
      profile: "card-credit-v1",
      payload,
      algorithm
    });

    const response = await this.fetchImpl(`${this.baseUrl}/api/card/credit/pay`, {
      method: "POST",
      headers: signing.headers,
      body: JSON.stringify(signing.signedPayload)
    });

    return {
      ok: response.ok,
      status: response.status,
      body: await response.json().catch(() => ({})),
      signing
    };
  }

  async postCardDebitPayment(
    payload: CardPaymentPayload,
    algorithm: QuantZenAlgorithm
  ): Promise<{ ok: boolean; status: number; body: unknown; signing: QuantZenSignOutput }> {
    const signing = await this.sign({
      profile: "card-debit-v1",
      payload,
      algorithm
    });

    const response = await this.fetchImpl(`${this.baseUrl}/api/card/debit/pay`, {
      method: "POST",
      headers: signing.headers,
      body: JSON.stringify(signing.signedPayload)
    });

    return {
      ok: response.ok,
      status: response.status,
      body: await response.json().catch(() => ({})),
      signing
    };
  }
}
