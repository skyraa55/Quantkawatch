import { useEffect, useState } from "react";
import {
  createService,
  fetchAuditReport,
  fetchPolicyDiagnostics,
  fetchServices,
  updateService,
  type ServiceRegistryEntry
} from "../api/client";

const ALGORITHMS: Array<"hmac-sha256" | "rsa" | "ml-dsa" | "hybrid"> = ["hmac-sha256", "rsa", "ml-dsa", "hybrid"];
const HYBRID_COMPONENTS: Array<"hmac-sha256" | "rsa" | "ml-dsa"> = ["hmac-sha256", "rsa", "ml-dsa"];

type ServiceDraft = Omit<ServiceRegistryEntry, "created_at" | "updated_at">;

const blankService: ServiceDraft = {
  service_id: "",
  service_name: "",
  route_prefix: "/api/",
  environment: "local",
  protection_enabled: true,
  pqc_required: false,
  allowed_algorithms: ["hmac-sha256"],
  required_profile: "payment-v1",
  channel_type: "GENERIC",
  policy_id: "default",
  enforcement_mode: "enforce",
  hybrid_required_components: ["hmac-sha256", "ml-dsa"],
  authorization_requirements: {
    require_signed_request: true,
    require_pqc: false,
    require_user_context: true,
    require_session_context: true,
    require_device_context: true,
    require_step_up_for_amount_over: 10000
  }
};

export function ServicesPage() {
  const [environment, setEnvironment] = useState<"local" | "uat" | "prod">("local");
  const [services, setServices] = useState<ServiceRegistryEntry[]>([]);
  const [createDraft, setCreateDraft] = useState<ServiceDraft>(blankService);
  const [editDraft, setEditDraft] = useState<ServiceDraft | null>(null);
  const [status, setStatus] = useState("");
  const [usageByService, setUsageByService] = useState<Record<string, number>>({});
  const [policyDiagnostics, setPolicyDiagnostics] = useState<{
    missing_policy_ids: string[];
    mismatched_policy_channels: Array<{ service_id: string; channel_type: string; policy_id: string; policy_channel: string }>;
    missing_controls: string[];
  }>({
    missing_policy_ids: [],
    mismatched_policy_channels: [],
    missing_controls: []
  });

  async function refresh() {
    const [serviceResponse, reportResponse, diagnosticsResponse] = await Promise.all([
      fetchServices(environment),
      fetchAuditReport(),
      fetchPolicyDiagnostics()
    ]);
    setServices(serviceResponse.services);
    setUsageByService(reportResponse.byService ?? {});
    setPolicyDiagnostics(diagnosticsResponse);
  }

  useEffect(() => {
    void refresh();
  }, [environment]);

  function toggleAlgorithm(
    selected: string[],
    algorithm: "hmac-sha256" | "rsa" | "ml-dsa" | "hybrid"
  ) {
    if (selected.includes(algorithm)) {
      return selected.filter((value) => value !== algorithm);
    }
    return [...selected, algorithm];
  }

  function toggleHybridComponent(
    selected: Array<"hmac-sha256" | "rsa" | "ml-dsa">,
    algorithm: "hmac-sha256" | "rsa" | "ml-dsa"
  ) {
    if (selected.includes(algorithm)) {
      return selected.filter((value) => value !== algorithm);
    }
    return [...selected, algorithm];
  }

  async function create() {
    try {
      await createService(createDraft);
      setStatus("Service created.");
      setCreateDraft(blankService);
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to create service");
    }
  }

  async function saveEdit() {
    if (!editDraft) {
      return;
    }

    try {
      await updateService(editDraft.service_id, {
        service_name: editDraft.service_name,
        route_prefix: editDraft.route_prefix,
        required_profile: editDraft.required_profile,
        channel_type: editDraft.channel_type,
        policy_id: editDraft.policy_id,
        protection_enabled: editDraft.protection_enabled,
        pqc_required: editDraft.pqc_required,
        allowed_algorithms: editDraft.allowed_algorithms,
        enforcement_mode: editDraft.enforcement_mode,
        hybrid_required_components: editDraft.hybrid_required_components,
        authorization_requirements: editDraft.authorization_requirements
      });
      setStatus(`Service ${editDraft.service_name} updated.`);
      setEditDraft(null);
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to update service");
    }
  }

  function ServiceForm({
    draft,
    setDraft,
    submitLabel,
    onSubmit
  }: {
    draft: ServiceDraft;
    setDraft: (next: ServiceDraft) => void;
    submitLabel: string;
    onSubmit: () => void;
  }) {
    return (
      <div className="service-form">
        <div className="row">
          <input
            placeholder="service_id"
            value={draft.service_id}
            onChange={(event) => setDraft({ ...draft, service_id: event.target.value })}
          />
          <input
            placeholder="service_name"
            value={draft.service_name}
            onChange={(event) => setDraft({ ...draft, service_name: event.target.value })}
          />
        </div>

        <div className="row">
          <input
            placeholder="route_prefix"
            value={draft.route_prefix}
            onChange={(event) => setDraft({ ...draft, route_prefix: event.target.value })}
          />
          <input
            placeholder="required_profile"
            value={draft.required_profile}
            onChange={(event) => setDraft({ ...draft, required_profile: event.target.value })}
          />
          <select
            value={draft.channel_type}
            onChange={(event) =>
              setDraft({
                ...draft,
                channel_type: event.target.value as ServiceDraft["channel_type"]
              })
            }
          >
            <option value="GENERIC">GENERIC</option>
            <option value="NETBANKING">NETBANKING</option>
            <option value="UPI">UPI</option>
            <option value="CARD_CREDIT">CARD_CREDIT</option>
            <option value="CARD_DEBIT">CARD_DEBIT</option>
          </select>
          <input
            placeholder="policy_id"
            value={draft.policy_id}
            onChange={(event) => setDraft({ ...draft, policy_id: event.target.value })}
          />
        </div>

        <div className="row">
          <label>Environment</label>
          <select
            value={draft.environment}
            onChange={(event) => setDraft({ ...draft, environment: event.target.value as "local" | "uat" | "prod" })}
          >
            <option value="local">local</option>
            <option value="uat">uat</option>
            <option value="prod">prod</option>
          </select>

          <label>Enforcement</label>
          <select
            value={draft.enforcement_mode}
            onChange={(event) =>
              setDraft({ ...draft, enforcement_mode: event.target.value as "enforce" | "monitor" | "disabled" })
            }
          >
            <option value="enforce">enforce</option>
            <option value="monitor">monitor</option>
            <option value="disabled">disabled</option>
          </select>

          <label>
            <input
              type="checkbox"
              checked={draft.protection_enabled}
              onChange={(event) => setDraft({ ...draft, protection_enabled: event.target.checked })}
            />
            Protection Enabled
          </label>

          <label>
            <input
              type="checkbox"
              checked={draft.pqc_required}
              onChange={(event) => setDraft({ ...draft, pqc_required: event.target.checked })}
            />
            Require PQC
          </label>
        </div>

        <div className="row alg-row">
          <span>Allowed Algorithms</span>
          {ALGORITHMS.map((algorithm) => (
            <label key={algorithm}>
              <input
                type="checkbox"
                checked={draft.allowed_algorithms.includes(algorithm)}
                onChange={() =>
                  setDraft({
                    ...draft,
                    allowed_algorithms: toggleAlgorithm(draft.allowed_algorithms, algorithm)
                  })
                }
              />
              {algorithm}
            </label>
          ))}
        </div>

        <div className="row alg-row">
          <span>Hybrid Required Components</span>
          {HYBRID_COMPONENTS.map((algorithm) => (
            <label key={algorithm}>
              <input
                type="checkbox"
                checked={draft.hybrid_required_components.includes(algorithm)}
                onChange={() =>
                  setDraft({
                    ...draft,
                    hybrid_required_components: toggleHybridComponent(draft.hybrid_required_components, algorithm)
                  })
                }
              />
              {algorithm}
            </label>
          ))}
        </div>

        <div className="row alg-row">
          <span>Authorization Requirements</span>
          <label>
            <input
              type="checkbox"
              checked={draft.authorization_requirements.require_user_context}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  authorization_requirements: {
                    ...draft.authorization_requirements,
                    require_user_context: event.target.checked
                  }
                })
              }
            />
            user context
          </label>
          <label>
            <input
              type="checkbox"
              checked={draft.authorization_requirements.require_session_context}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  authorization_requirements: {
                    ...draft.authorization_requirements,
                    require_session_context: event.target.checked
                  }
                })
              }
            />
            session context
          </label>
          <label>
            <input
              type="checkbox"
              checked={draft.authorization_requirements.require_device_context}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  authorization_requirements: {
                    ...draft.authorization_requirements,
                    require_device_context: event.target.checked
                  }
                })
              }
            />
            device context
          </label>
          <label>
            Step-up threshold
            <input
              type="number"
              min={0}
              value={draft.authorization_requirements.require_step_up_for_amount_over ?? 0}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  authorization_requirements: {
                    ...draft.authorization_requirements,
                    require_step_up_for_amount_over: Number(event.target.value) || undefined
                  }
                })
              }
            />
          </label>
        </div>

        <div className="row">
          <button onClick={onSubmit}>{submitLabel}</button>
        </div>
      </div>
    );
  }

  return (
    <section>
      <h3>Service Registry</h3>
      {policyDiagnostics.missing_policy_ids.length > 0 ? (
        <p className="status-error">Missing policy IDs: {policyDiagnostics.missing_policy_ids.join(", ")}</p>
      ) : null}
      {policyDiagnostics.mismatched_policy_channels.length > 0 ? (
        <p className="status-error">Policy channel mismatches detected. Review Policy Editor diagnostics.</p>
      ) : null}
      <div className="row">
        <label>Environment:</label>
        <select value={environment} onChange={(event) => setEnvironment(event.target.value as "local" | "uat" | "prod")}>
          <option value="local">local</option>
          <option value="uat">uat</option>
          <option value="prod">prod</option>
        </select>
      </div>

      <table>
        <thead>
          <tr>
            <th>Service</th>
            <th>Route</th>
            <th>Algorithms</th>
            <th>Hybrid Components</th>
            <th>Profile</th>
            <th>Channel</th>
            <th>PQC</th>
            <th>Authorization</th>
            <th>Mode</th>
            <th>Protected</th>
            <th>Usage</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {services.map((service) => (
            <tr key={service.service_id}>
              <td>{service.service_name}</td>
              <td>{service.route_prefix}</td>
              <td>{service.allowed_algorithms.join(", ")}</td>
              <td>{service.hybrid_required_components.join(", ")}</td>
              <td>{service.required_profile}</td>
              <td>{service.channel_type}</td>
              <td>{service.pqc_required ? "required" : "optional"}</td>
              <td>
                u:{service.authorization_requirements.require_user_context ? "Y" : "N"} s:
                {service.authorization_requirements.require_session_context ? "Y" : "N"} d:
                {service.authorization_requirements.require_device_context ? "Y" : "N"} step-up:
                {service.authorization_requirements.require_step_up_for_amount_over ?? "-"}
              </td>
              <td>{service.enforcement_mode}</td>
              <td>{service.protection_enabled ? "enabled" : "disabled"}</td>
              <td>{usageByService[service.service_id] ?? 0}</td>
              <td>
                <button
                  onClick={() =>
                    setEditDraft({
                      service_id: service.service_id,
                      service_name: service.service_name,
                      route_prefix: service.route_prefix,
                      environment: service.environment,
                      protection_enabled: service.protection_enabled,
                      pqc_required: service.pqc_required,
                      allowed_algorithms: service.allowed_algorithms as Array<
                        "hmac-sha256" | "rsa" | "ml-dsa" | "hybrid"
                      >,
                      required_profile: service.required_profile,
                      channel_type: service.channel_type,
                      policy_id: service.policy_id,
                      enforcement_mode: service.enforcement_mode,
                      hybrid_required_components: service.hybrid_required_components,
                      authorization_requirements: service.authorization_requirements
                    })
                  }
                >
                  Configure
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Create Service</h3>
      <ServiceForm
        draft={createDraft}
        setDraft={(next) => setCreateDraft(next)}
        submitLabel="Create Service"
        onSubmit={() => void create()}
      />

      {editDraft ? (
        <>
          <h3>Edit Service: {editDraft.service_name || editDraft.service_id}</h3>
          <ServiceForm
            draft={editDraft}
            setDraft={(next) => setEditDraft(next)}
            submitLabel="Save Service Changes"
            onSubmit={() => void saveEdit()}
          />
          <div className="row">
            <button onClick={() => setEditDraft(null)}>Cancel Edit</button>
          </div>
        </>
      ) : null}

      {status ? <p>{status}</p> : null}
    </section>
  );
}
