import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAppStore, ALL_PAGES } from '../store';
import { useQuantZenStore } from '../quantZenStore';

interface Props { children: ReactNode; }

export default function DashboardLayout({ children }: Props) {
  const { logout, userRole, userName, userPermissions } = useAppStore();
  const { isQuantZenOn, showDisableConfirm, toggleQuantZen, confirmDisable, cancelDisable } = useQuantZenStore();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // Super admins see ALL pages + admin management
  const visiblePages = userRole === 'super-admin'
    ? [...ALL_PAGES, { slug: 'admin-management', label: 'Admin Management', icon: 'admin_panel_settings' }]
    : ALL_PAGES.filter(p => userPermissions.includes(p.slug));

  const sidebarWidth = isCollapsed ? 'w-20' : 'w-64';
  const mainOffset = isCollapsed ? 'md:ml-20' : 'md:ml-64';

  const displayName = userName || 'James Brown';
  
  return (
    <div className="flex min-h-screen bg-background font-sans text-on-surface">
      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-50 md:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed left-0 top-0 h-full z-50 flex flex-col bg-surface border-r border-gray-100 transition-all duration-300
        ${sidebarWidth}
        ${isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* Logo / Brand */}
        <div className={`flex items-center transition-all ${isCollapsed ? 'justify-center py-6' : 'justify-between px-6 py-6'}`}>
          {!isCollapsed && (
            <div className="flex items-center gap-3 overflow-hidden min-w-0">
              <div className="w-8 h-8 rounded-full bg-gradient-to-r from-primary to-primary-container/10 flex items-center justify-center flex-shrink-0 relative overflow-hidden">
                <div className="absolute inset-0 bg-orange-200 blur-md opacity-50 rounded-full" />
                <span className="material-symbols-outlined text-primary relative z-10" style={{ fontSize: 20 }}>shield_locked</span>
              </div>
              <div className="flex flex-col">
                 <span className="text-sm font-bold text-gray-900 leading-tight">QuantKawach</span>
                 <span className="text-[10px] text-gray-500 leading-tight">Control Panel</span>
              </div>
            </div>
          )}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden md:flex p-1 rounded-md hover:bg-gray-100 text-gray-400 transition-colors flex-shrink-0"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              {isCollapsed ? 'unfold_more' : 'unfold_less'}
            </span>
          </button>
          <button
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-0.5 mt-2 overflow-y-auto no-scrollbar py-2">
          {!isCollapsed && <div className="px-3 pb-2 pt-1"><span className="text-[10px] font-bold text-gray-400 tracking-wider">MAIN</span></div>}
          
          {visiblePages.map(({ slug, icon, label }) => (
            <NavLink
              key={slug}
              to={`/${slug}`}
              onClick={() => setIsMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-2xl transition-all duration-150 text-sm font-medium group relative ${
                  isActive
                    ? 'text-gray-900 bg-gray-50 font-semibold'
                    : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
                } ${isCollapsed ? 'justify-center px-0' : ''}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && !isCollapsed && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-gradient-to-r from-primary to-primary-container rounded-r-full" />}
                  <span className="material-symbols-outlined" style={{ 
                    fontSize: 20, 
                    color: isActive ? '#f97316' : 'inherit',
                    fontVariationSettings: isActive ? "'FILL' 0, 'wght' 600" : "'FILL' 0"
                  }}>{icon}</span>
                  <span className={`transition-all duration-300 whitespace-nowrap overflow-hidden ${isCollapsed ? 'w-0 opacity-0 hidden' : 'w-auto opacity-100'} ${isActive ? 'font-semibold' : 'font-medium'}`}>
                    {label}
                  </span>
                  {isActive && !isCollapsed && <span className="material-symbols-outlined ml-auto text-gray-400" style={{ fontSize: 16 }}>chevron_right</span>}
                  
                  {isCollapsed && (
                    <div className="absolute left-full ml-4 px-3 py-1.5 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-[100] shadow-lg font-medium">
                      {label}
                    </div>
                  )}
                </>
              )}
            </NavLink>
          ))}
          
          {/* Static Settings section for visual parity */}
          <div className="mt-8">
             <NavLink to="/settings" className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-all text-sm font-medium group ${isCollapsed ? 'justify-center px-0' : ''}`}>
               <span className="material-symbols-outlined" style={{ fontSize: 20 }}>settings</span>
               {!isCollapsed && <span>Settings</span>}
             </NavLink>
             <NavLink to="/support" className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-all text-sm font-medium group ${isCollapsed ? 'justify-center px-0' : ''}`}>
               <span className="material-symbols-outlined" style={{ fontSize: 20 }}>headset_mic</span>
               {!isCollapsed && <span>Support</span>}
             </NavLink>
          </div>
        </nav>

        {/* Bottom Profile Block */}
        <div className={`p-4 mt-auto transition-all ${isCollapsed ? 'items-center px-2' : ''}`}>
          <div className="flex items-center gap-3 w-full group cursor-pointer hover:bg-gray-50 p-2 rounded-2xl transition-colors" onClick={logout} title="Sign Out">
             <div className="w-9 h-9 rounded-full bg-gradient-to-r from-primary to-primary-container flex items-center justify-center text-white font-bold shrink-0">
               {displayName.slice(0, 2).toUpperCase()}
             </div>
             {!isCollapsed && (
               <div className="min-w-0 flex-1">
                 <div className="flex items-center gap-1">
                    <p className="text-sm font-bold text-gray-900 truncate">{displayName}</p>
                    <span className="material-symbols-outlined text-blue-500" style={{ fontSize: 14, fontVariationSettings: "'FILL' 1" }}>verified</span>
                 </div>
                 <p className="text-[11px] text-gray-500 truncate capitalize">{userRole?.replace('-', ' ') || 'admin'}</p>
               </div>
             )}
             {!isCollapsed && <span className="material-symbols-outlined text-gray-400 group-hover:text-red-500 transition-colors" style={{ fontSize: 16 }}>logout</span>}
          </div>
        </div>
      </aside>

      {/* Main Wrapper */}
      <div className={`flex flex-col flex-1 transition-all duration-300 ${mainOffset}`}>
        {/* Topbar */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between px-6 md:px-8 py-5 gap-4 bg-background">
          <div className="flex items-center gap-4">
             <button
                onClick={() => setIsMobileOpen(true)}
                className="md:hidden p-2 hover:bg-gray-100 rounded-lg text-gray-600 shrink-0 -ml-2"
              >
                <span className="material-symbols-outlined" style={{ fontSize: 22 }}>menu</span>
              </button>
              
             <div className="flex items-center gap-3">
               <div className="w-10 h-10 rounded-full bg-gradient-to-r from-primary to-primary-container flex items-center justify-center text-white font-bold hidden sm:flex">
                 {displayName.slice(0, 2).toUpperCase()}
               </div>
               <div>
                  <h1 className="text-lg font-bold text-gray-900 leading-tight">{displayName}</h1>
                  <p className="text-sm text-gray-500 leading-tight">Welcome back to QuantKawach 👋</p>
               </div>
             </div>
          </div>

          <div className="flex items-center gap-3 overflow-x-auto pb-1 sm:pb-0 no-scrollbar w-full sm:w-auto">
             <button className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors shrink-0">
               <span className="material-symbols-outlined" style={{ fontSize: 20 }}>search</span>
             </button>
             <button className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors shrink-0 relative mr-2">
               <span className="material-symbols-outlined" style={{ fontSize: 20 }}>notifications</span>
               <span className="absolute top-2 right-2.5 w-1.5 h-1.5 bg-red-500 rounded-full"></span>
             </button>
             
             <div className="flex items-center px-3 py-2 bg-white border border-gray-200 rounded-lg shadow-sm text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-50 shrink-0">
                <span className="material-symbols-outlined mr-2 text-gray-500" style={{ fontSize: 18 }}>calendar_today</span>
                Last month
                <span className="material-symbols-outlined ml-2 text-gray-400" style={{ fontSize: 18 }}>expand_more</span>
             </div>
             
             <div className="flex items-center px-3 py-2 bg-white border border-gray-200 rounded-lg shadow-sm text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-50 shrink-0">
                <span className="material-symbols-outlined mr-2 text-gray-500" style={{ fontSize: 18 }}>filter_list</span>
                Filter by
             </div>
             
             {/* ─── QuantZen Master Toggle ─────────────────────── */}
             <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm shrink-0">
               <span className={`text-[10px] font-black uppercase tracking-widest transition-colors duration-200 ${isQuantZenOn ? 'text-emerald-600' : 'text-slate-400'}`}>
                 QuantZen
               </span>
               <button
                 onClick={toggleQuantZen}
                 title={isQuantZenOn ? 'QuantZen ON — click to disable' : 'QuantZen OFF — click to enable'}
                 className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none ${isQuantZenOn ? 'bg-emerald-500' : 'bg-slate-200'}`}
               >
                 <span
                   className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${isQuantZenOn ? 'translate-x-6' : 'translate-x-1'}`}
                 />
               </button>
               <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border transition-colors duration-200 ${isQuantZenOn ? 'text-emerald-600 bg-emerald-50 border-emerald-200' : 'text-slate-400 bg-slate-50 border-slate-200'}`}>
                 {isQuantZenOn ? 'ON' : 'OFF'}
               </span>
             </div>
             
             <button className="flex items-center px-4 py-2 bg-gradient-to-r from-primary to-primary-container hover:bg-gradient-to-r from-primary to-primary-container-container text-white rounded-lg shadow-sm text-sm font-semibold transition-colors shrink-0">
                <span className="material-symbols-outlined mr-1.5" style={{ fontSize: 18 }}>add</span>
                New Products
             </button>
          </div>
        </header>

        {/* Content */}
        <main className="px-6 md:px-8 pb-8 min-h-screen">
          {children}
        </main>
      </div>

      {/* ─── QuantZen ON→OFF Confirmation Modal ───────────────────────────── */}
      {showDisableConfirm && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-amber-100 mx-auto">
              <span className="material-symbols-outlined text-amber-600 text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
            </div>
            <h3 className="mt-4 text-center text-xl font-extrabold text-gray-900">
              Disable QuantZen Protection?
            </h3>
            <p className="mt-3 text-center text-sm text-gray-500 leading-relaxed">
              Turning QuantZen OFF reverts all cryptographic layers to classical algorithms.
              Every active session becomes immediately vulnerable to quantum attacks.
            </p>
            <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-5 py-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-amber-700 text-center">
                ⚠ Not recommended during a live CISO demo
              </p>
            </div>
            <div className="mt-8 flex gap-3">
              <button
                onClick={cancelDisable}
                className="flex-1 rounded-xl border border-gray-200 py-3 text-xs font-black uppercase tracking-widest text-gray-400 hover:bg-gray-50 transition"
              >
                Keep ON
              </button>
              <button
                onClick={confirmDisable}
                className="flex-[2] rounded-xl py-3 text-xs font-black uppercase tracking-widest text-white bg-amber-600 hover:bg-amber-700 transition active:scale-95"
              >
                Confirm — Turn Off
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}