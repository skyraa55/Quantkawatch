import { useEffect, useState } from "react";
import { fetchPaymentProducts } from "../api/client";
import { CompactButton, DrawerPanel } from "../components/ui";

export function PaymentProductsPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    fetchPaymentProducts()
      .then((response) => setRows(response.products))
      .catch(() => undefined);
  }, []);

  return (
    <section className="panel">
      <h2>Payment Products</h2>
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Category</th>
            <th>Risk Tier</th>
            <th>Dual Approval</th>
            <th>Enhanced Signing</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={String(row.id)} onClick={() => setSelected(row)}>
              <td>{String(row.id ?? "-")}</td>
              <td>{String(row.name ?? "-")}</td>
              <td>{String(row.category ?? "-")}</td>
              <td>{String(row.riskTier ?? "-")}</td>
              <td>{Boolean(row.requiresDualApproval) ? "Yes" : "No"}</td>
              <td>{Boolean(row.requiresEnhancedSigning) ? "Yes" : "No"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <DrawerPanel open={Boolean(selected)} title="Edit Product" onClose={() => setSelected(null)}>
        {selected ? (
          <div className="service-form">
            <label>Product ID<input value={String(selected.id ?? "")} readOnly /></label>
            <label>Name<input value={String(selected.name ?? "")} readOnly /></label>
            <label>Category<input value={String(selected.category ?? "")} readOnly /></label>
            <label>Risk Tier<input value={String(selected.riskTier ?? "")} readOnly /></label>
            <label>Dual Approval<input value={Boolean(selected.requiresDualApproval) ? "Enabled" : "Disabled"} readOnly /></label>
            <label>Enhanced Signing<input value={Boolean(selected.requiresEnhancedSigning) ? "Enabled" : "Disabled"} readOnly /></label>
            <CompactButton variant="secondary">Request Change Ticket</CompactButton>
          </div>
        ) : null}
      </DrawerPanel>
    </section>
  );
}
