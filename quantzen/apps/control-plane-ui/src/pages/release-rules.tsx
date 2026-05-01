import { useEffect, useMemo, useState } from "react";
import { fetchReleaseRules } from "../api/client";
import { CompactButton } from "../components/ui";

export function ReleaseRulesPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [selectedId, setSelectedId] = useState("");
  const [conditionField, setConditionField] = useState("amount");
  const [conditionOperator, setConditionOperator] = useState(">=");
  const [conditionValue, setConditionValue] = useState("0");

  useEffect(() => {
    fetchReleaseRules()
      .then((response) => {
        setRows(response.releaseRules);
        setSelectedId(String(response.releaseRules[0]?.id ?? ""));
      })
      .catch(() => undefined);
  }, []);

  const selected = useMemo(() => rows.find((row) => String(row.id) === selectedId) ?? null, [rows, selectedId]);

  return (
    <section className="panel">
      <h2>Release Rules</h2>
      <div className="row">
        <label>Rule
          <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
            {rows.map((rule) => (
              <option key={String(rule.id)} value={String(rule.id)}>{String(rule.id)} / {String(rule.productId)}</option>
            ))}
          </select>
        </label>
      </div>

      {selected ? (
        <div className="service-form">
          <h3>Rule Builder</h3>
          <div className="row">
            <label>Field
              <select value={conditionField} onChange={(event) => setConditionField(event.target.value)}>
                <option value="amount">amount</option>
                <option value="riskTier">riskTier</option>
                <option value="firstUseBeneficiary">firstUseBeneficiary</option>
              </select>
            </label>
            <label>Operator
              <select value={conditionOperator} onChange={(event) => setConditionOperator(event.target.value)}>
                <option value=">">&gt;</option>
                <option value=">=">&gt;=</option>
                <option value="<">&lt;</option>
                <option value="<=">&lt;=</option>
                <option value="==">==</option>
              </select>
            </label>
            <label>Value
              <input value={conditionValue} onChange={(event) => setConditionValue(event.target.value)} />
            </label>
            <CompactButton variant="secondary">Simulate Rule</CompactButton>
          </div>

          <table>
            <thead>
              <tr>
                <th>Rule ID</th>
                <th>Product</th>
                <th>Requires Approval</th>
                <th>Requires Enhanced Signing</th>
                <th>Cutoff Window</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{String(selected.id)}</td>
                <td>{String(selected.productId)}</td>
                <td>{Boolean(selected.requiresApproval) ? "Yes" : "No"}</td>
                <td>{Boolean(selected.requiresPQC) ? "Yes" : "No"}</td>
                <td>{renderWindow(selected.cutoffWindow)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function renderWindow(window: unknown) {
  if (!window || typeof window !== "object") return "-";
  const typed = window as Record<string, unknown>;
  return `${String(typed.startHour)}-${String(typed.endHour)} ${String(typed.timezone)}`;
}
