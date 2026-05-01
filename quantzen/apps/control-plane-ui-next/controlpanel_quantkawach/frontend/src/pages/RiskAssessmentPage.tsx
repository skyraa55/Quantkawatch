import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const RISK_DATA = [
  { time: '00:00', riskScore: 12 },
  { time: '04:00', riskScore: 18 },
  { time: '08:00', riskScore: 45 },
  { time: '12:00', riskScore: 28 },
  { time: '16:00', riskScore: 65 },
  { time: '20:00', riskScore: 32 },
  { time: '23:59', riskScore: 15 },
];

export default function RiskAssessmentPage() {
  return (
    <div className="pb-16">
      <div className="mb-8 flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Risk Assessment</h2>
          <p className="text-slate-500 text-sm">Threat intelligence and system vulnerability scanning.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge-success text-sm py-1.5 px-3">Overall Risk: LOW</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="kpi-card">
          <div className="flex justify-between items-start mb-4">
            <span className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Current Threat Level</span>
            <span className="material-symbols-outlined text-amber-500 opacity-50" style={{ fontSize: 22 }}>warning</span>
          </div>
          <p className="text-3xl font-extrabold font-manrope text-on-surface mb-1">14.2 / 100</p>
          <div className="h-1 w-full bg-slate-100 rounded-full mt-3">
            <div className="h-full bg-amber-500 rounded-full" style={{ width: '14.2%' }} />
          </div>
          <p className="text-xs text-slate-400 mt-1">Normal operating conditions.</p>
        </div>
        <div className="kpi-card">
          <div className="flex justify-between items-start mb-4">
            <span className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Vulnerabilities Scanned</span>
            <span className="material-symbols-outlined text-primary opacity-50" style={{ fontSize: 22 }}>radar</span>
          </div>
          <p className="text-3xl font-extrabold font-manrope text-on-surface mb-1">1.8M</p>
          <p className="text-xs text-slate-400">Past 24 hours.</p>
        </div>
        <div className="kpi-card border-red-200 bg-red-50/30">
          <div className="flex justify-between items-start mb-4">
            <span className="text-[10px] uppercase tracking-widest text-red-600 font-bold">Critical Exposures</span>
            <span className="material-symbols-outlined text-red-500 opacity-50" style={{ fontSize: 22 }}>bug_report</span>
          </div>
          <p className="text-3xl font-extrabold font-manrope text-red-600 mb-1">0</p>
          <p className="text-xs text-red-500 font-medium">All systems secure.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 p-8">
        <div className="flex justify-between items-center mb-6">
          <h3 className="font-bold font-manrope text-on-surface">Live Risk Index</h3>
          <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded">24 Hour Trend</span>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={RISK_DATA}>
              <defs>
                <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#94a3b8', fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8', fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'white', border: '1px solid #e0e3e5', borderRadius: 8, fontSize: 12, fontFamily: 'Inter' }} />
              <Area type="monotone" dataKey="riskScore" stroke="#f59e0b" strokeWidth={2.5} fill="url(#riskGrad)" dot={{ fill: '#f59e0b', r: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
