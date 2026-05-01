import { useEffect, useMemo, useState } from "react";
import {
  fetchPolicyConfig,
  fetchPolicyDiagnostics,
  fetchPolicyHistory,
  rollbackPolicyConfig,
  updatePolicyConfig,
  type PolicyConfig,
  type PolicyHistoryEvent
} from "../api/controlPlane";

type Rule = PolicyConfig["rules"][number];
type PolicyControls = NonNullable<PolicyConfig["controls"]>;
type PolicySetConfig = NonNullable<NonNullable<PolicyConfig["policy_sets"]>[string]>;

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
  { id: "netbanking", label: "Netbanking", description: "Policies used by netbanking transfers.", builtIn: true },
  { id: "upi", label: "UPI", description: "Channel policy set for UPI payments.", builtIn: true },
  { id: "card-credit", label: "Credit Card", description: "Policy set for credit card payment authorization.", builtIn: true },
  { id: "card-debit", label: "Debit Card", description: "Policy set for debit card payment authorization.", builtIn: true }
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

function toggleAlgorithm(list: NonNullable<PolicyControls["allowed_algorithms"]>, algorithm: (typeof ALL_ALGORITHMS)[number]) {
  return list.includes(algorithm) ? list.filter((item) => item !== algorithm) : [...list, algorithm];
}

function cloneRules(rules: Rule[] | undefined): Rule[] {
  return (rules ?? []).map((rule) => ({
    ...rule,
    condition: { ...rule.condition },
    action: { ...rule.action }
  }));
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

function normalizePolicySet(config?: PolicySetConfig, id?: string): PolicySetConfig {
  return {
    version: config?.version ?? "1.0.0",
    signature_required_for_all_transactions: Boolean(config?.signature_required_for_all_transactions),
    controls: normalizeControls(config?.controls, defaultControlsForSet(id ?? "default")),
    rules: cloneRules(config?.rules)
  };
}

function normalizePolicySetId(value: string): string {
  return value.trim().toLowerCase();
}

function buildDraftFromConfig(id: string, label: string, description: string, builtIn: boolean, config?: PolicySetConfig): PolicySetDraft {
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
    if (drafts[id]) continue;
    drafts[id] = buildDraftFromConfig(id, `Custom: ${id}`, "Custom policy set for service-level assignment.", false, config);
  }

  return drafts;
}

function createDefaultRule(): Rule {
  return {
    id: `rule-${Date.now()}`,
    description: "Amount threshold signature rule",
    condition: { field: "amount", operator: ">", value: 10000 },
    action: { requireSignature: true }
  };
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
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
      <label className="text-xs font-semibold text-slate-600">
        Channel
        <select
          value={controls.channel ?? "generic"}
          onChange={(event) => onChange({ ...controls, channel: event.target.value as PolicyControls["channel"] })}
          disabled={disabled}
          className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-xs"
        >
          <option value="generic">generic</option>
          <option value="netbanking">netbanking</option>
          <option value="upi">upi</option>
          <option value="card_credit">card_credit</option>
          <option value="card_debit">card_debit</option>
        </select>
      </label>

      <label className="text-xs font-semibold text-slate-600">
        Required Profile
        <select
          value={controls.required_profile ?? "payment-v1"}
          onChange={(event) => onChange({ ...controls, required_profile: event.target.value as PolicyControls["required_profile"] })}
          disabled={disabled}
          className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-xs"
        >
          <option value="payment-v1">payment-v1</option>
          <option value="netbanking-transfer-v1">netbanking-transfer-v1</option>
          <option value="upi-payment-v1">upi-payment-v1</option>
          <option value="card-credit-v1">card-credit-v1</option>
          <option value="card-debit-v1">card-debit-v1</option>
        </select>
      </label>

      <label className="text-xs font-semibold text-slate-600">
        Enforcement
        <select
          value={controls.enforcement_mode ?? "enforce"}
          onChange={(event) => onChange({ ...controls, enforcement_mode: event.target.value as PolicyControls["enforcement_mode"] })}
          disabled={disabled}
          className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-xs"
        >
          <option value="enforce">enforce</option>
          <option value="monitor">monitor</option>
          <option value="disabled">disabled</option>
        </select>
      </label>

      <label className="text-xs font-semibold text-slate-600">
        Step-Up Threshold
        <input
          type="number"
          min={0}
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
          className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-xs"
        />
      </label>

      <div className="md:col-span-2 lg:col-span-4 flex flex-wrap gap-2 mt-1">
        <ToggleChip text="Require PQC" enabled={Boolean(controls.require_pqc)} onClick={() => onChange({ ...controls, require_pqc: !controls.require_pqc })} disabled={disabled} />
        <ToggleChip text="Require Signed Request" enabled={Boolean(controls.require_signed_request)} onClick={() => onChange({ ...controls, require_signed_request: !controls.require_signed_request })} disabled={disabled} />
        <ToggleChip text="Require User Context" enabled={Boolean(controls.require_user_context)} onClick={() => onChange({ ...controls, require_user_context: !controls.require_user_context })} disabled={disabled} />
        <ToggleChip text="Require Session Context" enabled={Boolean(controls.require_session_context)} onClick={() => onChange({ ...controls, require_session_context: !controls.require_session_context })} disabled={disabled} />
        <ToggleChip text="Require Device Context" enabled={Boolean(controls.require_device_context)} onClick={() => onChange({ ...controls, require_device_context: !controls.require_device_context })} disabled={disabled} />
      </div>

      <div className="md:col-span-2 lg:col-span-4 mt-1">
        <p className="text-[11px] uppercase tracking-wider text-slate-500 mb-2">Allowed Algorithms ({scope})</p>
        <div className="flex flex-wrap gap-2">
          {ALL_ALGORITHMS.map((algorithm) => (
            <button
              key={algorithm}
              type="button"
              className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                controls.allowed_algorithms?.includes(algorithm)
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
              onClick={() => onChange({ ...controls, allowed_algorithms: toggleAlgorithm(controls.allowed_algorithms ?? ALL_ALGORITHMS, algorithm) })}
              disabled={disabled}
            >
              {algorithm}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ToggleChip({ text, enabled, onClick, disabled }: { text: string; enabled: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${enabled ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-white text-slate-600 border-slate-200"}`}
    >
      {text}
    </button>
  );
}

export default function SecurityPoliciesPage() {
  const [version, setVersion] = useState("1.0.0");
  const [signatureRequiredForAll, setSignatureRequiredForAll] = useState(true);
  const [globalControls, setGlobalControls] = useState<PolicyControls>(defaultControlsForSet("default"));
  const [rules, setRules] = useState<Rule[]>([]);
  const [policySetsDraft, setPolicySetsDraft] = useState<Record<string, PolicySetDraft>>({});
  const [newPolicySetId, setNewPolicySetId] = useState("");
  const [rawDraft, setRawDraft] = useState("{}");
  const [showRawEditor, setShowRawEditor] = useState(false);
  const [diagnostics, setDiagnostics] = useState<{
    missing_policy_ids: string[];
    mismatched_policy_channels: Array<{ service_id: string; channel_type: string; policy_id: string; policy_channel: string }>;
    missing_controls: string[];
  }>({ missing_policy_ids: [], mismatched_policy_channels: [], missing_controls: [] });
  const [history, setHistory] = useState<PolicyHistoryEvent[]>([]);
  const [status, setStatus] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rollbackBusyId, setRollbackBusyId] = useState<string | null>(null);

  async function load() {
    try {
      const [cfg, hist, diag] = await Promise.all([fetchPolicyConfig(), fetchPolicyHistory(), fetchPolicyDiagnostics()]);
      setVersion(cfg.version ?? "1.0.0");
      setSignatureRequiredForAll(Boolean(cfg.signature_required_for_all_transactions));
      setGlobalControls(normalizeControls(cfg.controls, defaultControlsForSet("default")));
      setRules(cloneRules(cfg.rules));
      setPolicySetsDraft(derivePolicySetDrafts(cfg.policy_sets));
      setRawDraft(JSON.stringify(cfg, null, 2));
      setHistory(hist.history ?? []);
      setDiagnostics(diag);
      setDirty(false);
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load policies");
    }
  }

  useEffect(() => {
    void load();
  }, []);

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
      if (!existing) return current;
      return { ...current, [id]: updater(existing) };
    });
    setDirty(true);
  }

  function addPolicySetRule(id: string) {
    updatePolicySet(id, (setDraft) => ({ ...setDraft, rules: [...setDraft.rules, createDefaultRule()] }));
  }

  function removePolicySetRule(id: string, index: number) {
    updatePolicySet(id, (setDraft) => ({ ...setDraft, rules: setDraft.rules.filter((_, i) => i !== index) }));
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
        version,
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
    const enabledSets = Object.values(policySetsDraft).filter((setDraft) => setDraft.enabled);
    const seenIds = new Set<string>();
    const entries: Array<[string, PolicySetConfig]> = [];

    for (const setDraft of enabledSets) {
      const normalizedId = normalizePolicySetId(setDraft.id);
      if (!normalizedId) {
        throw new Error("[ERROR] Policy set ID cannot be empty.");
      }
      if (!/^[a-z0-9-_]+$/.test(normalizedId)) {
        throw new Error(`[ERROR] Invalid policy set ID '${setDraft.id}'. Use lowercase letters, numbers, dash, or underscore.`);
      }
      if (seenIds.has(normalizedId)) {
        throw new Error(`[ERROR] Duplicate policy set ID '${normalizedId}'. IDs must be unique.`);
      }
      seenIds.add(normalizedId);

      entries.push([
        normalizedId,
        {
          version: setDraft.version,
          signature_required_for_all_transactions: setDraft.signatureRequiredForAll,
          controls: { ...setDraft.controls },
          rules: cloneRules(setDraft.rules)
        }
      ]);
    }

    return Object.fromEntries(entries);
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
      setSaving(true);
      const nextPolicy = showRawEditor ? (JSON.parse(rawDraft) as PolicyConfig) : buildPolicyFromForm();
      const updated = await updatePolicyConfig(nextPolicy);

      setVersion(updated.version ?? version);
      setSignatureRequiredForAll(Boolean(updated.signature_required_for_all_transactions));
      setGlobalControls(normalizeControls(updated.controls, defaultControlsForSet("default")));
      setRules(cloneRules(updated.rules));
      setPolicySetsDraft(derivePolicySetDrafts(updated.policy_sets));
      setRawDraft(JSON.stringify(updated, null, 2));
      setDirty(false);
      setStatus("Policy updated successfully.");
      await load();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to update policy.");
    } finally {
      setSaving(false);
    }
  }

  async function rollback(historyId: string) {
    setRollbackBusyId(historyId);
    try {
      setSaving(true);
      await rollbackPolicyConfig(historyId);
      await load();
      setDirty(false);
      setStatus(`Policy rolled back using history entry ${historyId}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to rollback policy.");
    } finally {
      setRollbackBusyId(null);
      setSaving(false);
    }
  }

  return (
    <div className="pb-28 w-full">
      <div className="mb-8 flex justify-between items-end gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-600">Banking / Policy Editor</span>
          <h2 className="text-4xl font-extrabold font-manrope tracking-tight text-slate-900 mt-2">Policies</h2>
          <p className="text-slate-500 text-sm font-medium">Rich policy designer with global + channel-level controls.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowRawEditor((current) => !current)} className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold">
            {showRawEditor ? "Hide Raw JSON" : "Show Raw JSON"}
          </button>
          <button onClick={() => void load()} className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold">Refresh</button>
        </div>
      </div>

      <div className="space-y-8">
        <section className="bg-white border border-slate-200 rounded-3xl p-7 shadow-sm">
          <h3 className="font-extrabold text-xl font-manrope text-slate-900 mb-1">Policy Diagnostics</h3>
          <p className="text-slate-500 text-xs mb-5 font-medium">Backend consistency checks between Services and Policies.</p>

          {diagnostics.missing_policy_ids.length === 0 && diagnostics.missing_controls.length === 0 && diagnostics.mismatched_policy_channels.length === 0 ? (
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-5 text-emerald-700 text-sm font-bold">No policy-service drift detected.</div>
          ) : (
            <div className="bg-red-50 border border-red-100 rounded-2xl p-5 space-y-3 text-sm text-red-700">
              {diagnostics.missing_policy_ids.length > 0 ? <p>Missing policy ids: {diagnostics.missing_policy_ids.join(", ")}</p> : null}
              {diagnostics.missing_controls.length > 0 ? <p>Policy sets without controls: {diagnostics.missing_controls.join(", ")}</p> : null}
              {diagnostics.mismatched_policy_channels.length > 0 ? (
                <div className="overflow-x-auto">
                  <p className="mb-2">Channel mismatches:</p>
                  <table className="w-full min-w-[640px]">
                    <thead>
                      <tr className="border-b border-red-100 text-left text-[10px] uppercase tracking-widest">
                        <th className="py-2">Service</th>
                        <th className="py-2">Service Channel</th>
                        <th className="py-2">Policy ID</th>
                        <th className="py-2">Policy Channel</th>
                      </tr>
                    </thead>
                    <tbody>
                      {diagnostics.mismatched_policy_channels.map((item) => (
                        <tr key={`${item.service_id}-${item.policy_id}`} className="text-xs border-b border-red-100/50">
                          <td className="py-2">{item.service_id}</td>
                          <td className="py-2">{item.channel_type}</td>
                          <td className="py-2">{item.policy_id}</td>
                          <td className="py-2">{item.policy_channel}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-3xl p-7 shadow-sm">
          <h3 className="font-extrabold text-xl font-manrope text-slate-900 mb-1">Global Policy</h3>
          <p className="text-slate-500 text-xs mb-5 font-medium">Baseline policy applied when no service-specific set is selected.</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <label className="text-xs font-semibold text-slate-600">
              Version
              <input
                value={version}
                onChange={(event) => {
                  setVersion(event.target.value);
                  setDirty(true);
                }}
                className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-sm"
              />
            </label>
            <div className="md:col-span-2 flex items-end">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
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

          <ControlsForm
            controls={globalControls}
            onChange={(next) => {
              setGlobalControls(next);
              setDirty(true);
            }}
            scope="global"
          />
        </section>

        <section className="bg-white border border-slate-200 rounded-3xl p-7 shadow-sm">
          <h3 className="font-extrabold text-xl font-manrope text-slate-900 mb-1">Global Amount Rules</h3>
          <p className="text-slate-500 text-xs mb-5 font-medium">Threshold rules evaluated by middleware policy engine.</p>

          <div className="space-y-4">
            {rules.length === 0 ? <p className="text-sm text-slate-500">No custom global rules yet.</p> : null}
            {rules.map((rule, index) => (
              <div key={rule.id} className="border border-slate-200 rounded-2xl p-4 bg-slate-50/70 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="text-xs font-semibold text-slate-600">
                    Rule ID
                    <input value={rule.id} onChange={(event) => updateRule(index, { ...rule, id: event.target.value })} className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 bg-white text-sm" />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Description
                    <input value={rule.description} onChange={(event) => updateRule(index, { ...rule, description: event.target.value })} className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 bg-white text-sm" />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                  <label className="text-xs font-semibold text-slate-600">
                    Operator
                    <select
                      value={rule.condition.operator}
                      onChange={(event) => updateRule(index, { ...rule, condition: { ...rule.condition, operator: event.target.value as Rule["condition"]["operator"] } })}
                      className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 bg-white text-sm"
                    >
                      <option value=">">{" > "}</option>
                      <option value=">=">{">="}</option>
                      <option value="<">{"<"}</option>
                      <option value="<=">{"<="}</option>
                      <option value="==">{"=="}</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Value
                    <input type="number" value={rule.condition.value} onChange={(event) => updateRule(index, { ...rule, condition: { ...rule.condition, value: Number(event.target.value) } })} className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 bg-white text-sm" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-2 pb-2">
                    <input type="checkbox" checked={rule.action.requireSignature} onChange={(event) => updateRule(index, { ...rule, action: { requireSignature: event.target.checked } })} />
                    Require signature
                  </label>
                  <button onClick={() => removeRule(index)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700">Remove Rule</button>
                </div>
              </div>
            ))}
          </div>

          <button onClick={addRule} className="mt-4 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold">Add Global Amount Rule</button>
        </section>

        <section className="bg-white border border-slate-200 rounded-3xl p-7 shadow-sm">
          <h3 className="font-extrabold text-xl font-manrope text-slate-900 mb-1">Per-Channel Policy Sets</h3>
          <p className="text-slate-500 text-xs mb-5 font-medium">Assign these IDs in Services (`policy_id`) for channel-specific controls.</p>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-6">
            {orderedPolicySetIds.map((policySetId) => {
              const policySet = policySetsDraft[policySetId];
              if (!policySet) return null;

              return (
                <article key={policySetId} className="border border-slate-200 rounded-2xl p-4 bg-slate-50/60 space-y-4">
                  <div className="flex justify-between gap-3">
                    <div className="flex-1">
                      <h4 className="font-bold text-slate-900">{policySet.label}</h4>
                      <p className="text-xs text-slate-500">{policySet.description}</p>
                      <label className="mt-2 block text-[11px] text-slate-500 font-semibold">
                        Policy ID
                        <input
                          value={policySet.id}
                          onChange={(event) =>
                            updatePolicySet(policySetId, (current) => ({
                              ...current,
                              id: event.target.value
                            }))
                          }
                          disabled={!policySet.enabled}
                          className="mt-1 w-full max-w-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-[11px] font-mono text-slate-700 disabled:opacity-50"
                        />
                      </label>
                    </div>
                    <label className="text-xs font-semibold text-slate-700 flex items-center gap-2">
                      <input type="checkbox" checked={policySet.enabled} onChange={(event) => updatePolicySet(policySetId, (current) => ({ ...current, enabled: event.target.checked }))} />
                      Active
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label className="text-xs font-semibold text-slate-600">
                      Version
                      <input
                        value={policySet.version}
                        onChange={(event) => updatePolicySet(policySetId, (current) => ({ ...current, version: event.target.value }))}
                        disabled={!policySet.enabled}
                        className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 bg-white text-sm disabled:opacity-50"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700 flex items-center gap-2 pt-5">
                      <input
                        type="checkbox"
                        checked={policySet.signatureRequiredForAll}
                        onChange={(event) => updatePolicySet(policySetId, (current) => ({ ...current, signatureRequiredForAll: event.target.checked }))}
                        disabled={!policySet.enabled}
                      />
                      Require signature for all
                    </label>
                  </div>

                  <ControlsForm
                    controls={policySet.controls}
                    onChange={(next) => updatePolicySet(policySetId, (current) => ({ ...current, controls: next }))}
                    disabled={!policySet.enabled}
                    scope="set"
                  />

                  <div className="space-y-3">
                    {policySet.rules.length === 0 ? <p className="text-xs text-slate-500">No amount rules in this set.</p> : null}
                    {policySet.rules.map((rule, ruleIndex) => (
                      <div key={rule.id} className="border border-slate-200 rounded-xl p-3 bg-white/80">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                          <label className="text-[11px] font-semibold text-slate-600">
                            Rule ID
                            <input
                              value={rule.id}
                              onChange={(event) =>
                                updatePolicySet(policySetId, (current) => ({
                                  ...current,
                                  rules: current.rules.map((existingRule, existingIndex) =>
                                    existingIndex === ruleIndex ? { ...existingRule, id: event.target.value } : existingRule
                                  )
                                }))
                              }
                              disabled={!policySet.enabled}
                              className="mt-1 w-full border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-xs"
                            />
                          </label>
                          <label className="text-[11px] font-semibold text-slate-600">
                            Operator
                            <select
                              value={rule.condition.operator}
                              onChange={(event) =>
                                updatePolicySet(policySetId, (current) => ({
                                  ...current,
                                  rules: current.rules.map((existingRule, existingIndex) =>
                                    existingIndex === ruleIndex
                                      ? { ...existingRule, condition: { ...existingRule.condition, operator: event.target.value as Rule["condition"]["operator"] } }
                                      : existingRule
                                  )
                                }))
                              }
                              disabled={!policySet.enabled}
                              className="mt-1 w-full border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-xs"
                            >
                              <option value=">">{" > "}</option>
                              <option value=">=">{">="}</option>
                              <option value="<">{"<"}</option>
                              <option value="<=">{"<="}</option>
                              <option value="==">{"=="}</option>
                            </select>
                          </label>
                          <label className="text-[11px] font-semibold text-slate-600">
                            Value
                            <input
                              type="number"
                              value={rule.condition.value}
                              onChange={(event) =>
                                updatePolicySet(policySetId, (current) => ({
                                  ...current,
                                  rules: current.rules.map((existingRule, existingIndex) =>
                                    existingIndex === ruleIndex
                                      ? { ...existingRule, condition: { ...existingRule.condition, value: Number(event.target.value) } }
                                      : existingRule
                                  )
                                }))
                              }
                              disabled={!policySet.enabled}
                              className="mt-1 w-full border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-xs"
                            />
                          </label>
                          <button
                            onClick={() => removePolicySetRule(policySetId, ruleIndex)}
                            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-700"
                            disabled={!policySet.enabled}
                          >
                            Remove Rule
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => addPolicySetRule(policySetId)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-700" disabled={!policySet.enabled}>
                      Add Rule to {policySet.label}
                    </button>
                    {!policySet.builtIn ? (
                      <button onClick={() => removeCustomPolicySet(policySetId)} className="px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-[11px] font-bold text-red-700">
                        Remove Policy Set
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="flex gap-2">
            <input
              placeholder="new-policy-id"
              value={newPolicySetId}
              onChange={(event) => setNewPolicySetId(event.target.value)}
              className="flex-1 border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-sm"
            />
            <button onClick={addCustomPolicySet} className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold">Add Custom Policy Set</button>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-3xl p-7 shadow-sm">
          <h3 className="font-extrabold text-xl font-manrope text-slate-900 mb-1">Policy History</h3>
          <p className="text-slate-500 text-xs mb-5 font-medium">Operational audit trail with rollback support.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead>
                <tr className="border-b border-slate-100">
                  {[
                    "Changed",
                    "Actor",
                    "Source",
                    "Environment",
                    "Rollback From",
                    "Action"
                  ].map((h) => (
                    <th key={h} className="text-left py-3 text-[10px] uppercase tracking-widest text-slate-400">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 text-sm text-slate-500">No policy history yet.</td>
                  </tr>
                ) : (
                  history.slice(0, 20).map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-3 text-xs">{new Date(entry.changed_at).toLocaleString()}</td>
                      <td className="py-3 text-xs">{entry.actor}</td>
                      <td className="py-3 text-xs">{entry.source}</td>
                      <td className="py-3 text-xs">{entry.environment}</td>
                      <td className="py-3 text-xs">{entry.rollback_from_id ?? "-"}</td>
                      <td className="py-3 text-xs">
                        <button
                          className="px-3 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold disabled:opacity-50"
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
        </section>

        <div className="flex items-center gap-3">
          <button onClick={() => void save()} disabled={saving} className="px-6 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-50">
            {saving ? "Saving..." : "Save Policy JSON"}
          </button>
          <span className="text-xs text-slate-500">Current version: {version}</span>
          {dirty ? <span className="text-xs text-amber-600 font-semibold">Unsaved changes</span> : null}
        </div>

        {showRawEditor ? (
          <section className="bg-white border border-slate-200 rounded-3xl p-7 shadow-sm">
            <h3 className="font-extrabold text-xl font-manrope text-slate-900 mb-1">Raw Policy JSON</h3>
            <p className="text-slate-500 text-xs mb-5 font-medium">Direct JSON edit mode (advanced).</p>
            <textarea
              value={rawDraft}
              onChange={(event) => {
                setRawDraft(event.target.value);
                setDirty(true);
              }}
              rows={18}
              className="w-full border border-slate-200 rounded-2xl p-4 font-mono text-xs bg-slate-50"
            />
          </section>
        ) : null}

        {status ? (
          <p className={`text-sm ${status.startsWith("[ERROR]") ? "text-red-600" : "text-emerald-700"}`}>
            {status}
          </p>
        ) : null}
      </div>
    </div>
  );
}
