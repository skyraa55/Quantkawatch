import { useEffect, useMemo, useState } from "react";
import type { PolicyConfig, PolicyHistoryEvent } from "../api/client";

type Rule = PolicyConfig["rules"][number];
type PolicyControls = NonNullable<PolicyConfig["controls"]>;
type PolicySetConfig = NonNullable<PolicyConfig["policy_sets"]>[string];

type PolicySetDraft = {
  id: string;
  label: string;
  description: string;
  builtIn: boolean;
  enabled: boolean;
  version: string;
  signatureRequiredForAll: boolean;
  controls: PolicyControls;
  rules: Rule[];
};

const ALL_ALGORITHMS: Array<"hmac-sha256" | "rsa" | "ml-dsa" | "hybrid"> = ["hmac-sha256", "rsa", "ml-dsa", "hybrid"];
const BUILTIN_POLICY_SETS: Array<Pick<PolicySetDraft, "id" | "label" | "description" | "builtIn">> = [
  {
    id: "netbanking",
    label: "Netbanking",
    description: "Policies used by the netbanking service route.",
    builtIn: true
  },
  {
    id: "upi",
    label: "UPI",
    description: "Channel policy set for UPI payments.",
    builtIn: true
  },
  {
    id: "card-credit",
    label: "Credit Card",
    description: "Policy set for credit card payment authorization.",
    builtIn: true
  },
  {
    id: "card-debit",
    label: "Debit Card",
    description: "Policy set for debit card payment authorization.",
    builtIn: true
  }
];

function defaultControlsForSet(id: string): PolicyControls {
  switch (id) {
    case "netbanking":
      return {
        channel: "netbanking",
        required_profile: "netbanking-transfer-v1",
        enforcement_mode: "enforce",
        allowed_algorithms: ["ml-dsa", "hybrid"],
        require_pqc: true,
        require_signed_request: true,
        require_user_context: true,
        require_session_context: true,
        require_device_context: true,
        require_step_up_for_amount_over: 5000
      };
    case "upi":
      return {
        channel: "upi",
        required_profile: "upi-payment-v1",
        enforcement_mode: "enforce",
        allowed_algorithms: ["hmac-sha256", "rsa", "ml-dsa", "hybrid"],
        require_pqc: false,
        require_signed_request: true,
        require_user_context: true,
        require_session_context: true,
        require_device_context: true,
        require_step_up_for_amount_over: 5000
      };
    case "card-credit":
      return {
        channel: "card_credit",
        required_profile: "card-credit-v1",
        enforcement_mode: "enforce",
        allowed_algorithms: ["ml-dsa", "hybrid"],
        require_pqc: true,
        require_signed_request: true,
        require_user_context: true,
        require_session_context: true,
        require_device_context: true,
        require_step_up_for_amount_over: 7500
      };
    case "card-debit":
      return {
        channel: "card_debit",
        required_profile: "card-debit-v1",
        enforcement_mode: "enforce",
        allowed_algorithms: ["hmac-sha256", "rsa", "ml-dsa", "hybrid"],
        require_pqc: false,
        require_signed_request: true,
        require_user_context: true,
        require_session_context: true,
        require_device_context: true,
        require_step_up_for_amount_over: 10000
      };
    default:
      return {
        channel: "generic",
        required_profile: "payment-v1",
        enforcement_mode: "enforce",
        allowed_algorithms: ["hmac-sha256", "rsa", "ml-dsa", "hybrid"],
        require_pqc: false,
        require_signed_request: true,
        require_user_context: true,
        require_session_context: true,
        require_device_context: true,
        require_step_up_for_amount_over: 10000
      };
  }
}

function normalizeControls(controls: PolicyConfig["controls"], defaults?: PolicyControls): PolicyControls {
  const base = defaults ?? defaultControlsForSet("default");
  const safe = controls ?? {};
  const allowed = safe.allowed_algorithms && safe.allowed_algorithms.length > 0 ? [...safe.allowed_algorithms] : base.allowed_algorithms;
  return {
    ...base,
    ...safe,
    allowed_algorithms: allowed
  };
}

function toggleAlgorithm(list: NonNullable<PolicyControls["allowed_algorithms"]>, algorithm: (typeof ALL_ALGORITHMS)[number]) {
  return list.includes(algorithm) ? list.filter((item) => item !== algorithm) : [...list, algorithm];
}

function createDefaultRule(): Rule {
  return {
    id: `rule-${Date.now()}`,
    description: "Amount threshold signature rule",
    condition: {
      field: "amount",
      operator: ">",
      value: 10000
    },
    action: {
      requireSignature: true
    }
  };
}

function cloneRules(rules: Rule[] | undefined): Rule[] {
  return (rules ?? []).map((rule) => ({
    ...rule,
    condition: { ...rule.condition },
    action: { ...rule.action }
  }));
}

function normalizePolicySet(config?: PolicySetConfig, id?: string): PolicySetConfig {
  return {
    version: config?.version ?? "1.0.0",
    signature_required_for_all_transactions: Boolean(config?.signature_required_for_all_transactions),
    controls: normalizeControls(config?.controls, defaultControlsForSet(id ?? "default")),
    rules: cloneRules(config?.rules)
  };
}

function buildDraftFromConfig(
  id: string,
  label: string,
  description: string,
  builtIn: boolean,
  config?: PolicySetConfig
): PolicySetDraft {
  const normalized = normalizePolicySet(config, id);
  return {
    id,
    label,
    description,
    builtIn,
    enabled: Boolean(config),
    version: normalized.version,
    signatureRequiredForAll: Boolean(normalized.signature_required_for_all_transactions),
    controls: normalizeControls(normalized.controls, defaultControlsForSet(id)),
    rules: cloneRules(normalized.rules)
  };
}

function derivePolicySetDrafts(policySets: PolicyConfig["policy_sets"] | undefined): Record<string, PolicySetDraft> {
  const source = policySets ?? {};
  const drafts: Record<string, PolicySetDraft> = {};

  for (const item of BUILTIN_POLICY_SETS) {
    drafts[item.id] = buildDraftFromConfig(item.id, item.label, item.description, item.builtIn, source[item.id]);
  }

  for (const [id, config] of Object.entries(source)) {
    if (drafts[id]) {
      continue;
    }

    drafts[id] = buildDraftFromConfig(id, `Custom: ${id}`, "Custom policy set for service-level assignment.", false, config);
  }

  return drafts;
}

function ControlsForm({
  controls,
  disabled,
  onChange,
  scope
}: {
  controls: PolicyControls;
  disabled?: boolean;
  onChange: (next: PolicyControls) => void;
  scope: "global" | "set";
}) {
  const threshold = Number(controls.require_step_up_for_amount_over ?? 0);
  return (
    <div className="controls-grid">
      <label>
        Channel
        <select
          value={controls.channel ?? "generic"}
          onChange={(event) => onChange({ ...controls, channel: event.target.value as PolicyControls["channel"] })}
          disabled={disabled}
        >
          <option value="generic">generic</option>
          <option value="netbanking">netbanking</option>
          <option value="upi">upi</option>
          <option value="card_credit">card_credit</option>
          <option value="card_debit">card_debit</option>
        </select>
      </label>

      <label>
        Required Profile
        <select
          value={controls.required_profile ?? "payment-v1"}
          onChange={(event) => onChange({ ...controls, required_profile: event.target.value as PolicyControls["required_profile"] })}
          disabled={disabled}
        >
          <option value="payment-v1">payment-v1</option>
          <option value="netbanking-transfer-v1">netbanking-transfer-v1</option>
          <option value="upi-payment-v1">upi-payment-v1</option>
          <option value="card-credit-v1">card-credit-v1</option>
          <option value="card-debit-v1">card-debit-v1</option>
        </select>
      </label>

      <label>
        Enforcement
        <select
          value={controls.enforcement_mode ?? "enforce"}
          onChange={(event) => onChange({ ...controls, enforcement_mode: event.target.value as PolicyControls["enforcement_mode"] })}
          disabled={disabled}
        >
          <option value="enforce">enforce</option>
          <option value="monitor">monitor</option>
          <option value="disabled">disabled</option>
        </select>
      </label>

      <label>
        Step-Up Threshold
        <div className="slider-wrap">
          <input
            type="range"
            min={0}
            max={50000}
            step={500}
            value={threshold}
            onChange={(event) => {
              const value = Number(event.target.value);
              onChange({
                ...controls,
                require_step_up_for_amount_over: Number.isFinite(value) && value > 0 ? value : undefined
              });
            }}
            disabled={disabled}
          />
          <div className="slider-meta">
            <span>Low</span>
            <strong>{threshold || 0}</strong>
            <span>High</span>
          </div>
        </div>
      </label>

      <button
        type="button"
        className={`toggle-chip ${controls.require_pqc ? "on" : ""}`}
        onClick={() => onChange({ ...controls, require_pqc: !controls.require_pqc })}
        disabled={disabled}
        title="Require post-quantum verification for this scope."
      >
        Require PQC
      </button>

      <button
        type="button"
        className={`toggle-chip ${controls.require_signed_request ? "on" : ""}`}
        onClick={() => onChange({ ...controls, require_signed_request: !controls.require_signed_request })}
        disabled={disabled}
        title="Enforce detached signature validation."
      >
        Require Signed Request
      </button>

      <button
        type="button"
        className={`toggle-chip ${controls.require_user_context ? "on" : ""}`}
        onClick={() => onChange({ ...controls, require_user_context: !controls.require_user_context })}
        disabled={disabled}
        title="Bind requests to customer identity context."
      >
        Require User Context
      </button>

      <button
        type="button"
        className={`toggle-chip ${controls.require_session_context ? "on" : ""}`}
        onClick={() => onChange({ ...controls, require_session_context: !controls.require_session_context })}
        disabled={disabled}
        title="Require active server-side session binding."
      >
        Require Session Context
      </button>

      <button
        type="button"
        className={`toggle-chip ${controls.require_device_context ? "on" : ""}`}
        onClick={() => onChange({ ...controls, require_device_context: !controls.require_device_context })}
        disabled={disabled}
        title="Require registered device attestation."
      >
        Require Device Context
      </button>

      <div className="alg-pill-row">
        <span className="subtle">Allowed Algorithms ({scope})</span>
        {ALL_ALGORITHMS.map((algorithm) => (
          <button
            key={algorithm}
            type="button"
            className={`chip-toggle ${controls.allowed_algorithms?.includes(algorithm) ? "on" : ""}`}
            onClick={() =>
              onChange({
                ...controls,
                allowed_algorithms: toggleAlgorithm(controls.allowed_algorithms ?? ALL_ALGORITHMS, algorithm)
              })
            }
            disabled={disabled}
            title={`Enable ${algorithm} validation for this policy scope.`}
          >
            {algorithm}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PolicyEditor({
  policy,
  diagnostics,
  history,
  onSave,
  onRollback
}: {
  policy: PolicyConfig | null;
  diagnostics: {
    missing_policy_ids: string[];
    mismatched_policy_channels: Array<{ service_id: string; channel_type: string; policy_id: string; policy_channel: string }>;
    missing_controls: string[];
  };
  history: PolicyHistoryEvent[];
  onSave: (nextPolicy: PolicyConfig) => Promise<void>;
  onRollback: (historyId: string) => Promise<void>;
}) {
  const [version, setVersion] = useState("1.0.0");
  const [signatureRequiredForAll, setSignatureRequiredForAll] = useState(true);
  const [globalControls, setGlobalControls] = useState<PolicyControls>(defaultControlsForSet("default"));
  const [rules, setRules] = useState<Rule[]>([]);
  const [policySetsDraft, setPolicySetsDraft] = useState<Record<string, PolicySetDraft>>({});
  const [newPolicySetId, setNewPolicySetId] = useState("");
  const [rawDraft, setRawDraft] = useState("");
  const [dirty, setDirty] = useState(false);
  const [showRawEditor, setShowRawEditor] = useState(false);
  const [status, setStatus] = useState("");
  const [rollbackBusyId, setRollbackBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!policy || dirty) {
      return;
    }

    setVersion(policy.version ?? "1.0.0");
    setSignatureRequiredForAll(Boolean(policy.signature_required_for_all_transactions));
    setGlobalControls(normalizeControls(policy.controls, defaultControlsForSet("default")));
    setRules(cloneRules(policy.rules));
    setPolicySetsDraft(derivePolicySetDrafts(policy.policy_sets));
    setRawDraft(JSON.stringify(policy, null, 2));
    setStatus("");
  }, [policy, dirty]);

  const orderedPolicySetIds = useMemo(() => {
    const builtInIds = BUILTIN_POLICY_SETS.map((item) => item.id);
    const customIds = Object.keys(policySetsDraft)
      .filter((id) => !builtInIds.includes(id))
      .sort();
    return [...builtInIds, ...customIds].filter((id) => Boolean(policySetsDraft[id]));
  }, [policySetsDraft]);

  function updateRule(index: number, next: Rule) {
    setRules((current) => current.map((rule, i) => (i === index ? next : rule)));
    setDirty(true);
  }

  function addRule() {
    setRules((current) => [...current, createDefaultRule()]);
    setDirty(true);
  }

  function removeRule(index: number) {
    setRules((current) => current.filter((_, i) => i !== index));
    setDirty(true);
  }

  function updatePolicySet(id: string, updater: (current: PolicySetDraft) => PolicySetDraft) {
    setPolicySetsDraft((current) => {
      const existing = current[id];
      if (!existing) {
        return current;
      }
      return {
        ...current,
        [id]: updater(existing)
      };
    });
    setDirty(true);
  }

  function addPolicySetRule(id: string) {
    updatePolicySet(id, (setDraft) => ({
      ...setDraft,
      rules: [...setDraft.rules, createDefaultRule()]
    }));
  }

  function removePolicySetRule(id: string, index: number) {
    updatePolicySet(id, (setDraft) => ({
      ...setDraft,
      rules: setDraft.rules.filter((_, i) => i !== index)
    }));
  }

  function addCustomPolicySet() {
    const normalizedId = newPolicySetId.trim().toLowerCase();
    if (!normalizedId) {
      setStatus("[ERROR] Enter a policy set id before adding.");
      return;
    }

    if (!/^[a-z0-9-_]+$/.test(normalizedId)) {
      setStatus("[ERROR] Policy set id must use lowercase letters, numbers, dash, or underscore.");
      return;
    }

    if (policySetsDraft[normalizedId]) {
      setStatus(`[ERROR] Policy set '${normalizedId}' already exists.`);
      return;
    }

    setPolicySetsDraft((current) => ({
      ...current,
      [normalizedId]: {
        id: normalizedId,
        label: `Custom: ${normalizedId}`,
        description: "Custom policy set for service-level assignment.",
        builtIn: false,
        enabled: true,
        version: version || "1.0.0",
        signatureRequiredForAll: false,
        controls: defaultControlsForSet("default"),
        rules: []
      }
    }));
    setNewPolicySetId("");
    setDirty(true);
    setStatus("");
  }

  function removeCustomPolicySet(id: string) {
    setPolicySetsDraft((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    setDirty(true);
  }

  function buildPolicySetsPayload(): NonNullable<PolicyConfig["policy_sets"]> {
    return Object.fromEntries(
      Object.values(policySetsDraft)
        .filter((setDraft) => setDraft.enabled)
        .map((setDraft) => [
          setDraft.id,
          {
            version: setDraft.version,
            signature_required_for_all_transactions: setDraft.signatureRequiredForAll,
            controls: { ...setDraft.controls },
            rules: cloneRules(setDraft.rules)
          }
        ])
    );
  }

  function buildPolicyFromForm(): PolicyConfig {
    return {
      version,
      signature_required_for_all_transactions: signatureRequiredForAll,
      controls: { ...globalControls },
      rules: cloneRules(rules),
      policy_sets: buildPolicySetsPayload()
    };
  }

  async function save() {
    try {
      const nextPolicy = showRawEditor ? (JSON.parse(rawDraft) as PolicyConfig) : buildPolicyFromForm();
      await onSave(nextPolicy);

      setVersion(nextPolicy.version ?? version);
      setSignatureRequiredForAll(Boolean(nextPolicy.signature_required_for_all_transactions));
      setGlobalControls(normalizeControls(nextPolicy.controls, defaultControlsForSet("default")));
      setRules(cloneRules(nextPolicy.rules));
      setPolicySetsDraft(derivePolicySetDrafts(nextPolicy.policy_sets));
      setRawDraft(JSON.stringify(nextPolicy, null, 2));
      setDirty(false);
      setStatus("Policy updated successfully.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to update policy.");
    }
  }

  async function rollback(historyId: string) {
    setRollbackBusyId(historyId);
    try {
      await onRollback(historyId);
      setDirty(false);
      setStatus(`Policy rolled back using history entry ${historyId}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to rollback policy.");
    } finally {
      setRollbackBusyId(null);
    }
  }

  return (
    <section>
      <div className="section-card">
        <h3>Policy Diagnostics</h3>
        <p className="subtle">Backend consistency checks between Services and Policies.</p>
        {diagnostics.missing_policy_ids.length === 0 && diagnostics.missing_controls.length === 0 && diagnostics.mismatched_policy_channels.length === 0 ? (
          <p className="status-message">No policy-service drift detected.</p>
        ) : (
          <div className="stack policy-diagnostic-alert">
            {diagnostics.missing_policy_ids.length > 0 ? (
              <p className="status-error">Missing policy ids: {diagnostics.missing_policy_ids.join(", ")}</p>
            ) : null}
            {diagnostics.missing_controls.length > 0 ? (
              <p className="status-error">Policy sets without controls: {diagnostics.missing_controls.join(", ")}</p>
            ) : null}
            {diagnostics.mismatched_policy_channels.length > 0 ? (
              <div>
                <p className="status-error">Channel mismatches:</p>
                <table>
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th>Service Channel</th>
                      <th>Policy ID</th>
                      <th>Policy Channel</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diagnostics.mismatched_policy_channels.map((item) => (
                      <tr key={`${item.service_id}-${item.policy_id}`}>
                        <td>{item.service_id}</td>
                        <td>{item.channel_type}</td>
                        <td>{item.policy_id}</td>
                        <td>{item.policy_channel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="section-card">
        <h3>Global Policy</h3>
        <p className="subtle">Configure the baseline policy applied when no service-specific policy set is selected.</p>
        <div className="row">
          <label htmlFor="policy-version">Version</label>
          <input
            id="policy-version"
            value={version}
            onChange={(event) => {
              setVersion(event.target.value);
              setDirty(true);
            }}
          />
          <label>
            <input
              type="checkbox"
              checked={signatureRequiredForAll}
              onChange={(event) => {
                setSignatureRequiredForAll(event.target.checked);
                setDirty(true);
              }}
            />
            Require signature for all transactions
          </label>
        </div>

        <h4>Global Controls</h4>
        <ControlsForm
          controls={globalControls}
          onChange={(next) => {
            setGlobalControls(next);
            setDirty(true);
          }}
          scope="global"
        />
      </div>

      <div className="section-card">
        <h3>Global Amount Rules</h3>
        <p className="subtle">Rule evaluation is executed by middleware and should mirror production thresholds.</p>
        {rules.length === 0 ? <p className="subtle">No custom rules yet. Add one for threshold-based enforcement.</p> : null}

        <div className="stack">
          {rules.map((rule, index) => (
            <div key={rule.id} className="rule-card">
              <div className="row">
                <label>Rule ID</label>
                <input
                  value={rule.id}
                  onChange={(event) =>
                    updateRule(index, {
                      ...rule,
                      id: event.target.value
                    })
                  }
                />

                <label>Description</label>
                <input
                  value={rule.description}
                  onChange={(event) =>
                    updateRule(index, {
                      ...rule,
                      description: event.target.value
                    })
                  }
                />
              </div>

              <div className="row">
                <label>Operator</label>
                <select
                  value={rule.condition.operator}
                  onChange={(event) =>
                    updateRule(index, {
                      ...rule,
                      condition: {
                        ...rule.condition,
                        operator: event.target.value as Rule["condition"]["operator"]
                      }
                    })
                  }
                >
                  <option value=">">{">"}</option>
                  <option value=">=">{">="}</option>
                  <option value="<">{"<"}</option>
                  <option value="<=">{"<="}</option>
                  <option value="==">{"=="}</option>
                </select>

                <label>Value</label>
                <input
                  type="number"
                  value={rule.condition.value}
                  onChange={(event) =>
                    updateRule(index, {
                      ...rule,
                      condition: {
                        ...rule.condition,
                        value: Number(event.target.value)
                      }
                    })
                  }
                />

                <label>
                  <input
                    type="checkbox"
                    checked={rule.action.requireSignature}
                    onChange={(event) =>
                      updateRule(index, {
                        ...rule,
                        action: {
                          requireSignature: event.target.checked
                        }
                      })
                    }
                  />
                  Require signature
                </label>

                <button onClick={() => removeRule(index)} className="secondary-button">Remove Rule</button>
              </div>
            </div>
          ))}
        </div>

        <div className="row">
          <button onClick={addRule} className="secondary-button">Add Global Amount Rule</button>
        </div>
      </div>

      <div className="section-card">
        <h3>Per-Channel Policy Sets</h3>
        <p className="subtle">Assign these IDs in Services (`policy_id`) so middleware evaluates channel-specific policy controls and rules.</p>

        <div className="policy-grid">
          {orderedPolicySetIds.map((policySetId) => {
            const policySet = policySetsDraft[policySetId];
            if (!policySet) {
              return null;
            }

            return (
              <article key={policySetId} className="policy-set-card">
                <div className="row spread-row">
                  <div>
                    <h4>{policySet.label}</h4>
                    <p className="subtle">{policySet.description}</p>
                    <p className="subtle mono">ID: {policySet.id}</p>
                  </div>
                  <label>
                    <input
                      type="checkbox"
                      checked={policySet.enabled}
                      onChange={(event) =>
                        updatePolicySet(policySet.id, (current) => ({
                          ...current,
                          enabled: event.target.checked
                        }))
                      }
                    />
                    Active
                  </label>
                </div>

                <div className="row">
                  <label>Version</label>
                  <input
                    value={policySet.version}
                    onChange={(event) =>
                      updatePolicySet(policySet.id, (current) => ({
                        ...current,
                        version: event.target.value
                      }))
                    }
                    disabled={!policySet.enabled}
                  />

                  <label>
                    <input
                      type="checkbox"
                      checked={policySet.signatureRequiredForAll}
                      onChange={(event) =>
                        updatePolicySet(policySet.id, (current) => ({
                          ...current,
                          signatureRequiredForAll: event.target.checked
                        }))
                      }
                      disabled={!policySet.enabled}
                    />
                    Require signature for all
                  </label>
                </div>

                <ControlsForm
                  controls={policySet.controls}
                  onChange={(next) =>
                    updatePolicySet(policySet.id, (current) => ({
                      ...current,
                      controls: next
                    }))
                  }
                  disabled={!policySet.enabled}
                  scope="set"
                />

                {policySet.rules.length === 0 ? <p className="subtle">No amount rules in this set.</p> : null}

                <div className="stack">
                  {policySet.rules.map((rule, ruleIndex) => (
                    <div key={rule.id} className="rule-card compact-rule-card">
                      <div className="row">
                        <label>Rule ID</label>
                        <input
                          value={rule.id}
                          onChange={(event) =>
                            updatePolicySet(policySet.id, (current) => ({
                              ...current,
                              rules: current.rules.map((existingRule, existingIndex) =>
                                existingIndex === ruleIndex
                                  ? {
                                      ...existingRule,
                                      id: event.target.value
                                    }
                                  : existingRule
                              )
                            }))
                          }
                          disabled={!policySet.enabled}
                        />

                        <label>Operator</label>
                        <select
                          value={rule.condition.operator}
                          onChange={(event) =>
                            updatePolicySet(policySet.id, (current) => ({
                              ...current,
                              rules: current.rules.map((existingRule, existingIndex) =>
                                existingIndex === ruleIndex
                                  ? {
                                      ...existingRule,
                                      condition: {
                                        ...existingRule.condition,
                                        operator: event.target.value as Rule["condition"]["operator"]
                                      }
                                    }
                                  : existingRule
                              )
                            }))
                          }
                          disabled={!policySet.enabled}
                        >
                          <option value=">">{">"}</option>
                          <option value=">=">{">="}</option>
                          <option value="<">{"<"}</option>
                          <option value="<=">{"<="}</option>
                          <option value="==">{"=="}</option>
                        </select>

                        <label>Value</label>
                        <input
                          type="number"
                          value={rule.condition.value}
                          onChange={(event) =>
                            updatePolicySet(policySet.id, (current) => ({
                              ...current,
                              rules: current.rules.map((existingRule, existingIndex) =>
                                existingIndex === ruleIndex
                                  ? {
                                      ...existingRule,
                                      condition: {
                                        ...existingRule.condition,
                                        value: Number(event.target.value)
                                      }
                                    }
                                  : existingRule
                              )
                            }))
                          }
                          disabled={!policySet.enabled}
                        />

                        <button
                          onClick={() => removePolicySetRule(policySet.id, ruleIndex)}
                          className="secondary-button"
                          disabled={!policySet.enabled}
                        >
                          Remove Rule
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="row">
                  <button
                    onClick={() => addPolicySetRule(policySet.id)}
                    className="secondary-button"
                    disabled={!policySet.enabled}
                  >
                    Add Rule to {policySet.label}
                  </button>
                  {!policySet.builtIn ? (
                    <button onClick={() => removeCustomPolicySet(policySet.id)} className="danger-button">Remove Policy Set</button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>

        <div className="row">
          <input
            placeholder="new-policy-id"
            value={newPolicySetId}
            onChange={(event) => setNewPolicySetId(event.target.value)}
          />
          <button onClick={addCustomPolicySet} className="secondary-button">Add Custom Policy Set</button>
        </div>
      </div>

      <div className="section-card">
        <h3>Policy History</h3>
        <p className="subtle">Operational audit trail with rollback support for snapshot-enabled entries.</p>
        <table>
          <thead>
            <tr>
              <th>Changed</th>
              <th>Actor</th>
              <th>Source</th>
              <th>Environment</th>
              <th>Rollback From</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {history.length === 0 ? (
              <tr>
                <td colSpan={6}>No policy history yet.</td>
              </tr>
            ) : (
              history.slice(0, 20).map((entry) => (
                <tr key={entry.id}>
                  <td>{new Date(entry.changed_at).toLocaleString()}</td>
                  <td>{entry.actor}</td>
                  <td>{entry.source}</td>
                  <td>{entry.environment}</td>
                  <td>{entry.rollback_from_id ?? "-"}</td>
                  <td>
                    <button
                      className="secondary-button"
                      onClick={() => void rollback(entry.id)}
                      disabled={!entry.policy_snapshot || rollbackBusyId === entry.id}
                    >
                      {rollbackBusyId === entry.id ? "Rolling back..." : "Rollback"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="row">
        <button onClick={() => setShowRawEditor((current) => !current)} className="secondary-button">
          {showRawEditor ? "Hide Raw JSON" : "Show Raw JSON"}
        </button>
        <button onClick={() => void save()}>Save Policy JSON</button>
      </div>

      {showRawEditor ? (
        <div className="section-card">
          <h3>Raw Policy JSON</h3>
          <textarea
            value={rawDraft}
            onChange={(event) => {
              setRawDraft(event.target.value);
              setDirty(true);
            }}
            rows={18}
          />
        </div>
      ) : null}

      {status ? <p className={status.startsWith("[ERROR]") ? "status-error" : "status-message"}>{status}</p> : null}
    </section>
  );
}
