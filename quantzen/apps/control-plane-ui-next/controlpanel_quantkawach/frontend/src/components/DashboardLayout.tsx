import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAppStore, ALL_PAGES } from '../store';

interface Props { children: ReactNode; }

export default function DashboardLayout({ children }: Props) {
  const { logout, userRole, userName, userPermissions } = useAppStore();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const location = useLocation();

  // Super admins see ALL pages + admin management
  // Regular admins see only their permitted pages
  const visiblePages = userRole === 'super-admin'
    ? [...ALL_PAGES, { slug: 'admin-management', label: 'Admin Management', icon: 'admin_panel_settings' }]
    : ALL_PAGES.filter(p => userPermissions.includes(p.slug));

  const NAV_ITEMS = visiblePages.map(p => ({
    icon: p.icon,
    label: p.label,
    to: `/${p.slug}`,
  }));

  const getActiveLabel = () => {
    const item = NAV_ITEMS.find((n) => n.to === location.pathname);
    return item?.label ?? 'QuantKawach';
  };

  const sidebarWidth = isCollapsed ? 'w-20' : 'w-64';
  const mainOffset = isCollapsed ? 'md:ml-20' : 'md:ml-64';

  return (
    <div className="flex min-h-screen bg-surface font-inter">
      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-50 md:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed left-0 top-0 h-full z-50 flex flex-col bg-white border-r border-slate-200/50 shadow-sm transition-all duration-300
        ${sidebarWidth}
        ${isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* Logo / Brand */}
        <div className={`flex items-center transition-all ${isCollapsed ? 'justify-center py-4' : 'justify-between px-5 py-4'} border-b border-slate-100`}>
          {!isCollapsed && (
            <div className="flex items-center gap-3 overflow-hidden min-w-0">
              <img src="/logo.png" alt="QuantKawach" className="h-9 w-auto rounded-lg object-contain flex-shrink-0" />
            </div>
          )}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden md:flex p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors flex-shrink-0"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              {isCollapsed ? 'menu_open' : 'menu'}
            </span>
          </button>
          <button
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Role badge */}
        {!isCollapsed && (
          <div className="px-4 pt-3 pb-1">
            {userRole === 'super-admin' ? (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-lg">
                <span className="material-symbols-outlined text-amber-600" style={{ fontSize: 14, fontVariationSettings: "'FILL' 1" }}>shield_with_heart</span>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-700">Super Admin</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 border border-blue-100 rounded-lg">
                <span className="material-symbols-outlined text-primary" style={{ fontSize: 14, fontVariationSettings: "'FILL' 1" }}>admin_panel_settings</span>
                <span className="text-[10px] font-black uppercase tracking-widest text-primary">Admin</span>
              </div>
            )}
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-0.5 mt-2 overflow-y-auto no-scrollbar py-2">
          {/* Section: Admin Management (super admin only, at top) */}
          {userRole === 'super-admin' && (
            <>
              <div className={`px-3 py-1 ${isCollapsed ? 'hidden' : ''}`}>
                <span className="text-[9px] font-black uppercase tracking-widest text-amber-400">Administration</span>
              </div>
              <NavLink
                to="/admin-management"
                onClick={() => setIsMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-150 text-sm font-medium group relative ${
                    isActive
                      ? 'text-amber-700 bg-amber-50 font-semibold border-l-4 border-amber-500 rounded-l-none'
                      : 'text-amber-600/70 hover:text-amber-700 hover:bg-amber-50/70 border-l-4 border-transparent'
                  } ${isCollapsed ? 'justify-center px-0' : ''}`
                }
              >
                <span className="material-symbols-outlined" style={{ fontSize: 19 }}>admin_panel_settings</span>
                <span className={`transition-all duration-300 whitespace-nowrap overflow-hidden ${isCollapsed ? 'w-0 opacity-0 hidden' : 'w-auto opacity-100'}`}>
                  Admin Management
                </span>
                {isCollapsed && (
                  <div className="absolute left-full ml-4 px-3 py-1 bg-slate-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-[100] shadow-xl border border-white/10 font-bold tracking-wide uppercase">
                    Admin Management
                  </div>
                )}
              </NavLink>
              <div className={`px-3 pb-1 pt-3 ${isCollapsed ? 'hidden' : ''}`}>
                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Control Panel</span>
              </div>
            </>
          )}

          {ALL_PAGES.filter(p => userRole === 'super-admin' || userPermissions.includes(p.slug)).map(({ slug, icon, label }) => (
            <NavLink
              key={slug}
              to={`/${slug}`}
              onClick={() => setIsMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-150 text-sm font-medium group relative ${
                  isActive
                    ? 'text-blue-700 bg-blue-50 font-semibold border-l-4 border-blue-700 rounded-l-none'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80 border-l-4 border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`
              }
            >
              <span className="material-symbols-outlined" style={{ fontSize: 19 }}>{icon}</span>
              <span className={`transition-all duration-300 whitespace-nowrap overflow-hidden ${isCollapsed ? 'w-0 opacity-0 hidden' : 'w-auto opacity-100'}`}>
                {label}
              </span>
              {isCollapsed && (
                <div className="absolute left-full ml-4 px-3 py-1 bg-slate-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-[100] shadow-xl border border-white/10 font-bold tracking-wide uppercase">
                  {label}
                </div>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Bottom: Security Score + Sign Out */}
        <div className={`p-3 mt-auto border-t border-slate-100 flex flex-col gap-2 transition-all ${isCollapsed ? 'items-center px-2' : ''}`}>
          {!isCollapsed && (
            <div className="bg-blue-50 px-4 py-3 rounded-xl w-full">
              <p className="text-[9px] font-black text-blue-700 uppercase tracking-widest mb-1">Security Score</p>
              <div className="flex items-end gap-2">
                <span className="text-xl font-bold font-manrope text-blue-800 leading-none">98.4</span>
                <span className="text-xs font-medium text-blue-600 mb-0.5">Optimal</span>
              </div>
              <div className="h-1 w-full bg-blue-200 rounded-full mt-2">
                <div className="h-full bg-primary rounded-full" style={{ width: '98.4%' }} />
              </div>
            </div>
          )}
          {!isCollapsed && (
            <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-100 w-full min-w-0">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white text-[10px] font-black flex-shrink-0">
                {userName ? userName.slice(0, 2).toUpperCase() : 'QK'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-800 truncate">{userName || 'Super Admin'}</p>
                <p className="text-[9px] text-slate-400 capitalize">{userRole?.replace('-', ' ') ?? 'admin'}</p>
              </div>
            </div>
          )}
          <button
            onClick={logout}
            className={`flex items-center justify-center gap-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-500 rounded-lg ${isCollapsed ? 'w-10 h-10 p-0' : 'w-full py-2 px-4 text-xs font-semibold'}`}
            title="Sign Out"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 17 }}>logout</span>
            {!isCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Wrapper */}
      <div className={`flex flex-col flex-1 transition-all duration-300 ${mainOffset}`}>
        {/* Topbar */}
        <header className={`fixed top-0 right-0 z-30 flex justify-between items-center px-4 md:px-6 h-14 bg-white/90 backdrop-blur-xl border-b border-slate-200/50 shadow-sm transition-all duration-300 ${isCollapsed ? 'left-0 md:left-20' : 'left-0 md:left-64'}`}>
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              onClick={() => setIsMobileOpen(true)}
              className="md:hidden p-2 hover:bg-slate-100 rounded-lg text-slate-600 shrink-0"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 22 }}>menu</span>
            </button>
            {/* Mobile logo in topbar - always */}
            <div className="md:hidden flex items-center shrink-0">
              <img src="/logo.png" alt="Logo" className="h-7 w-auto rounded-md object-contain" />
            </div>
            {/* Desktop logo - only visible when sidebar is collapsed */}
            {isCollapsed && (
              <div className="hidden md:flex items-center shrink-0">
                <img src="/logo.png" alt="Logo" className="h-8 w-auto rounded-md object-contain" />
              </div>
            )}
            <div className="relative w-full max-w-[140px] md:max-w-56 hidden sm:block">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" style={{ fontSize: 14 }}>search</span>
              <input
                className="w-full bg-slate-100/60 border-none rounded-full pl-8 pr-4 py-1.5 text-xs focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                placeholder="Search..."
                type="text"
              />
            </div>
            <div className="hidden sm:flex items-center gap-2 text-sm font-semibold text-on-surface truncate">
              <span className="material-symbols-outlined text-primary" style={{ fontSize: 14 }}>chevron_right</span>
              <span className="truncate text-sm">{getActiveLabel()}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            {/* Role badge in topbar */}
            <div className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
              userRole === 'super-admin'
                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                : 'bg-blue-50 text-primary border border-blue-100'
            }`}>
              <span className="material-symbols-outlined" style={{ fontSize: 12, fontVariationSettings: "'FILL' 1" }}>
                {userRole === 'super-admin' ? 'shield_with_heart' : 'admin_panel_settings'}
              </span>
              {userRole === 'super-admin' ? 'Super Admin' : 'Admin'}
            </div>
            <div className="h-5 w-[1px] bg-slate-200 hidden sm:block" />
            <span className="material-symbols-outlined text-slate-400 hover:text-slate-700 cursor-pointer hidden sm:block" style={{ fontSize: 18 }}>notifications</span>
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white text-[11px] font-black shadow-soft cursor-pointer">
              {userName ? userName.slice(0, 2).toUpperCase() : 'QK'}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="mt-14 p-4 md:p-7 min-h-screen">
          {children}
        </main>

        {/* Footer */}
        <footer className="px-4 md:px-7 flex flex-col md:flex-row justify-between items-center py-4 border-t border-slate-200/50 bg-slate-50 gap-3">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="" className="h-5 w-auto opacity-50" />
            <span className="font-inter text-[10px] tracking-wide text-slate-400 uppercase">© 2026 QuantKawach. Quantum-Grade Security.</span>
          </div>
          <div className="flex gap-4 md:gap-6">
            {['Privacy', 'Terms', 'Compliance'].map((l) => (
              <a key={l} href="#" className="font-inter text-[10px] tracking-wide text-slate-400 uppercase hover:text-blue-600">{l}</a>
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
}
