import { useEffect, useMemo, useState } from "react";
import { fetchEntitlements } from "../api/client";

export function EntitlementsPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    fetchEntitlements()
      .then((response) => setRows(response.entitlements))
      .catch(() => undefined);
  }, []);

  const productColumns = useMemo(() => {
    const products = new Set<string>();
    rows.forEach((row) => {
      const scopes = Array.isArray(row.canApproveProducts) ? (row.canApproveProducts as string[]) : [];
      scopes.forEach((scope) => products.add(scope));
    });
    return Array.from(products).sort();
  }, [rows]);

  return (
    <section className="panel">
      <h2>Entitlements Matrix</h2>
      <table>
        <thead>
          <tr>
            <th>User</th>
            <th>Role</th>
            {productColumns.map((product) => (
              <th key={product}>{product}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const scopes = Array.isArray(row.canApproveProducts) ? (row.canApproveProducts as string[]) : [];
            return (
              <tr key={String(row.userId)}>
                <td>{String(row.userId)}</td>
                <td>{String(row.role)}</td>
                {productColumns.map((product) => (
                  <td key={product}>{scopes.includes(product) || scopes.includes("*") ? "✓" : "-"}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
