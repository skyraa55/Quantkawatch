import type { ChannelConfig, ChannelForm } from "../types/transaction";

type Props = {
  config: ChannelConfig;
  form: ChannelForm;
  loading: boolean;
  onChange: (field: string, value: string | number) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
};

export function TransactionForm({ config, form, loading, onChange, onSubmit }: Props) {
  return (
    <form className="form-grid" onSubmit={onSubmit}>
      {config.key === "netbanking" ? (
        <>
          <label className="floating-field">
            <span>Beneficiary Account</span>
            <input value={String((form as Record<string, unknown>).beneficiaryAccount ?? "")} onChange={(event) => onChange("beneficiaryAccount", event.target.value)} required />
          </label>
          <label className="floating-field">
            <span>IFSC</span>
            <input value={String((form as Record<string, unknown>).ifsc ?? "")} onChange={(event) => onChange("ifsc", event.target.value)} required />
          </label>
          <label className="floating-field">
            <span>Amount</span>
            <input type="number" min={1} value={Number((form as Record<string, unknown>).amount ?? 0)} onChange={(event) => onChange("amount", Number(event.target.value))} required />
          </label>
          <label className="floating-field">
            <span>Remarks</span>
            <input value={String((form as Record<string, unknown>).remarks ?? "")} onChange={(event) => onChange("remarks", event.target.value)} required />
          </label>
        </>
      ) : null}

      {config.key === "upi" ? (
        <>
          <label className="floating-field">
            <span>UPI ID</span>
            <input value={String((form as Record<string, unknown>).upiId ?? "")} onChange={(event) => onChange("upiId", event.target.value)} required />
          </label>
          <label className="floating-field">
            <span>Payee Name</span>
            <input value={String((form as Record<string, unknown>).payeeName ?? "")} onChange={(event) => onChange("payeeName", event.target.value)} required />
          </label>
          <label className="floating-field">
            <span>Amount</span>
            <input type="number" min={1} value={Number((form as Record<string, unknown>).amount ?? 0)} onChange={(event) => onChange("amount", Number(event.target.value))} required />
          </label>
          <label className="floating-field">
            <span>Note</span>
            <input value={String((form as Record<string, unknown>).note ?? "")} onChange={(event) => onChange("note", event.target.value)} required />
          </label>
        </>
      ) : null}

      {config.key === "credit-card" || config.key === "debit-card" ? (
        <>
          <label className="floating-field">
            <span>Card Number</span>
            <input
              value={String((form as Record<string, unknown>).cardNumber ?? "")}
              onChange={(event) => onChange("cardNumber", event.target.value)}
              required
              maxLength={19}
              autoComplete="cc-number"
            />
          </label>
          <label className="floating-field">
            <span>Expiry</span>
            <input placeholder="MM/YY" value={String((form as Record<string, unknown>).expiry ?? "")} onChange={(event) => onChange("expiry", event.target.value)} required autoComplete="cc-exp" />
          </label>
          <label className="floating-field">
            <span>CVV</span>
            <input type="password" value={String((form as Record<string, unknown>).cvv ?? "")} onChange={(event) => onChange("cvv", event.target.value)} required maxLength={4} autoComplete="cc-csc" />
          </label>
          <label className="floating-field">
            <span>Card Holder</span>
            <input value={String((form as Record<string, unknown>).holderName ?? "")} onChange={(event) => onChange("holderName", event.target.value)} required />
          </label>
          <label className="floating-field">
            <span>Amount</span>
            <input type="number" min={1} value={Number((form as Record<string, unknown>).amount ?? 0)} onChange={(event) => onChange("amount", Number(event.target.value))} required />
          </label>
          <label className="floating-field">
            <span>Note</span>
            <input value={String((form as Record<string, unknown>).note ?? "")} onChange={(event) => onChange("note", event.target.value)} required />
          </label>
        </>
      ) : null}

      <div className="form-actions">
        <button type="submit" disabled={loading} className="cta-button">
          <span>{loading ? "Authorizing..." : `Pay via ${config.title}`}</span>
        </button>
      </div>
    </form>
  );
}
