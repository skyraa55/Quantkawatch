import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { DataTable } from "../../components/corporate/data-table";
import { fetchCorporateDashboard, fetchPayments } from "../../services/corporateBankingService";
import type { PaymentInstruction } from "../../types/corporate";

export function DashboardPage() {
  const [summary, setSummary] = useState({ pendingApprovals: 0, blockedPayments: 0, highValueTransactions: 0, liquiditySnapshot: 0 });
  const [recentPayments, setRecentPayments] = useState<PaymentInstruction[]>([]);

  useEffect(() => {
    async function load() {
      const [summaryResp, paymentsResp] = await Promise.all([fetchCorporateDashboard(), fetchPayments()]);
      if (summaryResp.ok) setSummary(summaryResp.body.summary);
      if (paymentsResp.ok) setRecentPayments(paymentsResp.body.payments.slice(0, 10));
    }
    void load();
  }, []);

  const columns = useMemo(
    () => [
      { key: "id", header: "ID", render: (p: PaymentInstruction) => p.id.slice(0, 8) },
      { key: "entity", header: "Entity", render: (p: PaymentInstruction) => p.entityId },
      { key: "beneficiary", header: "Beneficiary", render: (p: PaymentInstruction) => p.beneficiaryId },
      { key: "amount", header: "Amount", render: (p: PaymentInstruction) => `${p.currency} ${p.amount.toLocaleString("en-IN")}` },
      { key: "status", header: "Status", render: (p: PaymentInstruction) => p.status },
      { key: "approval", header: "Approval", render: (p: PaymentInstruction) => p.approvalState },
      { key: "release", header: "Release", render: (p: PaymentInstruction) => p.releaseState }
    ],
    []
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Pending approvals" value={String(summary.pendingApprovals)} />
        <KpiCard title="Blocked payments" value={String(summary.blockedPayments)} />
        <KpiCard title="High-value transactions" value={String(summary.highValueTransactions)} />
        <KpiCard title="Liquidity snapshot" value={`INR ${summary.liquiditySnapshot.toLocaleString("en-IN")}`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Payment Instructions</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} rows={recentPayments} />
        </CardContent>
      </Card>
    </div>
  );
}

function KpiCard({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs uppercase tracking-wide text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}
