import type { UpiForm } from "../types/transaction";

export type UpiProviderRequest = {
  transactionId: string;
  form: UpiForm;
};

export type UpiProviderResult = {
  ok: boolean;
  providerReference: string;
  providerName: string;
};

export interface PaymentProvider {
  initiateUpiPayment(input: UpiProviderRequest): Promise<UpiProviderResult>;
}

export class MockUpiProvider implements PaymentProvider {
  async initiateUpiPayment(input: UpiProviderRequest): Promise<UpiProviderResult> {
    return {
      ok: true,
      providerName: "mock-upi-provider",
      providerReference: `mock-upi-${input.transactionId.slice(0, 12)}`
    };
  }
}

export const paymentProvider: PaymentProvider = new MockUpiProvider();
