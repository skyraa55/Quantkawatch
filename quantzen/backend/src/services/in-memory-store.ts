import type {
  ApprovalPolicy,
  ApprovalTask,
  Beneficiary,
  PaymentInstruction,
  PaymentProduct,
  ReleaseRule
} from "../domain/models";

export type EntitlementEntry = {
  userId: string;
  role: "maker" | "checker" | "releaser" | "admin";
  canApproveProducts: string[];
};

export class InMemoryCorporateStore {
  payments = new Map<string, PaymentInstruction>();
  approvals = new Map<string, ApprovalTask>();
  products = new Map<string, PaymentProduct>();
  approvalPolicies = new Map<string, ApprovalPolicy>();
  releaseRules = new Map<string, ReleaseRule>();
  beneficiaries = new Map<string, Beneficiary>();
  entitlements: EntitlementEntry[] = [];
  connectors = [
    { id: "core-banking", name: "Core Banking", status: "connected" },
    { id: "ledger", name: "Liquidity Ledger", status: "connected" },
    { id: "swift-sim", name: "Swift Simulator", status: "degraded" }
  ];

  constructor() {
    const products: PaymentProduct[] = [
      {
        id: "netbanking",
        name: "Netbanking Corporate Transfer",
        category: "NETBANKING",
        riskTier: "MEDIUM",
        requiresDualApproval: true,
        requiresEnhancedSigning: true
      },
      {
        id: "upi",
        name: "UPI Business Disbursement",
        category: "UPI",
        riskTier: "LOW",
        requiresDualApproval: false,
        requiresEnhancedSigning: false
      },
      {
        id: "card_credit",
        name: "Corporate Credit Card Settlement",
        category: "CARD",
        riskTier: "HIGH",
        requiresDualApproval: true,
        requiresEnhancedSigning: true
      },
      {
        id: "card_debit",
        name: "Corporate Debit Card Settlement",
        category: "CARD",
        riskTier: "MEDIUM",
        requiresDualApproval: true,
        requiresEnhancedSigning: true
      }
    ];
    products.forEach((product) => this.products.set(product.id, product));

    const policies: ApprovalPolicy[] = [
      {
        id: "policy_netbanking",
        productId: "netbanking",
        thresholds: [
          { maxAmount: 50000, quorum: 1 },
          { minAmount: 50000, quorum: 2 }
        ],
        quorum: 2,
        timeWindow: { startHour: 8, endHour: 20, timezone: "Asia/Kolkata" },
        stepUpRules: [{ amountOver: 100000, requireStepUp: true }]
      },
      {
        id: "policy_upi",
        productId: "upi",
        thresholds: [{ maxAmount: 100000, quorum: 1 }],
        quorum: 1,
        timeWindow: { startHour: 0, endHour: 23, timezone: "Asia/Kolkata" },
        stepUpRules: [{ amountOver: 20000, requireStepUp: true }]
      },
      {
        id: "policy_card_credit",
        productId: "card_credit",
        thresholds: [
          { maxAmount: 25000, quorum: 1 },
          { minAmount: 25000, quorum: 2 }
        ],
        quorum: 2,
        timeWindow: { startHour: 7, endHour: 22, timezone: "Asia/Kolkata" },
        stepUpRules: [{ amountOver: 25000, requireStepUp: true }]
      },
      {
        id: "policy_card_debit",
        productId: "card_debit",
        thresholds: [
          { maxAmount: 25000, quorum: 1 },
          { minAmount: 25000, quorum: 2 }
        ],
        quorum: 2,
        timeWindow: { startHour: 7, endHour: 22, timezone: "Asia/Kolkata" },
        stepUpRules: [{ amountOver: 50000, requireStepUp: true }]
      }
    ];
    policies.forEach((policy) => this.approvalPolicies.set(policy.id, policy));

    const releaseRules: ReleaseRule[] = [
      {
        id: "release_netbanking",
        productId: "netbanking",
        requiresApproval: true,
        requiresPQC: true,
        cutoffWindow: { startHour: 8, endHour: 20, timezone: "Asia/Kolkata" },
        conditions: [{ field: "amount", operator: ">", value: 0 }]
      },
      {
        id: "release_upi",
        productId: "upi",
        requiresApproval: false,
        requiresPQC: false,
        cutoffWindow: { startHour: 0, endHour: 23, timezone: "Asia/Kolkata" },
        conditions: [{ field: "amount", operator: ">", value: 0 }]
      },
      {
        id: "release_card_credit",
        productId: "card_credit",
        requiresApproval: true,
        requiresPQC: true,
        cutoffWindow: { startHour: 7, endHour: 22, timezone: "Asia/Kolkata" },
        conditions: [{ field: "amount", operator: ">", value: 0 }]
      },
      {
        id: "release_card_debit",
        productId: "card_debit",
        requiresApproval: true,
        requiresPQC: true,
        cutoffWindow: { startHour: 7, endHour: 22, timezone: "Asia/Kolkata" },
        conditions: [{ field: "amount", operator: ">", value: 0 }]
      }
    ];
    releaseRules.forEach((rule) => this.releaseRules.set(rule.id, rule));

    const beneficiaries: Beneficiary[] = [
      {
        id: "BEN-001",
        name: "Acme Supplies LLP",
        accountDetails: { accountNumber: "10293847566", ifsc: "QZEN0001029", upiId: "acme@upi" },
        riskFlag: "LOW",
        firstUse: false
      },
      {
        id: "BEN-002",
        name: "Zenith Telecom",
        accountDetails: { accountNumber: "44556677123", ifsc: "QZEN0002020", upiId: "zenith@upi" },
        riskFlag: "MEDIUM",
        firstUse: true
      }
    ];
    beneficiaries.forEach((beneficiary) => this.beneficiaries.set(beneficiary.id, beneficiary));

    this.entitlements = [
      { userId: "CUS-001", role: "maker", canApproveProducts: [] },
      { userId: "CHK-001", role: "checker", canApproveProducts: ["netbanking", "card_credit", "card_debit"] },
      { userId: "CHK-002", role: "checker", canApproveProducts: ["upi", "netbanking"] },
      { userId: "OPS-001", role: "releaser", canApproveProducts: ["*"] }
    ];
  }
}
