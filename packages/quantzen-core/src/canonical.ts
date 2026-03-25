import type {
  CanonicalTransactionPayload,
  CardPaymentPayload,
  NetbankingTransferPayload,
  TransactionProfile,
  UpiPaymentPayload
} from "./types";

export function canonicalizePayload(payload: CanonicalTransactionPayload): string {
  // Fixed key order for deterministic serialization across SDK and middleware.
  return JSON.stringify({
    amount: payload.amount,
    beneficiary: payload.beneficiary,
    account: payload.account,
    timestamp: payload.timestamp,
    nonce: payload.nonce,
    user_id: payload.user_id,
    session_id: payload.session_id,
    device_id: payload.device_id,
    channel: payload.channel,
    step_up_token: payload.step_up_token
  });
}

export function canonicalizeNetbankingTransfer(payload: NetbankingTransferPayload): string {
  return JSON.stringify({
    amount: payload.amount,
    currency: payload.currency,
    payer_account: payload.payer_account,
    payee_account: payload.payee_account,
    beneficiary_id: payload.beneficiary_id,
    channel: payload.channel,
    transaction_type: payload.transaction_type,
    customer_id: payload.customer_id,
    session_id: payload.session_id,
    user_id: payload.user_id,
    device_id: payload.device_id,
    step_up_token: payload.step_up_token,
    timestamp: payload.timestamp,
    nonce: payload.nonce
  });
}

export function canonicalizeUpiPayment(payload: UpiPaymentPayload): string {
  return JSON.stringify({
    amount: payload.amount,
    currency: payload.currency,
    upi_id: payload.upi_id,
    payee_name: payload.payee_name,
    note: payload.note,
    channel: payload.channel,
    customer_id: payload.customer_id,
    session_id: payload.session_id,
    user_id: payload.user_id,
    device_id: payload.device_id,
    step_up_token: payload.step_up_token,
    timestamp: payload.timestamp,
    nonce: payload.nonce
  });
}

export function canonicalizeCardPayment(payload: CardPaymentPayload): string {
  return JSON.stringify({
    amount: payload.amount,
    currency: payload.currency,
    card_last4: payload.card_last4,
    card_network: payload.card_network,
    card_holder: payload.card_holder,
    expiry: payload.expiry,
    note: payload.note,
    channel: payload.channel,
    customer_id: payload.customer_id,
    session_id: payload.session_id,
    user_id: payload.user_id,
    device_id: payload.device_id,
    step_up_token: payload.step_up_token,
    timestamp: payload.timestamp,
    nonce: payload.nonce
  });
}

export function canonicalizeByProfile(
  profile: TransactionProfile,
  payload: CanonicalTransactionPayload | NetbankingTransferPayload | UpiPaymentPayload | CardPaymentPayload
): string {
  if (profile === "payment-v1") {
    return canonicalizePayload(payload as CanonicalTransactionPayload);
  }
  if (profile === "netbanking-transfer-v1") {
    return canonicalizeNetbankingTransfer(payload as NetbankingTransferPayload);
  }
  if (profile === "upi-payment-v1") {
    return canonicalizeUpiPayment(payload as UpiPaymentPayload);
  }
  return canonicalizeCardPayment(payload as CardPaymentPayload);
}

function canonicalizePaymentWithProfile(profile: "payment-v1", payment: CanonicalTransactionPayload): string {
  return JSON.stringify({
    profile,
    amount: payment.amount,
    beneficiary: payment.beneficiary,
    account: payment.account,
    timestamp: payment.timestamp,
    nonce: payment.nonce,
    user_id: payment.user_id,
    session_id: payment.session_id,
    device_id: payment.device_id,
    channel: payment.channel,
    step_up_token: payment.step_up_token
  });
}

export function canonicalizeWithProfileContext(
  profile: TransactionProfile,
  payload: CanonicalTransactionPayload | NetbankingTransferPayload | UpiPaymentPayload | CardPaymentPayload
): string {
  if (profile === "payment-v1") {
    return canonicalizePaymentWithProfile(profile, payload as CanonicalTransactionPayload);
  }
  if (profile === "netbanking-transfer-v1") {
    const transfer = payload as NetbankingTransferPayload;
    return JSON.stringify({
      profile,
      amount: transfer.amount,
      currency: transfer.currency,
      payer_account: transfer.payer_account,
      payee_account: transfer.payee_account,
      beneficiary_id: transfer.beneficiary_id,
      channel: transfer.channel,
      transaction_type: transfer.transaction_type,
      customer_id: transfer.customer_id,
      session_id: transfer.session_id,
      user_id: transfer.user_id,
      device_id: transfer.device_id,
      step_up_token: transfer.step_up_token,
      timestamp: transfer.timestamp,
      nonce: transfer.nonce
    });
  }

  if (profile === "upi-payment-v1") {
    const upi = payload as UpiPaymentPayload;
    return JSON.stringify({
      profile,
      amount: upi.amount,
      currency: upi.currency,
      upi_id: upi.upi_id,
      payee_name: upi.payee_name,
      note: upi.note,
      channel: upi.channel,
      customer_id: upi.customer_id,
      session_id: upi.session_id,
      user_id: upi.user_id,
      device_id: upi.device_id,
      step_up_token: upi.step_up_token,
      timestamp: upi.timestamp,
      nonce: upi.nonce
    });
  }

  const card = payload as CardPaymentPayload;
  return JSON.stringify({
    profile,
    amount: card.amount,
    currency: card.currency,
    card_last4: card.card_last4,
    card_network: card.card_network,
    card_holder: card.card_holder,
    expiry: card.expiry,
    note: card.note,
    channel: card.channel,
    customer_id: card.customer_id,
    session_id: card.session_id,
    user_id: card.user_id,
    device_id: card.device_id,
    step_up_token: card.step_up_token,
    timestamp: card.timestamp,
    nonce: card.nonce
  });
}
