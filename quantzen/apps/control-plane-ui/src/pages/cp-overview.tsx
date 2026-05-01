import { useEffect, useMemo, useState } from "react";
import { fetchCorporateOverview, fetchCorporatePayments } from "../api/client";

export function CorporateOverviewPage() {
  const [summary, setSummary] = useState({
    pendingApprovals: 0,
    blockedPayments: 0,
    highValueTransactions: 0,
    liquiditySnapshot: 0,
    totalPayments: 0
  });
  const [payments, setPayments] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    Promise.all([fetchCorporateOverview(), fetchCorporatePayments()])
      .then(([overview, paymentData]) => {
        setSummary(overview.summary);
        setPayments(paymentData.payments.slice(0, 12));
      })
      .catch(() => undefined);
  }, []);

  const backlog = useMemo(
    () => payments.filter((payment) => String(payment.approvalState ?? "").includes("PENDING") || String(payment.approvalState ?? "").includes("PARTIALLY")).length,
    [payments]
  );

  return (
    <section className="panel">
      <h2>Overview</h2>
      <div className="kpi-grid">
        <article className="kpi-card"><span>Policy Health</span><strong>{summary.blockedPayments === 0 ? "Stable" : "Needs Review"}</strong></article>
        <article className="kpi-card"><span>Blocked Transactions</span><strong>{summary.blockedPayments}</strong></article>
        <article className="kpi-card"><span>Approval Backlog</span><strong>{backlog || summary.pendingApprovals}</strong></article>
        <article className="kpi-card"><span>Liquidity Snapshot</span><strong>INR {summary.liquiditySnapshot.toLocaleString("en-IN")}</strong></article>
      </div>

      <h3>Recent Corporate Transactions</h3>
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Entity</th>
            <th>Product</th>
            <th>Amount</th>
            <th>Status</th>
            <th>Approval</th>
          </tr>
        </thead>
        <tbody>
          {payments.map((payment) => (
            <tr key={String(payment.id)}>
              <td>{String(payment.id).slice(0, 8)}</td>
              <td>{String(payment.entityId ?? "-")}</td>
              <td>{String(payment.productType ?? "-")}</td>
              <td>{String(payment.currency ?? "INR")} {Number(payment.amount ?? 0).toLocaleString("en-IN")}</td>
              <td>{String(payment.status ?? "-")}</td>
              <td>{String(payment.approvalState ?? "-")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
