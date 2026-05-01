import { useEffect, useState } from "react";
import { fetchConnectors } from "../api/client";
import { Badge, DrawerPanel } from "../components/ui";

export function ConnectorsPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    fetchConnectors()
      .then((response) => setRows(response.connectors))
      .catch(() => undefined);
  }, []);

  return (
    <section className="panel">
      <h2>Connectors</h2>
      <table>
        <thead>
          <tr>
            <th>Connector ID</th>
            <th>Name</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const status = String(row.status ?? "unknown");
            return (
              <tr key={String(row.id)} onClick={() => setSelected(row)}>
                <td>{String(row.id)}</td>
                <td>{String(row.name)}</td>
                <td>
                  <Badge tone={status === "connected" ? "ok" : status === "degraded" ? "warn" : "danger"}>{status}</Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <DrawerPanel open={Boolean(selected)} title="Connector Detail" onClose={() => setSelected(null)}>
        {selected ? <pre>{JSON.stringify(selected, null, 2)}</pre> : null}
      </DrawerPanel>
    </section>
  );
}
