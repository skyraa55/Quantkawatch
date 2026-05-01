import { useEffect, useMemo, useState } from "react";
import { fetchCorporatePolicies } from "../api/client";
import { CompactButton } from "../components/ui";

export function ApprovalPolicyDesignerPage() {
  const [approvalPolicies, setApprovalPolicies] = useState<Array<Record<string, unknown>>>([]);
  const [selectedId, setSelectedId] = useState("");
  const [draftQuorum, setDraftQuorum] = useState("2");
  const [thresholdAmount, setThresholdAmount] = useState("50000");
  const [thresholdQuorum, setThresholdQuorum] = useState("2");

  useEffect(() => {
    fetchCorporatePolicies()
      .then((response) => {
        setApprovalPolicies(response.approvalPolicies);
        setSelectedId(String(response.approvalPolicies[0]?.id ?? ""));
      })
      .catch(() => undefined);
  }, []);

  const selectedPolicy = useMemo(
    () => approvalPolicies.find((policy) => String(policy.id) === selectedId) ?? null,
    [approvalPolicies, selectedId]
  );

  return (
    <section className="panel">
      <h2>Approval Policy Designer</h2>
      <div className="row">
        <label>Policy
          <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
            {approvalPolicies.map((policy) => (
              <option key={String(policy.id)} value={String(policy.id)}>{String(policy.id)} / {String(policy.productId)}</option>
            ))}
          </select>
        </label>
      </div>

      {selectedPolicy ? (
        <div className="service-form">
          <h3>Rule Builder</h3>
          <div className="row">
            <label>Quorum Config
              <input value={draftQuorum} onChange={(event) => setDraftQuorum(event.target.value)} />
            </label>
            <label>Threshold Amount
              <input value={thresholdAmount} onChange={(event) => setThresholdAmount(event.target.value)} />
            </label>
            <label>Threshold Quorum
              <input value={thresholdQuorum} onChange={(event) => setThresholdQuorum(event.target.value)} />
            </label>
            <CompactButton variant="secondary">Preview Rule</CompactButton>
          </div>

          <table>
            <thead>
              <tr>
                <th>Policy ID</th>
                <th>Product</th>
                <th>Configured Quorum</th>
                <th>Time Window</th>
                <th>Step-Up Rules</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{String(selectedPolicy.id)}</td>
                <td>{String(selectedPolicy.productId)}</td>
                <td>{draftQuorum}</td>
                <td>{renderWindow(selectedPolicy.timeWindow)}</td>
                <td>{Array.isArray(selectedPolicy.stepUpRules) ? selectedPolicy.stepUpRules.length : 0}</td>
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
