import { Buffer } from "node:buffer";

export type UpiCreateRequest = {
  transactionId: string;
  amount: number;
  currency: string;
  upiId: string;
  payeeName: string;
  note: string;
  customerId: string;
};

export type UpiProviderCreateResult = {
  providerName: string;
  providerTransactionRef: string;
  providerPaymentId?: string;
  paymentUrl?: string;
  rawStatus: string;
};

export type UpiProviderStatusResult = {
  providerName: string;
  providerTransactionRef: string;
  providerPaymentId?: string;
  rawStatus: string;
};

export interface UpiProvider {
  createPayment(input: UpiCreateRequest): Promise<UpiProviderCreateResult>;
  fetchStatus(input: { providerPaymentId?: string; providerTransactionRef: string }): Promise<UpiProviderStatusResult>;
}

export function mapProviderStatusToInternal(rawStatus: string): "PENDING" | "SUCCESS" | "FAILED" {
  const normalized = rawStatus.trim().toLowerCase();
  if (normalized === "paid" || normalized === "captured" || normalized === "processed" || normalized === "success") {
    return "SUCCESS";
  }
  if (normalized === "failed" || normalized === "cancelled" || normalized === "expired") {
    return "FAILED";
  }
  return "PENDING";
}

export class MockUpiProvider implements UpiProvider {
  constructor(
    private readonly options: {
      paymentBaseUrl?: string;
    } = {}
  ) {}

  private get paymentBaseUrl(): string {
    return (this.options.paymentBaseUrl ?? "http://localhost:4010").replace(/\/+$/, "");
  }

  async createPayment(input: UpiCreateRequest): Promise<UpiProviderCreateResult> {
    return {
      providerName: "mock-upi-provider",
      providerTransactionRef: `mock-upi-${input.transactionId.slice(0, 12)}`,
      providerPaymentId: `mock-link-${input.transactionId.slice(0, 8)}`,
      paymentUrl: `${this.paymentBaseUrl}/api/upi/mock/${encodeURIComponent(input.transactionId)}`,
      rawStatus: "pending"
    };
  }

  async fetchStatus(input: { providerPaymentId?: string; providerTransactionRef: string }): Promise<UpiProviderStatusResult> {
    return {
      providerName: "mock-upi-provider",
      providerTransactionRef: input.providerTransactionRef,
      providerPaymentId: input.providerPaymentId,
      rawStatus: "pending"
    };
  }
}

export class RazorpayPaymentLinksProvider implements UpiProvider {
  constructor(
    private readonly config: {
      baseUrl: string;
      keyId: string;
      keySecret: string;
      fetchImpl?: typeof fetch;
    }
  ) {}

  private get fetcher() {
    return this.config.fetchImpl ?? fetch;
  }

  private authHeader() {
    const token = Buffer.from(`${this.config.keyId}:${this.config.keySecret}`).toString("base64");
    return `Basic ${token}`;
  }

  async createPayment(input: UpiCreateRequest): Promise<UpiProviderCreateResult> {
    const amountPaise = Math.round(input.amount * 100);
    const response = await this.fetcher(`${this.config.baseUrl.replace(/\/$/, "")}/payment_links`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: this.authHeader()
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: input.currency,
        description: `UPI transaction for ${input.payeeName}`,
        customer: {
          name: input.payeeName,
          email: `${input.customerId.toLowerCase()}@quantzen.local`
        },
        notify: {
          sms: false,
          email: false
        },
        reminder_enable: false,
        notes: {
          quantzen_txn_id: input.transactionId,
          upi_id: input.upiId,
          note: input.note
        }
      })
    });

    const body = (await response.json().catch(() => ({}))) as {
      id?: string;
      short_url?: string;
      status?: string;
      error?: { code?: string; description?: string };
    };
    if (!response.ok) {
      const details = body.error?.description ?? `${response.status}`;
      throw new Error(`razorpay_create_failed:${details}`);
    }
    if (!body.id) {
      throw new Error("razorpay_create_failed:missing_payment_link_id");
    }

    return {
      providerName: "razorpay",
      providerTransactionRef: body.id,
      providerPaymentId: body.id,
      paymentUrl: body.short_url,
      rawStatus: body.status ?? "created"
    };
  }

  async fetchStatus(input: { providerPaymentId?: string; providerTransactionRef: string }): Promise<UpiProviderStatusResult> {
    const paymentLinkId = input.providerPaymentId ?? input.providerTransactionRef;
    const response = await this.fetcher(`${this.config.baseUrl.replace(/\/$/, "")}/payment_links/${paymentLinkId}`, {
      method: "GET",
      headers: {
        authorization: this.authHeader()
      }
    });
    const body = (await response.json().catch(() => ({}))) as { id?: string; status?: string; error?: { description?: string } };
    if (!response.ok) {
      const details = body.error?.description ?? `${response.status}`;
      throw new Error(`razorpay_status_failed:${details}`);
    }

    return {
      providerName: "razorpay",
      providerTransactionRef: body.id ?? input.providerTransactionRef,
      providerPaymentId: paymentLinkId,
      rawStatus: body.status ?? "created"
    };
  }
}
