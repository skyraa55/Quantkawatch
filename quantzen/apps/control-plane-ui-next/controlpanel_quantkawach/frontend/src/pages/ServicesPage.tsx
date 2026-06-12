import { useEffect, useMemo, useState } from "react";
import { createService, fetchAuditReport, fetchPolicyDiagnostics, fetchServices, updateService, type ServiceRegistryEntry } from "../api/controlPlane";

type ServiceDraft = Omit<ServiceRegistryEntry, "created_at" | "updated_at">;

const BLANK: ServiceDraft = {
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

export default function ServicesPage() {
  const [env, setEnv] = useState<"local" | "uat" | "prod">("local");
  const [rows, setRows] = useState<ServiceRegistryEntry[]>([]);
  const [usageByService, setUsageByService] = useState<Record<string, number>>({});
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState<ServiceDraft>(BLANK);
  const [editing, setEditing] = useState<ServiceDraft | null>(null);
  const [diagnostics, setDiagnostics] = useState<{ missing_policy_ids: string[]; mismatched_policy_channels: Array<{ service_id: string; channel_type: string; policy_id: string; policy_channel: string }>; missing_controls: string[] }>({
    missing_policy_ids: [],
    mismatched_policy_channels: [],
    missing_controls: []
  });

  async function load() {
    try {
      const [servicesRes, reportRes, diagnosticsRes] = await Promise.all([fetchServices(env), fetchAuditReport(), fetchPolicyDiagnostics()]);
      setRows(servicesRes.services);
      setUsageByService(reportRes.byService ?? {});
      setDiagnostics(diagnosticsRes);
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load services");
    }
  }

  useEffect(() => {
    void load();
  }, [env]);

  const sortedRows = useMemo(() => [...rows].sort((a, b) => a.service_name.localeCompare(b.service_name)), [rows]);

  async function onCreate() {
    try {
      await createService(draft);
      setStatus("Service created.");
      setDraft(BLANK);
      await load();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to create service");
    }
  }

  async function onSaveEdit() {
    if (!editing) return;
    try {
      await updateService(editing.service_id, {
        service_name: editing.service_name,
        route_prefix: editing.route_prefix,
        required_profile: editing.required_profile,
        channel_type: editing.channel_type,
        policy_id: editing.policy_id,
        protection_enabled: editing.protection_enabled,
        pqc_required: editing.pqc_required,
        allowed_algorithms: editing.allowed_algorithms,
        enforcement_mode: editing.enforcement_mode,
        hybrid_required_components: editing.hybrid_required_components,
        authorization_requirements: editing.authorization_requirements
      });
      setStatus(`Service ${editing.service_name} updated.`);
      setEditing(null);
      await load();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to update service");
    }
  }

  return (
    <div className="pb-16">
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Service Registry</h2>
        <p className="text-slate-500 text-sm">Manage API services and policy mappings from live backend registry.</p>
      </div>

      {diagnostics.missing_policy_ids.length === 0 && diagnostics.missing_controls.length === 0 && diagnostics.mismatched_policy_channels.length === 0 ? (
        <div className="bg-emerald-50 text-emerald-600 p-4 rounded-xl mb-8 border border-emerald-100 font-bold text-sm flex items-center gap-2">
          <span className="material-symbols-outlined text-emerald-500">check_circle</span> All service configurations are consistent with defined security policies.
        </div>
      ) : (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-8 border border-red-100 text-sm">
          Drift detected: {diagnostics.missing_policy_ids.join(", ") || "mismatch"}.
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden mb-8">
        <div className="p-6 border-b border-slate-100 flex items-center gap-4">
          <label className="text-sm font-bold text-slate-700">Environment:</label>
          <select value={env} onChange={(e) => setEnv(e.target.value as "local" | "uat" | "prod")} className="border-slate-200 rounded-lg text-sm bg-slate-50 px-3 py-1.5">
            <option value="local">local</option>
            <option value="uat">uat</option>
            <option value="prod">prod</option>
          </select>
          <button onClick={() => void load()} className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-bold">
            Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                {["Service", "Route", "Algorithms", "Profile", "Channel", "PQC", "Mode", "Protected", "Usage", "Action"].map((h) => (
                  <th key={h} className="px-5 py-4 text-[10px] uppercase tracking-widest text-slate-400 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {sortedRows.map((s) => (
                <tr key={s.service_id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-5 py-3 font-medium">{s.service_name}</td>
                  <td className="px-5 py-3 font-mono text-slate-500">{s.route_prefix}</td>
                  <td className="px-5 py-3 text-slate-600">{s.allowed_algorithms.join(", ")}</td>
                  <td className="px-5 py-3 text-slate-600">{s.required_profile}</td>
                  <td className="px-5 py-3 text-slate-600">{s.channel_type}</td>
                  <td className="px-5 py-3">{s.pqc_required ? "required" : "optional"}</td>
                  <td className="px-5 py-3">{s.enforcement_mode}</td>
                  <td className="px-5 py-3">{s.protection_enabled ? "enabled" : "disabled"}</td>
                  <td className="px-5 py-3">{usageByService[s.service_id] ?? 0}</td>
                  <td className="px-5 py-3">
                    <button onClick={() => setEditing({ ...s })} className="bg-primary text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-primary/90">
                      Configure
                    </button>
                  </td>
                </tr>
              ))}
              {sortedRows.length === 0 ? (
                <tr>
                  <td className="px-5 py-4 text-sm text-slate-500" colSpan={10}>
                    No services found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <ServiceEditor title="Create Service" data={draft} setData={setDraft} submitText="Create Service" onSubmit={() => void onCreate()} />

      {editing ? (
        <div className="mt-8">
          <ServiceEditor title={`Edit Service: ${editing.service_name || editing.service_id}`} data={editing} setData={setEditing} submitText="Save Service Changes" onSubmit={() => void onSaveEdit()} />
          <div className="mt-3">
            <button onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border border-slate-200 text-sm">
              Cancel Edit
            </button>
          </div>
        </div>
      ) : null}

      {status ? <p className="mt-6 text-sm">{status}</p> : null}
    </div>
  );
}

function ServiceEditor({
  title,
  data,
  setData,
  submitText,
  onSubmit
}: {
  title: string;
  data: ServiceDraft;
  setData: (next: ServiceDraft) => void;
  submitText: string;
  onSubmit: () => void;
}) {
  return (
    <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 p-6">
      <h3 className="font-bold font-manrope text-on-surface mb-6">{title}</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <input type="text" placeholder="service_id" value={data.service_id} onChange={(e) => setData({ ...data, service_id: e.target.value })} className="border border-slate-200 rounded-lg px-4 py-2 text-sm bg-slate-50 w-full" />
        <input type="text" placeholder="service_name" value={data.service_name} onChange={(e) => setData({ ...data, service_name: e.target.value })} className="border border-slate-200 rounded-lg px-4 py-2 text-sm bg-slate-50 w-full" />
        <input type="text" placeholder="/api/" value={data.route_prefix} onChange={(e) => setData({ ...data, route_prefix: e.target.value })} className="border border-slate-200 rounded-lg px-4 py-2 text-sm bg-slate-50 w-full" />
        <input type="text" placeholder="payment-v1" value={data.required_profile} onChange={(e) => setData({ ...data, required_profile: e.target.value })} className="border border-slate-200 rounded-lg px-4 py-2 text-sm bg-slate-50 w-full" />
        <select value={data.channel_type} onChange={(e) => setData({ ...data, channel_type: e.target.value as ServiceDraft["channel_type"] })} className="border border-slate-200 rounded-lg px-4 py-2 text-sm bg-slate-50 w-full">
          <option value="GENERIC">GENERIC</option>
          <option value="NETBANKING">NETBANKING</option>
          <option value="UPI">UPI</option>
          <option value="CARD_CREDIT">CARD_CREDIT</option>
          <option value="CARD_DEBIT">CARD_DEBIT</option>
        </select>
        <input type="text" placeholder="policy_id" value={data.policy_id} onChange={(e) => setData({ ...data, policy_id: e.target.value })} className="border border-slate-200 rounded-lg px-4 py-2 text-sm bg-slate-50 w-full" />
      </div>

      <div className="flex flex-wrap items-center gap-6 mb-8 text-sm">
        <div className="flex items-center gap-2">
          <label className="font-bold text-slate-700">Environment:</label>
          <select value={data.environment} onChange={(e) => setData({ ...data, environment: e.target.value as "local" | "uat" | "prod" })} className="border border-slate-200 rounded-md px-2 py-1 bg-slate-50 text-xs">
            <option value="local">local</option>
            <option value="uat">uat</option>
            <option value="prod">prod</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="font-bold text-slate-700">Enforcement:</label>
          <select value={data.enforcement_mode} onChange={(e) => setData({ ...data, enforcement_mode: e.target.value as "enforce" | "monitor" | "disabled" })} className="border border-slate-200 rounded-md px-2 py-1 bg-slate-50 text-xs">
            <option value="enforce">enforce</option>
            <option value="monitor">monitor</option>
            <option value="disabled">disabled</option>
          </select>
        </div>
        <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
          <input type="checkbox" checked={data.protection_enabled} onChange={(e) => setData({ ...data, protection_enabled: e.target.checked })} className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary/20" />
          Protection Enabled
        </label>
        <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
          <input type="checkbox" checked={data.pqc_required} onChange={(e) => setData({ ...data, pqc_required: e.target.checked })} className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary/20" />
          Require PQC
        </label>
      </div>

      <div className="mt-8">
        <button onClick={onSubmit} className="bg-primary text-white font-bold px-6 py-2 rounded-xl hover:bg-primary/90 transition-colors shadow-soft">
          {submitText}
        </button>
      </div>
    </div>
  );
}
