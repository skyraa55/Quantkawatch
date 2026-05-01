import { useEffect, useMemo, useState } from "react";
import { fetchCorporatePayments } from "../api/client";
import { DrawerPanel } from "../components/ui";

type TimelineRow = {
  id: string;
  paymentId: string;
  at: string;
  stage: string;
  actor: string;
  note: string;
};

export function AuditTimelinePage() {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<TimelineRow[]>([]);
  const [selected, setSelected] = useState<TimelineRow | null>(null);

  useEffect(() => {
    fetchCorporatePayments()
      .then((response) => {
        const flattened: TimelineRow[] = [];
        response.payments.forEach((payment) => {
          const paymentId = String(payment.id ?? "");
          const timeline = Array.isArray(payment.timeline) ? (payment.timeline as Array<Record<string, unknown>>) : [];
          timeline.forEach((event, idx) => {
            flattened.push({
              id: `${paymentId}-${idx}`,
              paymentId,
              at: String(event.at ?? "-"),
              stage: String(event.stage ?? "-"),
              actor: String(event.by ?? "-"),
              note: String(event.note ?? "-")
            });
          });
        });
        setRows(flattened.sort((a, b) => (a.at < b.at ? 1 : -1)));
      })
      .catch(() => undefined);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      row.paymentId.toLowerCase().includes(q) ||
      row.stage.toLowerCase().includes(q) ||
      row.actor.toLowerCase().includes(q) ||
      row.note.toLowerCase().includes(q)
    );
  }, [rows, query]);

  return (
    <section className="panel">
      <h2>Audit Timeline</h2>
      <div className="row">
        <input placeholder="Search payment, stage, actor, note" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <table>
        <thead>
          <tr>
            <th>At</th>
            <th>Payment ID</th>
            <th>Stage</th>
            <th>Actor</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((row) => (
            <tr key={row.id} onClick={() => setSelected(row)}>
              <td>{row.at}</td>
              <td>{row.paymentId.slice(0, 8)}</td>
              <td>{row.stage}</td>
              <td>{row.actor}</td>
              <td>{row.note}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <DrawerPanel open={Boolean(selected)} title="Event Detail" onClose={() => setSelected(null)}>
        {selected ? <pre>{JSON.stringify(selected, null, 2)}</pre> : null}
      </DrawerPanel>
    </section>
  );
}
