import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { DataTable } from "../../components/corporate/data-table";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Drawer, DrawerContent, DrawerHeader } from "../../components/ui/drawer";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { fetchPaymentDetail, fetchPayments, releasePayment } from "../../services/corporateBankingService";
import type { ApprovalTask, PaymentInstruction } from "../../types/corporate";

export function PaymentsListPage() {
  const [rows, setRows] = useState<PaymentInstruction[]>([]);
  const [status, setStatus] = useState("all");
  const [productType, setProductType] = useState("all");
  const [entityId, setEntityId] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ payment: PaymentInstruction; approvals: ApprovalTask[] } | null>(null);

  async function load() {
    const response = await fetchPayments({
      status: status === "all" ? undefined : status,
      productType: productType === "all" ? undefined : productType,
      entityId: entityId || undefined
    });
    if (response.ok) setRows(response.body.payments);
  }

  useEffect(() => {
    void load();
  }, [status, productType, entityId]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    fetchPaymentDetail(selectedId)
      .then((response) => {
        if (response.ok) setDetail(response.body);
      })
      .catch(() => undefined);
  }, [selectedId]);

  const products = useMemo(() => ["all", ...Array.from(new Set(rows.map((row) => row.productType)))], [rows]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Payments List</CardTitle>
          <Button size="sm" asChild>
            <Link to="/create-payment">Create Payment</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 md:grid-cols-4">
            <Input placeholder="Filter by entity" value={entityId} onChange={(event) => setEntityId(event.target.value)} />
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All status</SelectItem>
                <SelectItem value="PENDING_APPROVAL">Pending approval</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="BLOCKED">Blocked</SelectItem>
                <SelectItem value="RELEASED">Released</SelectItem>
              </SelectContent>
            </Select>
            <Select value={productType} onValueChange={setProductType}>
              <SelectTrigger><SelectValue placeholder="Product" /></SelectTrigger>
              <SelectContent>
                {products.map((item) => (
                  <SelectItem key={item} value={item}>{item === "all" ? "All products" : item}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Refresh
            </Button>
          </div>

          <DataTable
            rows={rows}
            onRowClick={(row) => setSelectedId(row.id)}
            columns={[
              { key: "id", header: "ID", render: (row) => row.id.slice(0, 8) },
              { key: "entity", header: "Entity", render: (row) => row.entityId },
              { key: "beneficiary", header: "Beneficiary", render: (row) => row.beneficiaryId },
              { key: "amount", header: "Amount", render: (row) => `${row.currency} ${row.amount.toLocaleString("en-IN")}` },
              { key: "product", header: "Product", render: (row) => row.productType },
              { key: "status", header: "Status", render: (row) => row.status },
              { key: "approval", header: "Approval State", render: (row) => row.approvalState },
              { key: "release", header: "Release State", render: (row) => row.releaseState },
              { key: "protection", header: "Protection", render: (row) => toProtectionLabel(row.protectionState) }
            ]}
          />
        </CardContent>
      </Card>

      <Drawer open={Boolean(selectedId)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DrawerContent>
          <DrawerHeader>
            <h3 className="text-sm font-semibold">Payment Workflow Context</h3>
          </DrawerHeader>
          {!detail ? <p className="text-sm text-muted-foreground">Loading payment details...</p> : null}
          {detail ? (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <span className="text-muted-foreground">Payment ID</span><span>{detail.payment.id}</span>
                <span className="text-muted-foreground">Entity</span><span>{detail.payment.entityId}</span>
                <span className="text-muted-foreground">Approval State</span><span>{detail.payment.approvalState}</span>
                <span className="text-muted-foreground">Release State</span><span>{detail.payment.releaseState}</span>
                <span className="text-muted-foreground">Protection</span><span>{toProtectionLabel(detail.payment.protectionState)}</span>
                <span className="text-muted-foreground">Policy Decision</span>
                <span>
                  <Badge variant={detail.payment.policyEvaluation?.decision === "BLOCK" ? "danger" : "outline"}>
                    {detail.payment.policyEvaluation?.decision ?? "-"}
                  </Badge>
                </span>
              </div>
              <div>
                <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Policy reasons</p>
                <ul className="list-disc space-y-1 pl-4">
                  {(detail.payment.policyEvaluation?.reasons ?? []).map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
              {detail.payment.releaseState === "ELIGIBLE" ? (
                <Button
                  size="sm"
                  onClick={async () => {
                    await releasePayment(detail.payment.id);
                    await load();
                    setSelectedId(detail.payment.id);
                  }}
                >
                  Release Payment
                </Button>
              ) : null}
            </div>
          ) : null}
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function toProtectionLabel(state: PaymentInstruction["protectionState"]) {
  if (state === "ENHANCED_SIGNING_REQUIRED") return "Enhanced Signing Required";
  if (state === "PROTECTED") return "Protected";
  return "Standard";
}
