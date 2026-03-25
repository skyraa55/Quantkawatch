import { useState } from "react";
import { useSendMoney } from "../hooks/useSendMoney";
import type { SendMoneyForm, StepUpBindingContext } from "../types/transaction";
import { TransactionResult } from "../components/TransactionResult";
import { AuthorizationPanel } from "../components/AuthorizationPanel";
import { initSession, issueStepUpToken, prepareStepUp } from "../services/transactionService";

const initialForm: SendMoneyForm = {
  fromAccount: "PAYER-001",
  toAccount: "PAYEE-889",
  purpose: "Rent",
  amount: 4300,
  securityMode: "secure",
  userId: "CUS-WEB-001",
  sessionId: `SESS-${Date.now()}`,
  deviceId: "DEVICE-WEB-001",
  channel: "netbanking",
  tpmKeyId: "tpmk-demo-001",
  tpmAttestation: "local-demo-software-emulated",
  stepUpToken: ""
};

export function SendMoneyPage() {
  const [form, setForm] = useState<SendMoneyForm>(initialForm);
  const [stepUpContext, setStepUpContext] = useState<StepUpBindingContext | null>(null);
  const [flowNote, setFlowNote] = useState("");
  const { submit, loading, result, detail, receipt, lifecycle, error } = useSendMoney();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFlowNote("");
    let workingForm = { ...form, stepUpToken: "" };

    const session = await initSession({
      user_id: workingForm.userId,
      channel: workingForm.channel,
      device_id: workingForm.deviceId
    });
    if (!session.ok) {
      setFlowNote(`Unable to initialize secure session (HTTP ${session.status}).`);
      return;
    }

    workingForm = {
      ...workingForm,
      sessionId: session.body.session.session_id,
      deviceId: session.body.session.device_id,
      userId: session.body.session.user_id,
      tpmKeyId: session.body.device_summary?.tpm_key_id ?? workingForm.tpmKeyId,
      tpmAttestation: session.body.device_summary?.tpm_attestation ?? workingForm.tpmAttestation
    };

    const prepared = await prepareStepUp({ form: workingForm });
    if (!prepared.ok) {
      setFlowNote(`Unable to prepare authorization context (HTTP ${prepared.status}).`);
      return;
    }

    const binding: StepUpBindingContext = {
      timestamp: prepared.body.timestamp,
      nonce: prepared.body.nonce,
      transactionBindingHash: prepared.body.transaction_binding_hash,
      required: prepared.body.step_up_required
    };

    if (binding.required) {
      const issued = await issueStepUpToken({ form: workingForm, binding });
      if (!issued.ok) {
        setFlowNote(`Step-up authorization failed (HTTP ${issued.status}).`);
        return;
      }
      workingForm = { ...workingForm, stepUpToken: issued.body.token.token };
      setFlowNote("Additional authorization completed for high-value transfer.");
    } else {
      setFlowNote("Secure session established. Sending transfer.");
    }

    setStepUpContext(binding);
    setForm(workingForm);
    submit(workingForm, binding);
  }

  function updateField<K extends keyof SendMoneyForm>(key: K, value: SendMoneyForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === "amount" || key === "toAccount" || key === "fromAccount" || key === "purpose") {
      setStepUpContext(null);
      setFlowNote("");
    }
  }

  return (
    <div className="page-grid">
      <section className="panel">
        <h2>Send Money</h2>
        <form onSubmit={onSubmit} className="form-grid">
          <label>
            Receiver Account
            <input value={form.toAccount} onChange={(event) => updateField("toAccount", event.target.value)} required />
          </label>

          <label>
            Purpose
            <input value={form.purpose} onChange={(event) => updateField("purpose", event.target.value)} required />
          </label>

          <label>
            Amount
            <input
              type="number"
              min={1}
              step="0.01"
              value={form.amount}
              onChange={(event) => updateField("amount", Number(event.target.value))}
              required
            />
          </label>

          <button type="submit" disabled={loading}>Send Money</button>
        </form>

        {loading ? <p className="loading">Verifying transaction integrity...</p> : null}
        {flowNote ? <p>{flowNote}</p> : null}
        <p><strong>Step-Up Required:</strong> {stepUpContext?.required ? "Yes" : "No"}</p>
        {lifecycle.length > 0 ? <p><strong>Lifecycle:</strong> {lifecycle.join(" -> ")}</p> : null}
        {error ? <p className="error">{error}</p> : null}
      </section>

      <TransactionResult result={result} detail={detail} receipt={receipt} />
      <AuthorizationPanel detail={detail} receipt={receipt} />
    </div>
  );
}
