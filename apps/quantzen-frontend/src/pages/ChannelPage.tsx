import { useMemo, useState } from "react";
import { DeviceInfoPanel } from "../components/DeviceInfoPanel";
import { ErrorDisplay } from "../components/ErrorDisplay";
import { ReceiptViewer } from "../components/ReceiptViewer";
import { SessionInfoPanel } from "../components/SessionInfoPanel";
import { StepUpPrompt } from "../components/StepUpPrompt";
import { SuccessCard } from "../components/SuccessCard";
import { TransactionForm } from "../components/TransactionForm";
import {
  buildChannelPayload,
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

  const blockedReason = useMemo(() => {
    if (error) {
      return error;
    }
    if (detail && !detail.authorization_passed) {
      return detail.reason || detail.rejection_reason || "blocked";
    }
    return null;
  }, [detail, error]);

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
      if (!response.ok) {
        setLifecycle((current) => [...current, "BLOCKED"]);
      }
      if (transactionId) {
        const txDetail = await fetchTransactionDetail(transactionId);
        if (txDetail.ok) {
          setDetail(txDetail.body);
          if (txDetail.body.authorization_passed) {
            setLifecycle((current) => [...current, "AUTHORIZED"]);
          }
          if (txDetail.body.lifecycle_state === "EXECUTED") {
            setLifecycle((current) => [...current, "EXECUTED"]);
          }
        }

        const txReceipt = await fetchReceipt(transactionId);
        if (txReceipt.ok) {
          setReceipt(txReceipt.body);
        }
      }
      if (!transactionId && response.ok) {
        setLifecycle((current) => [...current, "EXECUTED"]);
      }
      setForm(working);
    } catch (err) {
      setLifecycle((current) => [...current, "FAILED"]);
      setError(err instanceof Error ? err.message : "Transaction failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-grid">
      <section className="panel hero">
        <h2>{config.title}</h2>
        <p>{config.subtitle}</p>
        <TransactionForm config={config} form={form} loading={loading} onChange={updateField} onSubmit={submit} />
        {flowNote ? <p className="flow-note">{flowNote}</p> : null}
        {lifecycle.length > 0 ? <p><strong>Lifecycle:</strong> {lifecycle.join(" -> ")}</p> : null}
      </section>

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
