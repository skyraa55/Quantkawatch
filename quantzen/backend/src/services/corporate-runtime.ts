import { ApprovalService } from "./approval-service";
import { InMemoryCorporateStore } from "./in-memory-store";
import { PaymentOrchestrator } from "./payment-orchestrator";
import { PolicyEngine } from "./policy-engine";
import { ReleaseEngine } from "./release-engine";

const corporateStore = new InMemoryCorporateStore();
const corporatePolicyEngine = new PolicyEngine();
const corporateApprovalService = new ApprovalService(corporateStore);
const corporateReleaseEngine = new ReleaseEngine();
const corporatePaymentOrchestrator = new PaymentOrchestrator(
  corporateStore,
  corporatePolicyEngine,
  corporateApprovalService,
  corporateReleaseEngine
);

export const corporateRuntime = {
  store: corporateStore,
  policyEngine: corporatePolicyEngine,
  approvalService: corporateApprovalService,
  releaseEngine: corporateReleaseEngine,
  paymentOrchestrator: corporatePaymentOrchestrator
};
