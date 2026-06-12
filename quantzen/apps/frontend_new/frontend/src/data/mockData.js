// FAKEBANK Simulator seed data.
// Everything is local and intentionally static so the UI can feel real without live APIs.

export const DEMO_CREDENTIALS = {
  customerId: 'FB-2024-00042',
  email: 'demo@fakebank.com',
  password: 'Demo@1234',
  otp: '123456',
};

export const DEMO_USER = {
  customerId: DEMO_CREDENTIALS.customerId,
  fullName: 'Ayush Raj',
  email: DEMO_CREDENTIALS.email,
  mobile: '9876543210',
  balance: 125000.0,
  accountNumber: '278102345612',
  branch: 'FAKEBANK Digital Branch',
  lastLoginAt: new Date().toISOString(),
};

export const DEMO_CREDIT_CARD = {
  outstanding: 18500.0,
  minDue: 1850.0,
  limit: 150000.0,
  dailyLimit: 50000.0,
  frozen: false,
  cardNumber: '**** **** **** 4291',
  fullCardNumber: '5412 7534 9801 4291',
  cvv: '•••',
  cardHolder: 'AYUSH RAJ',
  expiryDate: '08/28',
  network: 'World Elite',
};

export const DEMO_SECURITY = {
  twoFactorEnabled: true,
  passwordUpdatedAt: '2026-03-14T10:10:00.000Z',
};

export const DEMO_DEVICES = [
  {
    id: 'device-1',
    name: 'MacBook Pro',
    location: 'Bengaluru, IN',
    lastActiveAt: new Date().toISOString(),
    trusted: true,
  },
  {
    id: 'device-2',
    name: 'iPhone 15',
    location: 'Bengaluru, IN',
    lastActiveAt: '2026-04-07T18:20:00.000Z',
    trusted: true,
  },
  {
    id: 'device-3',
    name: 'Chrome on Windows',
    location: 'Pune, IN',
    lastActiveAt: '2026-04-04T08:55:00.000Z',
    trusted: false,
  },
];

export const DEMO_BENEFICIARIES = [
  {
    id: 'ben-1',
    name: 'Priya Kapoor',
    bank: 'HDFC Bank',
    accountNo: '****3821',
    ifsc: 'HDFC0001234',
    upiId: 'priya@okhdfc',
  },
  {
    id: 'ben-2',
    name: 'Arjun Mehta',
    bank: 'ICICI Bank',
    accountNo: '****7742',
    ifsc: 'ICIC0005678',
    upiId: 'arjun@okicici',
  },
  {
    id: 'ben-3',
    name: 'Sneha Verma',
    bank: 'SBI',
    accountNo: '****1209',
    ifsc: 'SBIN0009012',
    upiId: 'sneha@oksbi',
  },
  {
    id: 'ben-4',
    name: 'Karan Joshi',
    bank: 'Axis Bank',
    accountNo: '****5530',
    ifsc: 'UTIB0003456',
    upiId: 'karan@ybl',
  },
  {
    id: 'ben-5',
    name: 'Meena Pillai',
    bank: 'Kotak Mahindra',
    accountNo: '****8817',
    ifsc: 'KKBK0007890',
    upiId: 'meena@kotak',
  },
];

export const DEMO_BILLERS = [
  { id: 'bill-1', name: 'BESCOM Power', category: 'Electricity', dueDate: '2026-04-14', amount: 2860.0 },
  { id: 'bill-2', name: 'Jio Postpaid', category: 'Mobile', dueDate: '2026-04-11', amount: 799.0 },
];

const now = new Date();
const daysAgo = (d) => new Date(now.getTime() - d * 86_400_000).toISOString();

export const DEMO_TRANSACTIONS = [
  {
    reference: 'TXN-FB-00019',
    type: 'FUND_TRANSFER',
    beneficiary: 'Priya Kapoor',
    amount: 5000.0,
    method: 'IMPS',
    status: 'SUCCESS',
    createdAt: daysAgo(0),
    remarks: 'Rent payment',
  },
  {
    reference: 'TXN-FB-00018',
    type: 'CC_PAYMENT',
    beneficiary: 'FAKEBANK Platinum Card',
    amount: 3500.0,
    method: 'INTERNAL',
    status: 'SUCCESS',
    createdAt: daysAgo(1),
    remarks: 'Credit card bill',
  },
  {
    reference: 'TXN-FB-00017',
    type: 'FUND_TRANSFER',
    beneficiary: 'Arjun Mehta',
    amount: 12000.0,
    method: 'NEFT',
    status: 'SUCCESS',
    createdAt: daysAgo(3),
    remarks: 'Loan repayment',
  },
  {
    reference: 'TXN-FB-00016',
    type: 'FUND_TRANSFER',
    beneficiary: 'Sneha Verma',
    amount: 800.0,
    method: 'UPI',
    status: 'SUCCESS',
    createdAt: daysAgo(5),
    remarks: 'Birthday gift',
  },
  {
    reference: 'TXN-FB-00015',
    type: 'BILL_PAYMENT',
    beneficiary: 'BESCOM Power',
    amount: 2200.0,
    method: 'BILLPAY',
    status: 'SUCCESS',
    createdAt: daysAgo(7),
    remarks: 'Electricity bill',
  },
  {
    reference: 'TXN-FB-00014',
    type: 'CC_PAYMENT',
    beneficiary: 'FAKEBANK Platinum Card',
    amount: 5000.0,
    method: 'INTERNAL',
    status: 'SUCCESS',
    createdAt: daysAgo(10),
    remarks: 'Partial cc payment',
  },
  {
    reference: 'TXN-FB-00013',
    type: 'FUND_TRANSFER',
    beneficiary: 'Meena Pillai',
    amount: 450.0,
    method: 'UPI',
    status: 'SUCCESS',
    createdAt: daysAgo(12),
    remarks: 'Groceries split',
  },
  {
    reference: 'TXN-FB-00012',
    type: 'FUND_TRANSFER',
    beneficiary: 'Priya Kapoor',
    amount: 15000.0,
    method: 'RTGS',
    status: 'SUCCESS',
    createdAt: daysAgo(15),
    remarks: 'Project payment',
  },
  {
    reference: 'TXN-FB-00011',
    type: 'FUND_TRANSFER',
    beneficiary: 'Arjun Mehta',
    amount: 3000.0,
    method: 'IMPS',
    status: 'SUCCESS',
    createdAt: daysAgo(18),
    remarks: '',
  },
  {
    reference: 'TXN-FB-00010',
    type: 'BILL_PAYMENT',
    beneficiary: 'Jio Postpaid',
    amount: 799.0,
    method: 'BILLPAY',
    status: 'SUCCESS',
    createdAt: daysAgo(22),
    remarks: 'Mobile bill',
  },
];
