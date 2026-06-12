import { apiClient } from '../client';

function toActionResult(envelope, fallbackMessage) {
  if (!envelope.success) {
    return { ok: false, message: envelope.error || fallbackMessage };
  }
  return { ok: true, data: envelope.data };
}

export async function loginAdapter(identifier, password) {
  const envelope = await apiClient.post('/api/v1/auth/login', { identifier, password });
  if (envelope.success) {
    return toActionResult(envelope, 'Login failed');
  }

  // Fallback for demo-customer backed password auth to survive compat user-map resets.
  const fallback = await apiClient.post('/api/demo/customers/password-login', { identifier, password });
  return toActionResult(fallback, 'Login failed');
}

export async function registerAdapter(formData) {
  const envelope = await apiClient.post('/api/v1/auth/register', {
    fullName: formData.fullName,
    email: formData.email,
    mobile: formData.mobile,
    password: formData.password,
  });
  return toActionResult(envelope, 'Registration failed');
}

export async function bootstrapAdapter(customerId) {
  const envelope = await apiClient.get(`/api/v1/bootstrap?customerId=${encodeURIComponent(customerId)}`);
  return toActionResult(envelope, 'Failed to load account context');
}

export async function transactionsAdapter(customerId) {
  const envelope = await apiClient.get(`/api/v1/transactions?customerId=${encodeURIComponent(customerId)}`);
  return toActionResult(envelope, 'Failed to load transactions');
}

export async function monitorTransactionsAdapter() {
  const envelope = await apiClient.get('/api/v1/monitor/transactions');
  return toActionResult(envelope, 'Failed to load monitor transactions');
}

export async function monitorReportAdapter() {
  const envelope = await apiClient.get('/api/v1/monitor/report');
  return toActionResult(envelope, 'Failed to load monitor report');
}

export async function transactionDetailAdapter(transactionId) {
  const envelope = await apiClient.get(`/api/v1/transactions/${encodeURIComponent(transactionId)}`);
  return toActionResult(envelope, 'Failed to load transaction detail');
}

export async function receiptAdapter(transactionId) {
  const envelope = await apiClient.get(`/api/v1/receipts/${encodeURIComponent(transactionId)}`);
  return toActionResult(envelope, 'Failed to load receipt');
}

export async function addBeneficiaryAdapter(customerId, beneficiary) {
  const envelope = await apiClient.post('/api/v1/beneficiaries', {
    customerId,
    beneficiary,
  });
  return toActionResult(envelope, 'Failed to add beneficiary');
}

export async function transferAdapter(customerId, transfer) {
  const envelope = await apiClient.post('/api/v1/payments/transfer', {
    customerId,
    recipient: transfer.recipient,
    amount: transfer.amount,
    method: transfer.method,
    remarks: transfer.remarks,
    upiId: transfer.upiId,
    payeeName: transfer.payeeName,
  });
  return toActionResult(envelope, 'Transfer failed');
}

export async function upiStatusAdapter(transactionId) {
  const envelope = await apiClient.get(`/api/upi/status/${encodeURIComponent(transactionId)}`);
  return toActionResult(envelope, 'Failed to fetch UPI status');
}

export async function payBillAdapter(customerId, bill) {
  const envelope = await apiClient.post('/api/v1/bills/pay', {
    customerId,
    billerName: bill.billerName,
    amount: bill.amount,
    category: bill.category,
    dueDate: bill.dueDate,
  });
  return toActionResult(envelope, 'Bill payment failed');
}

export async function payCreditCardAdapter(customerId, amount) {
  const envelope = await apiClient.post('/api/v1/cards/pay', {
    customerId,
    amount,
  });
  return toActionResult(envelope, 'Card payment failed');
}

export async function payDebitCardAdapter(customerId, amount, note = '') {
  const envelope = await apiClient.post('/api/v1/cards/debit/pay', {
    customerId,
    amount,
    note,
  });
  return toActionResult(envelope, 'Debit card payment failed');
}

export async function cardSettingsAdapter(customerId, payload) {
  const envelope = await apiClient.patch('/api/v1/cards/settings', {
    customerId,
    ...payload,
  });
  return toActionResult(envelope, 'Failed to update card settings');
}

export async function updateProfileAdapter(customerId, profile) {
  const envelope = await apiClient.patch('/api/v1/profile', {
    customerId,
    ...profile,
  });
  return toActionResult(envelope, 'Failed to update profile');
}

export async function updateSecurityAdapter(customerId, security) {
  const envelope = await apiClient.patch('/api/v1/security', {
    customerId,
    ...security,
  });
  return toActionResult(envelope, 'Failed to update security preferences');
}

export async function registerDemoCustomerAdapter(payload) {
  const envelope = await apiClient.post('/api/demo/customers/register', payload);
  if (!envelope.success) {
    return { ok: false, message: envelope.error || 'Failed to register demo customer' };
  }
  return { ok: true, data: envelope.data };
}

export async function setDemoCustomerMpinAdapter(customerId, mpin) {
  const envelope = await apiClient.post(`/api/demo/customers/${encodeURIComponent(customerId)}/mpin`, { mpin });
  if (!envelope.success) {
    return { ok: false, message: envelope.error || 'Failed to set MPIN' };
  }
  return { ok: true, data: envelope.data };
}

export async function registerDemoCustomerWithMpinAdapter(payload) {
  const envelope = await apiClient.post('/api/demo/customers/register-with-mpin', payload);
  if (!envelope.success) {
    return { ok: false, message: envelope.error || 'Failed to register demo customer with MPIN' };
  }
  return { ok: true, data: envelope.data };
}

export async function provisionAdapter(payload) {
  const envelope = await apiClient.post('/api/v1/auth/provision', payload);
  return toActionResult(envelope, 'Failed to provision customer session profile');
}

export async function resolveDemoCustomerAdapter(identifier) {
  const envelope = await apiClient.get(`/api/demo/customers/resolve?identifier=${encodeURIComponent(identifier)}`);
  if (!envelope.success) {
    return { ok: false, message: envelope.error || 'Unable to resolve customer' };
  }
  return { ok: true, data: envelope.data };
}

export async function loginWithDemoMpinAdapter(customerId, mpin) {
  const envelope = await apiClient.post(`/api/demo/customers/${encodeURIComponent(customerId)}/login`, { mpin });
  if (!envelope.success) {
    return { ok: false, message: envelope.error || 'MPIN login failed' };
  }
  return { ok: true, data: envelope.data };
}

export async function loginWithDemoMpinIdentifierAdapter(identifier, mpin) {
  const envelope = await apiClient.post('/api/demo/customers/login-by-identifier', { identifier, mpin });
  if (!envelope.success) {
    return { ok: false, code: envelope.code, message: envelope.error || 'MPIN login failed' };
  }
  return { ok: true, data: envelope.data };
}

export async function runGroverMpinAttackAdapter(customerId) {
  const envelope = await apiClient.post(`/api/demo/attack/grover-mpin/${encodeURIComponent(customerId)}`, {});
  if (!envelope.success) {
    return { ok: false, message: envelope.error || 'Unable to run Grover MPIN demo attack' };
  }
  return { ok: true, data: envelope.data };
}

export async function setProtectedDemoCustomerMpinAdapter(customerId, mpin) {
  const envelope = await apiClient.post(`/api/demo/customers/${encodeURIComponent(customerId)}/mpin/protected`, { mpin });
  if (!envelope.success) {
    return { ok: false, message: envelope.error || 'Failed to set protected MPIN' };
  }
  return { ok: true, data: envelope.data };
}

export async function resetProtectedDemoCustomerMpinAdapter(identifier, phone, mpin) {
  const envelope = await apiClient.post('/api/demo/customers/protected-mpin-reset', { identifier, phone, mpin });
  if (!envelope.success) {
    return { ok: false, code: envelope.code, message: envelope.error || 'Failed to reset protected MPIN' };
  }
  return { ok: true, data: envelope.data };
}
