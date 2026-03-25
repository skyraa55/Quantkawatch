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
          <label>
            Beneficiary Account
            <input value={String((form as Record<string, unknown>).beneficiaryAccount ?? "")} onChange={(event) => onChange("beneficiaryAccount", event.target.value)} required />
          </label>
          <label>
            IFSC
            <input value={String((form as Record<string, unknown>).ifsc ?? "")} onChange={(event) => onChange("ifsc", event.target.value)} required />
          </label>
          <label>
            Amount
            <input type="number" min={1} value={Number((form as Record<string, unknown>).amount ?? 0)} onChange={(event) => onChange("amount", Number(event.target.value))} required />
          </label>
          <label>
            Remarks
            <input value={String((form as Record<string, unknown>).remarks ?? "")} onChange={(event) => onChange("remarks", event.target.value)} required />
          </label>
        </>
      ) : null}

      {config.key === "upi" ? (
        <>
          <label>
            UPI ID
            <input value={String((form as Record<string, unknown>).upiId ?? "")} onChange={(event) => onChange("upiId", event.target.value)} required />
          </label>
          <label>
            Payee Name
            <input value={String((form as Record<string, unknown>).payeeName ?? "")} onChange={(event) => onChange("payeeName", event.target.value)} required />
          </label>
          <label>
            Amount
            <input type="number" min={1} value={Number((form as Record<string, unknown>).amount ?? 0)} onChange={(event) => onChange("amount", Number(event.target.value))} required />
          </label>
          <label>
            Note
            <input value={String((form as Record<string, unknown>).note ?? "")} onChange={(event) => onChange("note", event.target.value)} required />
          </label>
        </>
      ) : null}

      {config.key === "credit-card" || config.key === "debit-card" ? (
        <>
          <label>
            Card Number
            <input value={String((form as Record<string, unknown>).cardNumber ?? "")} onChange={(event) => onChange("cardNumber", event.target.value)} required maxLength={19} />
          </label>
          <label>
            Expiry
            <input placeholder="MM/YY" value={String((form as Record<string, unknown>).expiry ?? "")} onChange={(event) => onChange("expiry", event.target.value)} required />
          </label>
          <label>
            CVV
            <input type="password" value={String((form as Record<string, unknown>).cvv ?? "")} onChange={(event) => onChange("cvv", event.target.value)} required maxLength={4} />
          </label>
          <label>
            Card Holder
            <input value={String((form as Record<string, unknown>).holderName ?? "")} onChange={(event) => onChange("holderName", event.target.value)} required />
          </label>
          <label>
            Amount
            <input type="number" min={1} value={Number((form as Record<string, unknown>).amount ?? 0)} onChange={(event) => onChange("amount", Number(event.target.value))} required />
          </label>
          <label>
            Note
            <input value={String((form as Record<string, unknown>).note ?? "")} onChange={(event) => onChange("note", event.target.value)} required />
          </label>
        </>
      ) : null}

      <button type="submit" disabled={loading}>{loading ? "Authorizing..." : `Pay via ${config.title}`}</button>
    </form>
  );
}
