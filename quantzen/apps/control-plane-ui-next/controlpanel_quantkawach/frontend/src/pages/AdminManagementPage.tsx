import { useState } from 'react';
import { useAppStore, ALL_PAGES } from '../store';

export default function AdminManagementPage() {
  const { pendingAdmins, approvedAdmins, approveAdmin, rejectAdmin, togglePermission, suspendAdmin, activateAdmin } = useAppStore();
  const [activeTab, setActiveTab] = useState<'pending' | 'active' | 'permissions'>('pending');
  const [selectedAdminId, setSelectedAdminId] = useState<string | null>(null);

  const pendingList = pendingAdmins.filter(a => a.status === 'pending');
  const resolvedList = pendingAdmins.filter(a => a.status !== 'pending');

  const selectedAdmin = approvedAdmins.find(a => a.id === selectedAdminId);

  const tabs = [
    { id: 'pending', label: 'Pending Requests', icon: 'pending', count: pendingList.length },
    { id: 'active', label: 'Active Admins', icon: 'group', count: approvedAdmins.length },
    { id: 'permissions', label: 'Permission Matrix', icon: 'lock_open', count: null },
  ] as const;

  return (
    <div className="pb-16 w-full">
      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="material-symbols-outlined text-amber-600" style={{ fontSize: 28, fontVariationSettings: "'FILL' 1" }}>admin_panel_settings</span>
            <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface">Admin Management</h2>
          </div>
          <p className="text-slate-500 text-sm ml-9">Approve admin registrations, manage access, and configure granular permissions.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-xl ml-9 md:ml-0">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          <span className="text-xs font-bold text-amber-700">{pendingList.length} Pending Review</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Requests', value: pendingAdmins.length, icon: 'inbox', color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Pending', value: pendingList.length, icon: 'schedule', color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: 'Active Admins', value: approvedAdmins.filter(a => a.status === 'active').length, icon: 'verified_user', color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Suspended', value: approvedAdmins.filter(a => a.status === 'suspended').length, icon: 'block', color: 'text-red-600', bg: 'bg-red-50' },
        ].map(stat => (
          <div key={stat.label} className="bg-white rounded-xl p-5 border border-outline-variant/10 shadow-sm flex items-center gap-4">
            <div className={`p-2 rounded-xl ${stat.bg}`}>
              <span className={`material-symbols-outlined ${stat.color}`} style={{ fontSize: 22 }}>{stat.icon}</span>
            </div>
            <div>
              <p className="text-2xl font-extrabold font-manrope text-slate-900">{stat.value}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl mb-6 w-full md:w-max">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>{tab.icon}</span>
            {tab.label}
            {tab.count !== null && (
              <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                tab.count > 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-400'
              }`}>{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── Tab: Pending Requests ── */}
      {activeTab === 'pending' && (
        <div className="bg-white rounded-2xl shadow-card border border-outline-variant/10 overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50">
            <h3 className="font-bold text-lg font-manrope text-slate-900">Pending Admin Requests</h3>
            <p className="text-xs text-slate-400 mt-0.5">Review and approve or reject admin account applications.</p>
          </div>
          {pendingList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <span className="material-symbols-outlined mb-3" style={{ fontSize: 48 }}>check_circle</span>
              <p className="font-bold">All caught up! No pending requests.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingList.map(req => (
                <div key={req.id} className="p-6 hover:bg-slate-50/50 transition-colors">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-slate-200 to-slate-300 flex items-center justify-center text-slate-600 text-sm font-black flex-shrink-0">
                        {req.firstName[0]}{req.lastName?.[0] || ''}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 text-sm">{req.firstName} {req.lastName}</p>
                        <p className="text-xs text-slate-500 font-mono">{req.email}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-bold">{req.organization}</span>
                          <span className="px-2 py-0.5 bg-blue-50 text-primary rounded text-[10px] font-bold">{req.role}</span>
                          <span className="text-[10px] text-slate-400">{req.requestedAt}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 ml-14 md:ml-0">
                      <span className="px-2.5 py-1 bg-amber-100 text-amber-700 rounded-full text-[10px] font-black uppercase tracking-wider">Pending</span>
                      <button
                        onClick={() => rejectAdmin(req.id)}
                        className="px-4 py-2 border border-red-200 hover:bg-red-50 text-red-600 text-xs font-bold rounded-xl transition-colors"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => approveAdmin(req.id)}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors shadow-sm"
                      >
                        Approve
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Recently resolved */}
          {resolvedList.length > 0 && (
            <div className="border-t border-slate-100">
              <div className="px-6 py-3 bg-slate-50/50">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Recently Resolved</p>
              </div>
              <div className="divide-y divide-slate-100">
                {resolvedList.map(req => (
                  <div key={req.id} className="px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 opacity-60">
                    <div>
                      <p className="font-bold text-slate-700 text-sm">{req.firstName} {req.lastName}</p>
                      <p className="text-xs text-slate-400 font-mono">{req.email}</p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      req.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}>{req.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Active Admins ── */}
      {activeTab === 'active' && (
        <div className="bg-white rounded-2xl shadow-card border border-outline-variant/10 overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50">
            <h3 className="font-bold text-lg font-manrope text-slate-900">Active Admin Accounts</h3>
            <p className="text-xs text-slate-400 mt-0.5">Manage and suspend existing admin accounts.</p>
          </div>
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left min-w-[700px]">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  {['Admin', 'Organization', 'Role', 'Status', 'Last Login', 'Permissions', 'Actions'].map(h => (
                    <th key={h} className="px-5 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {approvedAdmins.map(admin => (
                  <tr key={admin.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary/20 to-primary/30 flex items-center justify-center text-primary text-[11px] font-black flex-shrink-0">
                          {admin.firstName[0]}{admin.lastName?.[0] || ''}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 text-sm">{admin.firstName} {admin.lastName}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{admin.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600 font-medium">{admin.organization}</td>
                    <td className="px-5 py-4 text-xs text-slate-600">{admin.role}</td>
                    <td className="px-5 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        admin.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                      }`}>{admin.status}</span>
                    </td>
                    <td className="px-5 py-4 text-[11px] text-slate-400 font-mono">{admin.lastLogin}</td>
                    <td className="px-5 py-4">
                      <span className="text-xs font-bold text-primary">{admin.permissions.length}</span>
                      <span className="text-[10px] text-slate-400 ml-1">pages</span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => { setSelectedAdminId(admin.id); setActiveTab('permissions'); }}
                          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-primary text-[11px] font-bold rounded-lg transition-colors"
                        >
                          Permissions
                        </button>
                        {admin.status === 'active' ? (
                          <button
                            onClick={() => suspendAdmin(admin.id)}
                            className="px-3 py-1.5 border border-red-200 hover:bg-red-50 text-red-600 text-[11px] font-bold rounded-lg transition-colors"
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            onClick={() => activateAdmin(admin.id)}
                            className="px-3 py-1.5 border border-emerald-200 hover:bg-emerald-50 text-emerald-600 text-[11px] font-bold rounded-lg transition-colors"
                          >
                            Activate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Tab: Permission Matrix ── */}
      {activeTab === 'permissions' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-card border border-outline-variant/10 overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50">
              <h3 className="font-bold text-lg font-manrope text-slate-900">Permission Matrix</h3>
              <p className="text-xs text-slate-400 mt-0.5">Toggle which pages each admin can access. Changes apply immediately.</p>
            </div>

            {/* Admin selector */}
            <div className="px-6 pt-5 pb-2 flex items-center gap-4 flex-wrap">
              {approvedAdmins.map(a => (
                <button
                  key={a.id}
                  onClick={() => setSelectedAdminId(a.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-bold transition-all ${
                    selectedAdminId === a.id
                      ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-primary/40'
                  }`}
                >
                  <div className={`w-6 h-6 rounded-md text-[10px] font-black flex items-center justify-center flex-shrink-0 ${
                    selectedAdminId === a.id ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {a.firstName[0]}{a.lastName?.[0] || ''}
                  </div>
                  {a.firstName} {a.lastName}
                </button>
              ))}
            </div>

            {selectedAdmin ? (
              <div className="p-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/30 flex items-center justify-center text-primary text-xs font-black">
                    {selectedAdmin.firstName[0]}{selectedAdmin.lastName?.[0] || ''}
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">{selectedAdmin.firstName} {selectedAdmin.lastName}</p>
                    <p className="text-xs text-slate-400">{selectedAdmin.email} · {selectedAdmin.organization}</p>
                  </div>
                  <span className="ml-auto text-xs font-bold text-primary bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100">
                    {selectedAdmin.permissions.length} / {ALL_PAGES.length} pages granted
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {ALL_PAGES.map(page => {
                    const hasAccess = selectedAdmin.permissions.includes(page.slug);
                    return (
                      <button
                        key={page.slug}
                        onClick={() => togglePermission(selectedAdmin.id, page.slug)}
                        className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all text-left ${
                          hasAccess
                            ? 'border-primary bg-blue-50 shadow-sm shadow-primary/10'
                            : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <div className={`p-2 rounded-lg ${hasAccess ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'}`}>
                          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{page.icon}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-bold truncate ${hasAccess ? 'text-primary' : 'text-slate-600'}`}>{page.label}</p>
                          <p className="text-[10px] text-slate-400 font-mono">/{page.slug}</p>
                        </div>
                        <span className={`material-symbols-outlined flex-shrink-0 ${hasAccess ? 'text-primary' : 'text-slate-300'}`} style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}>
                          {hasAccess ? 'toggle_on' : 'toggle_off'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <span className="material-symbols-outlined mb-3" style={{ fontSize: 48 }}>person_search</span>
                <p className="font-bold">Select an admin above to configure their permissions.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
