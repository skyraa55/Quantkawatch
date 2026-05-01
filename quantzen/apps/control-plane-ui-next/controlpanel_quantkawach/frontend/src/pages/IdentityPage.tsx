const SESSIONS = [
  { id: 'SES-001', user: 'admin@quantkawach.in', device: 'MacBook Pro 16"', location: 'Mumbai, IN', ip: '103.21.244.12', started: '14:10:00', status: 'Active', trust: 'Personal' },
  { id: 'SES-002', user: 'analyst@quantkawach.in', device: 'Windows 11 PC', location: 'Delhi, IN', ip: '223.186.82.45', started: '13:50:00', status: 'Active', trust: 'Enterprise' },
  { id: 'SES-003', user: 'ops@quantkawach.in', device: 'iPhone 15 Pro', location: 'Bangalore, IN', ip: '49.207.118.93', started: '12:30:00', status: 'Idle', trust: 'One-time' },
  { id: 'SES-004', user: 'guest@enterprise.com', device: 'Linux Desktop', location: 'Frankfurt, DE', ip: '18.184.22.10', started: '11:00:00', status: 'Suspicious', trust: 'Unverified' },
];

const STATUS_CLASSES: Record<string, string> = {
  Active: 'badge-success',
  Idle: 'badge-monitored',
  Suspicious: 'badge-blocked',
};

export default function IdentityPage() {
  return (
    <div className="pb-16">
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Identity & Access</h2>
        <p className="text-slate-500 text-sm">Real-time session monitoring and identity trust mapping.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Active Sessions', value: SESSIONS.filter(s => s.status === 'Active').length.toString(), icon: 'how_to_reg', color: 'text-emerald-600' },
          { label: 'Idle Sessions', value: SESSIONS.filter(s => s.status === 'Idle').length.toString(), icon: 'schedule', color: 'text-amber-600' },
          { label: 'Suspicious', value: SESSIONS.filter(s => s.status === 'Suspicious').length.toString(), icon: 'gpp_bad', color: 'text-red-600' },
          { label: 'Total Users', value: '24', icon: 'group', color: 'text-primary' },
        ].map((k) => (
          <div key={k.label} className="kpi-card text-center">
            <span className={`material-symbols-outlined ${k.color} mb-2 block`} style={{ fontSize: 28 }}>{k.icon}</span>
            <div className={`text-3xl font-extrabold font-manrope ${k.color}`}>{k.value}</div>
            <div className="text-xs text-slate-500 uppercase tracking-widest mt-1">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
          <h3 className="font-bold font-manrope text-on-surface">Active Sessions</h3>
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-600">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Live tracking
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                {['Session ID', 'User', 'Device', 'Location / IP', 'Started', 'Trust', 'Status', ''].map((h) => (
                  <th key={h} className="px-6 py-4 text-[10px] font-inter uppercase tracking-widest text-slate-400 font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SESSIONS.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4"><span className="font-mono text-xs font-bold">{s.id}</span></td>
                  <td className="px-6 py-4 text-sm font-medium text-on-surface">{s.user}</td>
                  <td className="px-6 py-4 text-xs text-slate-500">{s.device}</td>
                  <td className="px-6 py-4">
                    <p className="text-xs text-slate-700 font-medium">{s.location}</p>
                    <p className="text-[10px] font-mono text-slate-400">{s.ip}</p>
                  </td>
                  <td className="px-6 py-4 text-xs font-mono text-slate-500">{s.started}</td>
                  <td className="px-6 py-4">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container uppercase tracking-wider">{s.trust}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={STATUS_CLASSES[s.status] ?? 'badge-monitored'}>{s.status}</span>
                  </td>
                  <td className="px-6 py-4">
                    <button className="text-red-400 hover:text-red-600 transition-colors text-xs font-bold">Terminate</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
