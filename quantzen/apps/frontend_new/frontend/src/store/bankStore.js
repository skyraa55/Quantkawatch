import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DEMO_USER,
  DEMO_CREDENTIALS,
  DEMO_CREDIT_CARD,
  DEMO_BENEFICIARIES,
  DEMO_TRANSACTIONS,
  DEMO_SECURITY,
  DEMO_DEVICES,
  DEMO_BILLERS,
} from '../data/mockData';
import {
  loginAdapter,
  registerAdapter,
  bootstrapAdapter,
  addBeneficiaryAdapter,
  transferAdapter,
  upiStatusAdapter,
  payBillAdapter,
  payCreditCardAdapter,
  payDebitCardAdapter,
  cardSettingsAdapter,
  updateProfileAdapter,
  updateSecurityAdapter,
  provisionAdapter,
  resolveDemoCustomerAdapter,
} from '../api/adapters/frontendCompat';

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const genRef = () => {
  const ts = Date.now();
  const rand = Array.from({ length: 4 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join('');
  return `TXN${ts}${rand}`;
};

export const delay = (ms = 1500) => new Promise((resolve) => setTimeout(resolve, ms));

const createTransferRecord = ({
  type = 'FUND_TRANSFER',
  beneficiary,
  amount,
  method,
  status = 'SUCCESS',
  remarks = '',
}) => ({
  reference: genRef(),
  type,
  beneficiary,
  amount,
  method,
  status,
  createdAt: new Date().toISOString(),
  remarks,
});

const resolveCustomerId = (state) => state.activeCustomerId || state.user?.customerId || '';
const CUSTOMER_NOT_FOUND_RE = /(USER_NOT_FOUND|provided customerId|profile not found)/i;

const sessionErrorResult = (set, message, fallback) => {
  if (typeof message === 'string' && CUSTOMER_NOT_FOUND_RE.test(message)) {
    set({ isLoggedIn: false, activeCustomerId: null, user: null });
    return { ok: false, message: 'Session expired after backend restart. Please login again.' };
  }
  return { ok: false, message: message || fallback };
};

const applyBootstrapState = (set, state, payload, customerId) => {
  const data = payload || {};
  const userData = data.user || state.user || null;

  set({
    isLoggedIn: true,
    activeCustomerId: customerId,
    user: userData,
    balance: typeof data.balance === 'number' ? data.balance : state.balance,
    beneficiaries: Array.isArray(data.beneficiaries) ? data.beneficiaries : state.beneficiaries,
    transactions: Array.isArray(data.transactions) ? data.transactions : state.transactions,
    creditCard: data.creditCard || state.creditCard,
    security: data.security || state.security,
    devices: Array.isArray(data.devices) ? data.devices : state.devices,
    billers: Array.isArray(data.billers) ? data.billers : state.billers,
  });
};

const useBankStore = create(
  persist(
    (set, get) => ({
      isLoggedIn: false,
      activeCustomerId: null,
      user: null,
      mpin: null,
      balance: DEMO_USER.balance,
      beneficiaries: DEMO_BENEFICIARIES,
      transactions: DEMO_TRANSACTIONS,
      creditCard: DEMO_CREDIT_CARD,
      security: DEMO_SECURITY,
      devices: DEMO_DEVICES,
      billers: DEMO_BILLERS,
      authUsers: [
        {
          customerId: DEMO_USER.customerId,
          email: DEMO_USER.email,
          mobile: DEMO_USER.mobile,
          fullName: DEMO_USER.fullName,
          password: DEMO_CREDENTIALS.password,
        },
      ],

      login: async (identifier, password) => {
        if (!identifier || !password) {
          return { ok: false, message: 'Customer ID and password are required.' };
        }

        const normalizedIdentifier = identifier.trim();
        const loginRes = await loginAdapter(normalizedIdentifier, password.trim());
        if (!loginRes.ok) {
          return { ok: false, message: loginRes.message || 'Invalid customer ID/email or password.' };
        }

        const customerId = loginRes.data?.customerId;
        if (!customerId) {
          return { ok: false, message: 'Login response did not include a customer ID.' };
        }

        let bootstrapRes = await bootstrapAdapter(customerId);
        if (!bootstrapRes.ok) {
          const resolved = await resolveDemoCustomerAdapter(normalizedIdentifier || customerId);
          if (!resolved.ok || !resolved.data?.customer) {
            return { ok: false, message: bootstrapRes.message || 'Unable to load account data after login.' };
          }

          const customer = resolved.data.customer;
          const mobile =
            customer.phone && String(customer.phone).trim()
              ? String(customer.phone).trim()
              : '9000000000';

          const provisionRes = await provisionAdapter({
            customerId: customer.customerId,
            fullName: customer.fullName || 'Demo Customer',
            email: customer.email || `${customer.customerId.toLowerCase()}@demo.local`,
            mobile,
            password: password.trim() || 'Demo@1234',
          });
          if (!provisionRes.ok) {
            return { ok: false, message: provisionRes.message || 'Unable to provision customer profile.' };
          }

          bootstrapRes = await bootstrapAdapter(customer.customerId);
        }

        if (!bootstrapRes.ok) {
          return { ok: false, message: bootstrapRes.message || 'Unable to load account data after login.' };
        }

        applyBootstrapState(set, get(), bootstrapRes.data, customerId);
        return { ok: true };
      },

      register: async (formData) => {
        const registerRes = await registerAdapter(formData);
        if (!registerRes.ok) {
          return { ok: false, message: registerRes.message || 'Registration failed.' };
        }

        const customerId = registerRes.data?.customerId;
        if (!customerId) {
          return { ok: false, message: 'Registration response did not include a customer ID.' };
        }

        const bootstrapRes = await bootstrapAdapter(customerId);
        if (!bootstrapRes.ok) {
          return { ok: false, message: bootstrapRes.message || 'Unable to load account after registration.' };
        }

        applyBootstrapState(set, get(), bootstrapRes.data, customerId);

        set((state) => ({
          authUsers: [
            ...state.authUsers,
            {
              customerId,
              email: formData.email,
              mobile: formData.mobile,
              fullName: formData.fullName,
              password: formData.password,
            },
          ],
        }));

        return { ok: true, data: { customerId } };
      },

      rehydrateSession: async () => {
        const state = get();
        const customerId = resolveCustomerId(state);
        if (!state.isLoggedIn || !customerId) {
          return { ok: true };
        }

        const bootstrapRes = await bootstrapAdapter(customerId);
        if (!bootstrapRes.ok) {
          return sessionErrorResult(set, bootstrapRes.message, 'Unable to refresh account context.');
        }

        applyBootstrapState(set, get(), bootstrapRes.data, customerId);
        return { ok: true };
      },

      loginWithCustomerId: async (customerId, identifier = '') => {
        const targetCustomerId = String(customerId || '').trim();
        if (!targetCustomerId) {
          return { ok: false, message: 'Customer ID is required.' };
        }

        let bootstrapRes = await bootstrapAdapter(targetCustomerId);
        if (!bootstrapRes.ok) {
          const resolved = await resolveDemoCustomerAdapter(identifier || targetCustomerId);
          if (!resolved.ok || !resolved.data?.customer) {
            return { ok: false, message: 'Demo customer not found' };
          }

          const customer = resolved.data.customer;
          const mobile =
            customer.phone && String(customer.phone).trim()
              ? String(customer.phone).trim()
              : '9000000000';

          const provisionRes = await provisionAdapter({
            customerId: customer.customerId,
            fullName: customer.fullName || 'Demo Customer',
            email: customer.email || `${customer.customerId.toLowerCase()}@demo.local`,
            mobile,
            password: 'Demo@1234',
          });
          if (!provisionRes.ok) {
            return { ok: false, message: provisionRes.message || 'Unable to provision customer profile.' };
          }

          bootstrapRes = await bootstrapAdapter(customer.customerId);
          if (!bootstrapRes.ok) {
            return { ok: false, message: bootstrapRes.message || 'Unable to load account data after MPIN login.' };
          }
        }

        applyBootstrapState(set, get(), bootstrapRes.data, targetCustomerId);
        return { ok: true };
      },

      logout: () => set({ isLoggedIn: false, activeCustomerId: null, user: null }),

      // Local simulator-only MPIN (no backend endpoint required)
      setMpin: (pin) => set({ mpin: String(pin || '') }),
      verifyMpin: (pin) => get().mpin === String(pin || ''),

      addBeneficiary: async (beneficiary) => {
        const state = get();
        const customerId = resolveCustomerId(state);
        if (!customerId) {
          return { ok: false, message: 'Please login again before adding a beneficiary.' };
        }

        const response = await addBeneficiaryAdapter(customerId, beneficiary);
        if (!response.ok || !response.data) {
          return sessionErrorResult(set, response.message, 'Unable to add beneficiary.');
        }

        set((prev) => ({
          beneficiaries: [response.data, ...prev.beneficiaries],
        }));

        return { ok: true, data: response.data };
      },

      updateProfile: async (profile) => {
        const state = get();
        const customerId = resolveCustomerId(state);
        if (!customerId) {
          return { ok: false, message: 'Please login again before updating profile.' };
        }

        const response = await updateProfileAdapter(customerId, profile);
        if (!response.ok) {
          return sessionErrorResult(set, response.message, 'Unable to update profile.');
        }

        set((prev) => ({
          user: {
            ...prev.user,
            ...(response.data?.user || profile),
          },
        }));

        return { ok: true };
      },

      updateSecurity: async (partial) => {
        const state = get();
        const customerId = resolveCustomerId(state);
        if (!customerId) {
          return { ok: false, message: 'Please login again before updating security.' };
        }

        const response = await updateSecurityAdapter(customerId, partial);
        if (!response.ok) {
          return sessionErrorResult(set, response.message, 'Unable to update security settings.');
        }

        set((prev) => ({
          security: {
            ...prev.security,
            ...(response.data?.security || partial),
          },
        }));

        return { ok: true };
      },

      toggleCardFreeze: async () => {
        const state = get();
        const customerId = resolveCustomerId(state);
        if (!customerId) {
          return { ok: false, message: 'Please login again before updating card state.' };
        }

        const response = await cardSettingsAdapter(customerId, {
          frozen: !state.creditCard.frozen,
        });
        if (!response.ok) {
          return sessionErrorResult(set, response.message, 'Unable to update card status.');
        }

        const nextCard = response.data?.creditCard || {
          ...state.creditCard,
          frozen: !state.creditCard.frozen,
        };

        set({ creditCard: nextCard });
        return { ok: true, data: { frozen: nextCard.frozen } };
      },

      setCardLimit: async (dailyLimit) => {
        const state = get();
        const customerId = resolveCustomerId(state);
        if (!customerId) {
          return { ok: false, message: 'Please login again before updating card limit.' };
        }

        const response = await cardSettingsAdapter(customerId, { dailyLimit });
        if (!response.ok) {
          return sessionErrorResult(set, response.message, 'Unable to update card limit.');
        }

        set((prev) => ({
          creditCard: response.data?.creditCard || {
            ...prev.creditCard,
            dailyLimit,
          },
        }));

        return { ok: true };
      },

      transfer: async (recipientInput, amount, method, remarks, metadata = {}) => {
        const state = get();
        const customerId = resolveCustomerId(state);
        const { balance, beneficiaries, creditCard } = state;

        if (!customerId) {
          return { ok: false, message: 'Please login again before making a payment.' };
        }

        if (creditCard.frozen && method === 'UPI') {
          return { ok: false, message: 'Payments are temporarily blocked while the card is frozen.' };
        }

        const beneficiaryRecord = beneficiaries.find((item) => item.id === recipientInput);
        const beneficiaryName = beneficiaryRecord?.name || recipientInput?.trim();

        if (!beneficiaryName) return { ok: false, message: 'Recipient details are missing.' };
        if (!amount || amount <= 0) return { ok: false, message: 'Enter a valid amount.' };
        if (amount > balance) return { ok: false, message: 'Insufficient balance.' };

        const response = await transferAdapter(customerId, {
          recipient: beneficiaryName,
          amount,
          method,
          remarks,
          upiId: metadata.upiId,
          payeeName: metadata.payeeName,
        });

        if (!response.ok) {
          return sessionErrorResult(set, response.message, 'Payment failed.');
        }

        const payload = response.data || {};
        const upiStatus = method === 'UPI' && typeof payload.upiStatus === 'string'
          ? payload.upiStatus.toUpperCase()
          : undefined;
        const txnStatus = upiStatus === 'PENDING' || upiStatus === 'FAILED' ? upiStatus : 'SUCCESS';
        const shouldDeductBalance = txnStatus === 'SUCCESS';
        const newTxn = {
          ...createTransferRecord({
            type: metadata.type || 'FUND_TRANSFER',
            beneficiary: payload.beneficiary || beneficiaryName,
            amount,
            method: payload.method || method,
            status: txnStatus,
            remarks: remarks || (txnStatus === 'PENDING' ? 'UPI authorization pending at provider.' : ''),
          }),
          reference: payload.reference || payload.transactionId || genRef(),
          transactionId: payload.transactionId || payload.reference || undefined,
          providerName: payload.providerName || undefined,
          providerReference: payload.providerReference || undefined,
          paymentUrl: payload.paymentUrl || undefined,
        };

        const newBalance = typeof payload.newBalance === 'number'
          ? payload.newBalance
          : shouldDeductBalance
            ? parseFloat((balance - amount).toFixed(2))
            : balance;

        set((prev) => ({
          balance: newBalance,
          transactions: [newTxn, ...prev.transactions],
        }));

        return {
          ok: true,
          data: {
            reference: newTxn.reference,
            beneficiary: payload.beneficiary || beneficiaryName,
            amount,
            method: payload.method || method,
            newBalance,
            remarks: remarks || '',
            upiStatus: upiStatus || undefined,
            transactionId: payload.transactionId || payload.reference || undefined,
            providerName: payload.providerName || undefined,
            providerReference: payload.providerReference || undefined,
            providerPaymentId: payload.providerPaymentId || undefined,
            paymentUrl: payload.paymentUrl || undefined,
          },
        };
      },

      syncUpiStatus: async (reference, transactionId) => {
        const txnId = transactionId || reference;
        if (!txnId) {
          return { ok: false, message: 'Missing UPI transaction id.' };
        }

        const response = await upiStatusAdapter(txnId);
        if (!response.ok || !response.data) {
          return { ok: false, message: response.message || 'Unable to fetch UPI status.' };
        }

        const rawStatus = String(response.data.status || '').toUpperCase();
        const nextStatus = rawStatus === 'PENDING' || rawStatus === 'FAILED' ? rawStatus : 'SUCCESS';

        set((prev) => {
          let debitAmount = 0;
          const updatedTransactions = prev.transactions.map((txn) => {
            const matches = txn.reference === reference || txn.reference === txnId || txn.transactionId === txnId;
            if (!matches) return txn;

            const priorStatus = String(txn.status || '').toUpperCase();
            if (priorStatus !== 'SUCCESS' && nextStatus === 'SUCCESS') {
              debitAmount = txn.amount || 0;
            }

            return {
              ...txn,
              status: nextStatus,
              transactionId: txn.transactionId || txnId,
              providerName: response.data.provider_name || txn.providerName,
              providerReference: response.data.provider_reference || txn.providerReference,
              paymentUrl: response.data.payment_url || txn.paymentUrl,
            };
          });

          const nextBalance = debitAmount > 0 ? parseFloat((prev.balance - debitAmount).toFixed(2)) : prev.balance;
          return {
            transactions: updatedTransactions,
            balance: nextBalance,
          };
        });

        return {
          ok: true,
          data: {
            status: nextStatus,
            transactionId: String(response.data.transaction_id || txnId),
            providerName: response.data.provider_name || undefined,
            providerReference: response.data.provider_reference || undefined,
            providerPaymentId: response.data.provider_payment_id || undefined,
            paymentUrl: response.data.payment_url || undefined,
          },
        };
      },

      payBill: async ({ billerName, amount, category, dueDate }) => {
        const state = get();
        const customerId = resolveCustomerId(state);
        const { balance } = state;

        if (!customerId) {
          return { ok: false, message: 'Please login again before paying a bill.' };
        }
        if (!billerName) return { ok: false, message: 'Select a biller first.' };
        if (!amount || amount <= 0) return { ok: false, message: 'Enter a valid bill amount.' };
        if (amount > balance) return { ok: false, message: 'Insufficient balance.' };

        const response = await payBillAdapter(customerId, { billerName, amount, category, dueDate });
        if (!response.ok) {
          return sessionErrorResult(set, response.message, 'Bill payment failed.');
        }

        const payload = response.data || {};
        const newTxn = {
          ...createTransferRecord({
            type: 'BILL_PAYMENT',
            beneficiary: billerName,
            amount,
            method: 'BILLPAY',
            remarks: `${category} bill due ${dueDate}`,
          }),
          reference: payload.reference || genRef(),
        };

        const newBalance = typeof payload.newBalance === 'number'
          ? payload.newBalance
          : parseFloat((balance - amount).toFixed(2));

        set((prev) => ({
          balance: newBalance,
          transactions: [newTxn, ...prev.transactions],
        }));

        return {
          ok: true,
          data: {
            reference: newTxn.reference,
            beneficiary: billerName,
            amount,
            method: payload.method || newTxn.method,
            newBalance,
          },
        };
      },

      payCreditCard: async (amount) => {
        const state = get();
        const customerId = resolveCustomerId(state);
        const { balance, creditCard } = state;

        if (!customerId) {
          return { ok: false, message: 'Please login again before paying the card bill.' };
        }

        if (amount > creditCard.outstanding) {
          return { ok: false, message: 'Amount cannot exceed outstanding balance.' };
        }
        if (amount > balance) {
          return { ok: false, message: 'Insufficient savings balance.' };
        }

        const response = await payCreditCardAdapter(customerId, amount);
        if (!response.ok) {
          return sessionErrorResult(set, response.message, 'Card payment failed.');
        }

        const payload = response.data || {};
        const ref = payload.reference || genRef();
        const newBalance = typeof payload.newBalance === 'number'
          ? payload.newBalance
          : parseFloat((balance - amount).toFixed(2));
        const newOutstanding = typeof payload.newOutstanding === 'number'
          ? payload.newOutstanding
          : parseFloat(Math.max(0, creditCard.outstanding - amount).toFixed(2));
        const newMinDue = typeof payload.newMinDue === 'number'
          ? payload.newMinDue
          : parseFloat(Math.max(100, newOutstanding * 0.05).toFixed(2));

        const newTxn = {
          reference: ref,
          type: 'CC_PAYMENT',
          beneficiary: 'Fake Bank Platinum Card',
          amount,
          method: 'INTERNAL',
          status: 'SUCCESS',
          createdAt: new Date().toISOString(),
          remarks: 'Credit card payment',
        };

        set((prev) => ({
          balance: newBalance,
          transactions: [newTxn, ...prev.transactions],
          creditCard: {
            ...prev.creditCard,
            outstanding: newOutstanding,
            minDue: newMinDue,
          },
        }));

        return {
          ok: true,
          data: {
            reference: ref,
            paymentAmount: amount,
            newOutstanding,
            newMinDue,
            newBalance,
          },
        };
      },

      payDebitCard: async (amount, note = '') => {
        const state = get();
        const customerId = resolveCustomerId(state);
        const { balance } = state;

        if (!customerId) {
          return { ok: false, message: 'Please login again before paying with debit card.' };
        }
        if (!amount || amount <= 0) {
          return { ok: false, message: 'Enter a valid payment amount.' };
        }
        if (amount > balance) {
          return { ok: false, message: 'Insufficient savings balance.' };
        }

        const response = await payDebitCardAdapter(customerId, amount, note);
        if (!response.ok) {
          return sessionErrorResult(set, response.message, 'Debit card payment failed.');
        }

        const payload = response.data || {};
        const ref = payload.reference || genRef();
        const newBalance = typeof payload.newBalance === 'number'
          ? payload.newBalance
          : parseFloat((balance - amount).toFixed(2));

        const newTxn = {
          reference: ref,
          type: 'DC_PAYMENT',
          beneficiary: 'Fake Bank Debit Card',
          amount,
          method: 'INTERNAL',
          status: 'SUCCESS',
          createdAt: new Date().toISOString(),
          remarks: note || 'Debit card payment',
        };

        set((prev) => ({
          balance: newBalance,
          transactions: [newTxn, ...prev.transactions],
        }));

        return {
          ok: true,
          data: {
            reference: ref,
            paymentAmount: amount,
            newBalance,
          },
        };
      },
    }),
    {
      name: 'fakebank-store',
      partialize: (state) => ({
        isLoggedIn: state.isLoggedIn,
        activeCustomerId: state.activeCustomerId,
        user: state.user,
        mpin: state.mpin,
        balance: state.balance,
        beneficiaries: state.beneficiaries,
        transactions: state.transactions,
        creditCard: state.creditCard,
        security: state.security,
        devices: state.devices,
        authUsers: state.authUsers,
      }),
    }
  )
);

export default useBankStore;
