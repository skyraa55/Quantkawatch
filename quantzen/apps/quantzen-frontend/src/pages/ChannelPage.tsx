import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Activity, ShieldCheck, ShieldEllipsis, TriangleAlert } from "lucide-react";
import { DeviceInfoPanel } from "../components/DeviceInfoPanel";
import { ErrorDisplay } from "../components/ErrorDisplay";
import { ReceiptViewer } from "../components/ReceiptViewer";
import { SessionInfoPanel } from "../components/SessionInfoPanel";
import { StepUpPrompt } from "../components/StepUpPrompt";
import { SuccessCard } from "../components/SuccessCard";
import { TransactionForm } from "../components/TransactionForm";
import {
  buildChannelPayload,
  fetchUpiStatus,
  fetchReceipt,
  fetchTransactionDetail,
  initSession,
  issueStepUpToken,
  prepareStepUp,
  submitChannelTransaction
} from "../services/transactionService";
import type { AuditRecord, AuthorizationReceipt, ChannelConfig, ChannelForm, LifecycleStage, StepUpBindingContext } from "../types/transaction";

function baseContext() {
  return {
    userId: "CUS-WEB-001",
    sessionId: `SESS-${Date.now()}`,
    deviceId: "DEVICE-WEB-001",
    tpmKeyId: "tpmk-demo-001",
    tpmAttestation: "local-demo-software-emulated",
    stepUpToken: ""
  };
}

function initialForm(config: ChannelConfig): ChannelForm {
  if (config.key === "netbanking") {
    return {
      ...baseContext(),
      beneficiaryAccount: "PAYEE-889",
      ifsc: "QZEN0001001",
      amount: 4300,
      remarks: "Rent"
    };
  }
  if (config.key === "upi") {
    return {
      ...baseContext(),
      upiId: "merchant@qz",
      payeeName: "Merchant Demo",
      amount: 1200,
      note: "Food payment"
    };
  }
  return {
    ...baseContext(),
    cardNumber: "4111111111111111",
    expiry: "12/29",
    cvv: "123",
    holderName: "Demo User",
    amount: 2200,
    note: "Card transaction"
  };
}

export function ChannelPage({ config }: { config: ChannelConfig }) {
  const [form, setForm] = useState<ChannelForm>(() => initialForm(config));
  const [loading, setLoading] = useState(false);
  const [flowNote, setFlowNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [binding, setBinding] = useState<StepUpBindingContext | null>(null);
  const [detail, setDetail] = useState<AuditRecord | null>(null);
  const [receipt, setReceipt] = useState<AuthorizationReceipt | null>(null);
  const [lifecycle, setLifecycle] = useState<LifecycleStage[]>([]);
  const [lastTransactionId, setLastTransactionId] = useState<string>("");
  const [upiProviderInfo, setUpiProviderInfo] = useState<{
    status: "PENDING" | "SUCCESS" | "FAILED";
    paymentUrl?: string;
    providerName?: string;
    providerReference?: string;
  } | null>(null);

  const blockedReason = useMemo(() => {
    if (error) {
      return error;
    }
    if (detail && !detail.authorization_passed) {
      return detail.reason || detail.rejection_reason || "blocked";
    }
    return null;
  }, [detail, error]);

  const amount = Number((form as Record<string, unknown>).amount ?? 0);
  const riskLevel = amount >= 10000 ? "high" : amount >= 5000 ? "medium" : "low";
  const riskIcon = riskLevel === "high" ? <TriangleAlert size={14} /> : riskLevel === "medium" ? <ShieldEllipsis size={14} /> : <ShieldCheck size={14} />;

  function pushLifecycle(stage: LifecycleStage) {
    setLifecycle((current) => (current.includes(stage) ? current : [...current, stage]));
  }

  function updateField(field: string, value: string | number) {
    setForm((current) => ({ ...current, [field]: value } as ChannelForm));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setFlowNote("");
    setError(null);
    setDetail(null);
    setReceipt(null);
    setUpiProviderInfo(null);
    setLastTransactionId("");
    setLifecycle(["INITIATING", "SIGNING", "VERIFYING"]);

    try {
      let working = { ...form, stepUpToken: "" } as ChannelForm;

      const session = await initSession({
        user_id: String((working as Record<string, unknown>).userId),
        channel: config.sessionChannel,
        device_id: String((working as Record<string, unknown>).deviceId)
      });
      if (!session.ok) {
        throw new Error(`Session init failed (HTTP ${session.status})`);
      }

      working = {
        ...working,
        userId: session.body.session.user_id,
        sessionId: session.body.session.session_id,
        deviceId: session.body.session.device_id,
        tpmKeyId: session.body.device_summary?.tpm_key_id ?? String((working as Record<string, unknown>).tpmKeyId ?? ""),
        tpmAttestation:
          session.body.device_summary?.tpm_attestation ?? String((working as Record<string, unknown>).tpmAttestation ?? "")
      } as ChannelForm;

      const basePayload = buildChannelPayload(config, { ...working, stepUpToken: "" } as ChannelForm);
      const prepared = await prepareStepUp({ config, payload: basePayload });
      if (!prepared.ok) {
        throw new Error(`Step-up prepare failed (HTTP ${prepared.status})`);
      }

      const nextBinding: StepUpBindingContext = {
        timestamp: prepared.body.timestamp,
        nonce: prepared.body.nonce,
        transactionBindingHash: prepared.body.transaction_binding_hash,
        required: prepared.body.step_up_required
      };
      setBinding(nextBinding);

      if (nextBinding.required) {
        const issued = await issueStepUpToken({
          config,
          userId: String((working as Record<string, unknown>).userId),
          binding: nextBinding
        });
        if (!issued.ok) {
          throw new Error(`Step-up issue failed (HTTP ${issued.status})`);
        }
        working = { ...working, stepUpToken: issued.body.token.token } as ChannelForm;
        setFlowNote("Additional authorization completed.");
      } else {
        setFlowNote("Secure context established. Sending transaction.");
      }

      const response = await submitChannelTransaction(config, working, nextBinding);
      const transactionId = String(response.body.transaction_id ?? "");
      setLastTransactionId(transactionId);
      if (config.key === "upi" && response.ok) {
        const upiStatus = String(response.body.status ?? "PENDING").toUpperCase() as "PENDING" | "SUCCESS" | "FAILED";
        const paymentUrl = String(response.body.payment_url ?? "");
        const providerName = String(response.body.provider_name ?? "");
        const providerReference = String(response.body.provider_reference ?? "");
        setUpiProviderInfo({
          status: upiStatus,
          paymentUrl: paymentUrl || undefined,
          providerName: providerName || undefined,
          providerReference: providerReference || undefined
        });
        if (paymentUrl) {
          setFlowNote(`UPI link created. Provider: ${providerName || "provider"}. Open payment URL to complete.`);
        }
      }
      if (!response.ok) {
        pushLifecycle("BLOCKED");
      }
      if (transactionId) {
        const txDetail = await fetchTransactionDetail(transactionId);
        if (txDetail.ok) {
          setDetail(txDetail.body);
          if (txDetail.body.authorization_passed) {
            pushLifecycle("AUTHORIZED");
          }
          if (txDetail.body.lifecycle_state === "EXECUTED") {
            pushLifecycle("EXECUTED");
          }
        }

        const txReceipt = await fetchReceipt(transactionId);
        if (txReceipt.ok) {
          setReceipt(txReceipt.body);
        }
        if (config.key === "upi" && response.ok) {
          for (let attempt = 0; attempt < 6; attempt += 1) {
            const statusResponse = await fetchUpiStatus(transactionId);
            if (!statusResponse.ok) {
              break;
            }
            const status = statusResponse.body.status;
            setUpiProviderInfo((current) => ({
              status,
              paymentUrl: statusResponse.body.payment_url ?? current?.paymentUrl,
              providerName: statusResponse.body.provider_name ?? current?.providerName,
              providerReference: statusResponse.body.provider_reference ?? current?.providerReference
            }));
            if (status === "SUCCESS" || status === "FAILED") {
              if (status === "SUCCESS") {
                setFlowNote("UPI payment completed and synchronized with QuantZen.");
                const refreshedDetail = await fetchTransactionDetail(transactionId);
                if (refreshedDetail.ok) {
                  setDetail(refreshedDetail.body);
                  if (refreshedDetail.body.authorization_passed) {
                    pushLifecycle("AUTHORIZED");
                  }
                  if (refreshedDetail.body.lifecycle_state === "EXECUTED") {
                    pushLifecycle("EXECUTED");
                  }
                }
                const finalReceipt = await fetchReceipt(transactionId);
                if (finalReceipt.ok) {
                  setReceipt(finalReceipt.body);
                }
              } else {
                setError("UPI provider reported transaction failure.");
                pushLifecycle("FAILED");
              }
              break;
            }
            await new Promise((resolve) => setTimeout(resolve, 1500));
          }
        }
      }
      if (!transactionId && response.ok) {
        pushLifecycle("EXECUTED");
      }
      setForm(working);
    } catch (err) {
      pushLifecycle("FAILED");
      setError(err instanceof Error ? err.message : "Transaction failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-grid">
      <motion.section className="panel hero" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24 }}>
        <h2>{config.title}</h2>
        <p>{config.subtitle}</p>
        <div className="transaction-split">
          <div className="form-panel">
            <TransactionForm config={config} form={form} loading={loading} onChange={updateField} onSubmit={submit} />
            {flowNote ? <p className="flow-note">{flowNote}</p> : null}
            {lifecycle.length > 0 ? <p><strong>Lifecycle:</strong> {lifecycle.join(" -> ")}</p> : null}
          </div>
          <aside className="summary-card">
            <h3>Live Transaction Summary</h3>
            <p><strong>Channel:</strong> {config.title}</p>
            <p><strong>Amount:</strong> {amount}</p>
            <p>
              <strong>Risk Level:</strong>{" "}
              <span className={`risk-badge ${riskLevel}`}>
                {riskIcon}
                {riskLevel.toUpperCase()}
              </span>
            </p>
            <p><strong>Policy:</strong> {config.profile}</p>
            <p><strong>Session:</strong> {String((form as Record<string, unknown>).sessionId ?? "-")}</p>
            <p><strong>Txn ID:</strong> {lastTransactionId || "-"}</p>
            {config.key === "upi" && upiProviderInfo ? (
              <>
                <p><strong>Provider:</strong> {upiProviderInfo.providerName ?? "-"}</p>
                <p><strong>Provider Status:</strong> {upiProviderInfo.status}</p>
                {upiProviderInfo.paymentUrl ? (
                  <p>
                    <strong>Payment URL:</strong>{" "}
                    <a href={upiProviderInfo.paymentUrl} target="_blank" rel="noreferrer">
                      Open UPI link
                    </a>
                  </p>
                ) : null}
              </>
            ) : null}
            <div className="risk-meter">
              <Activity size={14} />
              <div className="risk-track">
                <div className={`risk-fill ${riskLevel}`} />
              </div>
            </div>
          </aside>
        </div>
      </motion.section>

      <div className="meta-grid">
        <SessionInfoPanel
          userId={String((form as Record<string, unknown>).userId ?? "")}
          sessionId={String((form as Record<string, unknown>).sessionId ?? "")}
          channel={config.sessionChannel}
        />
        <DeviceInfoPanel
          deviceId={String((form as Record<string, unknown>).deviceId ?? "")}
          tpmKeyId={String((form as Record<string, unknown>).tpmKeyId ?? "")}
          tpmAttestation={String((form as Record<string, unknown>).tpmAttestation ?? "")}
        />
        <StepUpPrompt binding={binding} token={String((form as Record<string, unknown>).stepUpToken ?? "")} />
      </div>

      <SuccessCard detail={detail} />
      <ErrorDisplay message={blockedReason} />
      <ReceiptViewer receipt={receipt} />
    </div>
  );
}
