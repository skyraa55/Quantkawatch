import { useEffect, useMemo, useState } from "react";
import type { PolicyConfig } from "../api/client";

type Rule = PolicyConfig["rules"][number];
type PolicySetConfig = NonNullable<PolicyConfig["policy_sets"]>[string];

type PolicySetDraft = {
  id: string;
  label: string;
  description: string;
  builtIn: boolean;
  enabled: boolean;
  version: string;
  signatureRequiredForAll: boolean;
  rules: Rule[];
};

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

function normalizePolicySet(config?: PolicySetConfig): PolicySetConfig {
  return {
    version: config?.version ?? "1.0.0",
    signature_required_for_all_transactions: Boolean(config?.signature_required_for_all_transactions),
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
  const normalized = normalizePolicySet(config);
  return {
    id,
    label,
    description,
    builtIn,
    enabled: Boolean(config),
    version: normalized.version,
    signatureRequiredForAll: Boolean(normalized.signature_required_for_all_transactions),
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

export function PolicyEditor({
  policy,
  onSave
}: {
  policy: PolicyConfig | null;
  onSave: (nextPolicy: PolicyConfig) => Promise<void>;
}) {
  const [version, setVersion] = useState("1.0.0");
  const [signatureRequiredForAll, setSignatureRequiredForAll] = useState(true);
  const [rules, setRules] = useState<Rule[]>([]);
  const [policySetsDraft, setPolicySetsDraft] = useState<Record<string, PolicySetDraft>>({});
  const [newPolicySetId, setNewPolicySetId] = useState("");
  const [rawDraft, setRawDraft] = useState("");
  const [dirty, setDirty] = useState(false);
  const [showRawEditor, setShowRawEditor] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!policy || dirty) {
      return;
    }

    setVersion(policy.version ?? "1.0.0");
    setSignatureRequiredForAll(Boolean(policy.signature_required_for_all_transactions));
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
            rules: cloneRules(setDraft.rules)
          }
        ])
    );
  }

  function buildPolicyFromForm(): PolicyConfig {
    return {
      version,
      signature_required_for_all_transactions: signatureRequiredForAll,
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
      setRules(cloneRules(nextPolicy.rules));
      setPolicySetsDraft(derivePolicySetDrafts(nextPolicy.policy_sets));
      setRawDraft(JSON.stringify(nextPolicy, null, 2));
      setDirty(false);
      setStatus("Policy updated successfully.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to update policy.");
    }
  }

  return (
    <section>
      <div className="section-card">
        <h3>Global Policy</h3>
        <p className="subtle">Configure the baseline policy that applies when no service-specific policy set is selected.</p>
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
        </div>

        <div className="row">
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
              </div>

              <div className="row">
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
                <label>Field</label>
                <select value={rule.condition.field} disabled>
                  <option value="amount">amount</option>
                </select>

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
              </div>

              <div className="row">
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
                  Require signature when this rule matches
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
        <p className="subtle">
          Assign these IDs in Services (`policy_id`) so middleware evaluates channel-specific policy logic.
        </p>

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
                      </div>

                      <div className="row">
                        <label>Description</label>
                        <input
                          value={rule.description}
                          onChange={(event) =>
                            updatePolicySet(policySet.id, (current) => ({
                              ...current,
                              rules: current.rules.map((existingRule, existingIndex) =>
                                existingIndex === ruleIndex
                                  ? {
                                      ...existingRule,
                                      description: event.target.value
                                    }
                                  : existingRule
                              )
                            }))
                          }
                          disabled={!policySet.enabled}
                        />
                      </div>

                      <div className="row">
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

                        <label>
                          <input
                            type="checkbox"
                            checked={rule.action.requireSignature}
                            onChange={(event) =>
                              updatePolicySet(policySet.id, (current) => ({
                                ...current,
                                rules: current.rules.map((existingRule, existingIndex) =>
                                  existingIndex === ruleIndex
                                    ? {
                                        ...existingRule,
                                        action: {
                                          requireSignature: event.target.checked
                                        }
                                      }
                                    : existingRule
                                )
                              }))
                            }
                            disabled={!policySet.enabled}
                          />
                          Require signature
                        </label>
                      </div>

                      <div className="row">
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
