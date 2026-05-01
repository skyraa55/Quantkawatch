import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { createPayment, fetchLookups } from "../../services/corporateBankingService";
import { getUserContext } from "../../services/userContext";
import type { Beneficiary, PaymentProduct } from "../../types/corporate";

export function CreatePaymentPage() {
  const user = getUserContext();
  const [products, setProducts] = useState<PaymentProduct[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [status, setStatus] = useState("");
  const [form, setForm] = useState({
    entityId: user.entityId,
    accountId: "ACC-001",
    beneficiaryId: "",
    amount: 12000,
    currency: "INR",
    productType: ""
  });

  useEffect(() => {
    fetchLookups()
      .then((response) => {
        if (!response.ok) return;
        setProducts(response.body.products);
        setBeneficiaries(response.body.beneficiaries);
        setForm((current) => ({
          ...current,
          productType: response.body.products[0]?.id ?? current.productType,
          beneficiaryId: response.body.beneficiaries[0]?.id ?? current.beneficiaryId
        }));
      })
      .catch(() => undefined);
  }, []);

  const selectedProduct = useMemo(() => products.find((item) => item.id === form.productType), [products, form.productType]);
  const requiresApproval = Boolean(selectedProduct?.requiresDualApproval || form.amount >= 50000);
  const protectionLevel = selectedProduct?.requiresEnhancedSigning || form.amount >= 50000 ? "Enhanced Signing Required" : "Protected";
  const cutoffRisk = form.amount > 100000 ? "High" : form.amount > 30000 ? "Medium" : "Low";

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card>
        <CardHeader><CardTitle>Create Payment Instruction</CardTitle></CardHeader>
        <CardContent>
          <form
            className="grid gap-3 md:grid-cols-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const response = await createPayment(form);
              if (response.ok) setStatus(`Instruction ${response.body.payment.id} created as ${response.body.payment.status}`);
              else setStatus(`Create failed (HTTP ${response.status})`);
            }}
          >
            <Field label="Entity">
              <Input value={form.entityId} onChange={(event) => setForm({ ...form, entityId: event.target.value })} />
            </Field>
            <Field label="Debit Account">
              <Input value={form.accountId} onChange={(event) => setForm({ ...form, accountId: event.target.value })} />
            </Field>
            <Field label="Beneficiary">
              <Select value={form.beneficiaryId} onValueChange={(value) => setForm({ ...form, beneficiaryId: value })}>
                <SelectTrigger><SelectValue placeholder="Select beneficiary" /></SelectTrigger>
                <SelectContent>
                  {beneficiaries.map((item) => (
                    <SelectItem key={item.id} value={item.id}>{item.name} ({item.id})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Product">
              <Select value={form.productType} onValueChange={(value) => setForm({ ...form, productType: value })}>
                <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                <SelectContent>
                  {products.map((item) => (
                    <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Amount">
              <Input type="number" value={form.amount} onChange={(event) => setForm({ ...form, amount: Number(event.target.value) })} />
            </Field>
            <Field label="Currency">
              <Input value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value })} />
            </Field>
            <div className="md:col-span-2">
              <Button size="sm" type="submit">Submit Instruction</Button>
            </div>
            {status ? <p className="md:col-span-2 text-sm text-muted-foreground">{status}</p> : null}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Live Workflow Summary</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <Row label="Approval required" value={requiresApproval ? "Yes" : "No"} />
          <Row label="Protection level" value={protectionLevel} />
          <Row label="Cutoff risk" value={cutoffRisk} />
          <Row label="Initiator" value={user.userId} />
          <Row label="Entity" value={form.entityId} />
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );
}
