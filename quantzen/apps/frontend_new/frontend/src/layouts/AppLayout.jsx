import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import useBankStore from '../store/bankStore';

const NAV_ITEMS = [
  { icon: 'dashboard',      label: 'Dashboard',    path: '/dashboard'    },
  { icon: 'account_balance', label: 'Accounts',     path: '/accounts'     },
  { icon: 'receipt_long',   label: 'Transactions', path: '/transactions' },
  { icon: 'payments',       label: 'Payments',     path: '/payments'     },
  { icon: 'credit_card',    label: 'Cards',        path: '/cards'        },
  { icon: 'person',         label: 'Profile',      path: '/profile'      },
];

const BOTTOM_NAV = [
  { icon: 'dashboard',    label: 'Home',      path: '/dashboard'    },
  { icon: 'swap_horiz',   label: 'Transfers', path: '/payments'     },
  { icon: 'mail',         label: 'Activity',  path: '/transactions' },
  { icon: 'credit_card',  label: 'Cards',     path: '/cards'        },
  { icon: 'person',       label: 'Account',   path: '/accounts'     },
];

function Icon({ name, filled = false, className = '' }) {
  return (
    <span className={`material-symbols-outlined select-none ${filled ? 'material-symbols-filled' : ''} ${className}`}>
      {name}
    </span>
  );
}

export default function AppLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useBankStore();

  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);

  const handleLogout = () => { logout(); navigate('/login'); };
  const initial = (user?.fullName || 'U')[0].toUpperCase();

  // Map route to Title/Eyebrow
  const getHeaderInfo = () => {
    const path = location.pathname;
    if (path.startsWith('/dashboard')) return { title: 'Dashboard', eyebrow: 'Overview' };
    if (path.startsWith('/accounts')) return { title: 'Accounts', eyebrow: 'Finance' };
    if (path.startsWith('/transactions')) return { title: 'Ledger', eyebrow: 'Activity' };
    if (path.startsWith('/payments')) return { title: 'Payments', eyebrow: 'Transfers' };
    if (path.startsWith('/cards')) return { title: 'Card Management', eyebrow: 'Cards' };
    if (path.startsWith('/profile') || path.startsWith('/settings')) return { title: 'Account Settings', eyebrow: 'Profile' };
    return { title: 'Fakebank', eyebrow: 'Digital Hub' };
  };

  const { title, eyebrow } = getHeaderInfo();

  return (
    <div className="flex h-screen w-full bg-[#f8fafc] overflow-hidden font-sans text-slate-900">
      
      {/* ── SIDEBAR ── */}
      <aside 
        className={`hidden lg:flex flex-col border-r border-slate-200 bg-white transition-all duration-500 ease-in-out relative z-30 ${collapsed ? 'w-20' : 'w-72'}`}
      >
        {/* Brand Zone */}
        <div className={`h-20 flex items-center border-b border-slate-50 shrink-0 transition-all duration-500 ${collapsed ? 'justify-center px-0' : 'px-8'}`}>
          <Link to="/dashboard" className="flex items-center gap-3.5 overflow-hidden">
            <div className="h-10 w-10 rounded-[1.25rem] brand-gradient flex items-center justify-center text-white shrink-0 shadow-lg shadow-orange-500/20 active:scale-95 transition-transform">
              <Icon name="bolt" filled className="text-2xl" />
            </div>
            {!collapsed && (
              <div className="flex flex-col">
                <span className="font-headline text-[19px] font-black tracking-tight text-slate-900 leading-none">
                  FAKEBANK
                </span>
                <span className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-400 mt-1">
                  Digital Hub
                </span>
              </div>
            )}
          </Link>
        </div>

        {/* Main Nav */}
        <nav className="flex-1 py-8 px-4 space-y-2 overflow-y-auto custom-scrollbar">
          {NAV_ITEMS.map((item) => {
            const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center h-12 rounded-2xl transition-all duration-300 group relative ${
                  active 
                    ? 'bg-slate-900 text-white shadow-xl shadow-slate-200' 
                    : 'text-slate-400 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className={`w-12 flex items-center justify-center shrink-0`}>
                  <Icon name={item.icon} filled={active} className={`text-[24px] ${active ? 'scale-110' : 'group-hover:scale-110'} transition-transform duration-300`} />
                </div>
                {!collapsed && (
                  <span className="ml-1 text-[14px] font-bold tracking-tight whitespace-nowrap">
                    {item.label}
                  </span>
                )}
                
                {active && !collapsed && (
                  <div className="absolute right-4 h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                )}

                {collapsed && (
                  <div className="absolute left-full ml-6 px-3 py-2 bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest rounded-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-300 translate-x-[-10px] group-hover:translate-x-0 shadow-2xl z-50">
                    {item.label}
                  </div>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="p-4 border-t border-slate-50 space-y-2">
          <button className="flex items-center h-12 w-full rounded-2xl text-slate-400 hover:bg-slate-50 hover:text-slate-900 transition-all group">
            <div className="w-12 flex items-center justify-center shrink-0">
              <Icon name="help" className="text-[24px]" />
            </div>
            {!collapsed && <span className="ml-1 text-[14px] font-bold tracking-tight">Support</span>}
          </button>
          <button onClick={handleLogout} className="flex items-center h-12 w-full rounded-2xl text-slate-400 hover:bg-red-50 hover:text-red-600 transition-all group">
            <div className="w-12 flex items-center justify-center shrink-0">
              <Icon name="logout" className="text-[24px]" />
            </div>
            {!collapsed && <span className="ml-1 text-[14px] font-bold tracking-tight">Sign Out</span>}
          </button>
        </div>

        {/* Toggle Button */}
        <button 
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-4 top-16 h-8 w-8 rounded-full bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-primary shadow-lg hover:border-primary/30 transition-all z-40 active:scale-90"
        >
          <Icon name={collapsed ? 'chevron_right' : 'chevron_left'} className="text-base" />
        </button>
      </aside>

      {/* ── MAIN CONTENT ── */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        
        {/* Top Header */}
        <header className="h-16 md:h-20 border-b border-slate-50 bg-white/80 backdrop-blur-xl flex items-center justify-between px-4 md:px-8 shrink-0 z-20 sticky top-0">
          <div className="flex items-center gap-4">
            <div className="flex flex-col">
              <span className="text-[9px] md:text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 mb-0.5 md:mb-1">{eyebrow}</span>
              <h1 className="text-lg md:text-xl font-black text-slate-900 tracking-tight leading-none">{title}</h1>
            </div>
          </div>

          {/* Center Navigation Tabs (Desktop only) */}
          <nav className="hidden xl:flex items-center gap-1 bg-slate-50 p-1 rounded-2xl border border-slate-100">
            {NAV_ITEMS.map((item) => {
              const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
              return (
                <Link 
                  key={item.path} 
                  to={item.path} 
                  className={`px-5 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${active ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400 hover:text-slate-900'}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 md:gap-4">
            <div className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-50 border border-slate-100">
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Secure Session</span>
            </div>

            <button className="h-10 w-10 md:h-12 md:w-12 flex items-center justify-center rounded-2xl text-slate-400 hover:bg-slate-50 hover:text-slate-900 transition-all relative group shadow-sm bg-white border border-slate-100">
              <Icon name="notifications" className="text-[20px] md:text-[24px] group-hover:rotate-12 transition-transform" />
              <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-primary border-2 border-white shadow-sm" />
            </button>

            <div className="h-8 md:h-10 w-px bg-slate-100 mx-1 md:mx-2" />

            <Link to="/profile" className="flex items-center gap-3 pl-1 md:pl-2 group">
              <div className="flex flex-col items-end hidden xs:flex transition-transform group-hover:-translate-x-1">
                <span className="text-xs md:text-sm font-black text-slate-900 leading-none">{user?.fullName || 'User'}</span>
                <span className="text-[9px] md:text-[10px] font-black text-primary mt-1 md:mt-1.5 uppercase tracking-widest leading-none">Elite Member</span>
              </div>
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-gradient-to-br from-slate-800 to-black text-white flex items-center justify-center font-black shadow-xl border border-white/10 text-base md:text-lg group-hover:scale-105 transition-all group-hover:shadow-primary/20">
                {initial}
              </div>
            </Link>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 pb-28 lg:pb-10 bg-[#f8fafc]/50">
          <div key={location.pathname} className="w-full animate-fade-up">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Nav */}
        <nav className="fixed bottom-0 inset-x-0 h-16 md:h-20 bg-white/95 backdrop-blur-xl border-t border-slate-50 lg:hidden flex items-center justify-around px-2 z-50 safe-area-inset-bottom shadow-[0_-10px_30px_rgba(0,0,0,0.02)]">
          {BOTTOM_NAV.map((item) => {
            const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
            return (
              <Link key={item.path} to={item.path} className={`flex flex-col items-center justify-center gap-1 min-w-[64px] transition-all active:scale-90 ${active ? 'text-primary' : 'text-slate-400'}`}>
                <Icon name={item.icon} filled={active} className={`text-[22px] md:text-[26px] ${active ? 'drop-shadow-[0_0_8px_rgba(255,91,55,0.2)]' : ''}`} />
                <span className="text-[8px] md:text-[9px] font-black uppercase tracking-widest">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
