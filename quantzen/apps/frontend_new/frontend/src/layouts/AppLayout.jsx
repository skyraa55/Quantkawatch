import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import useBankStore from '../store/bankStore';
import { formatDate, formatINR } from '../lib/format';

const NAV_ITEMS = [
  { icon: 'dashboard', label: 'Dashboard', path: '/dashboard' },
  { icon: 'account_balance_wallet', label: 'Accounts', path: '/accounts' },
  { icon: 'payments', label: 'Payments', path: '/payments' },
  { icon: 'credit_card', label: 'Cards', path: '/cards' },
  { icon: 'receipt_long', label: 'Bills', path: '/bills' },
  { icon: 'finance_mode', label: 'Loans', path: '/loans' },
  { icon: 'settings', label: 'Settings', path: '/settings' },
];

const MOBILE_ITEMS = NAV_ITEMS.filter((item) =>
  ['/dashboard', '/payments', '/cards', '/bills', '/settings'].includes(item.path)
);

function Icon({ name, filled = false, className = '' }) {
  return (
    <span className={`material-symbols-outlined ${filled ? 'material-symbols-filled' : ''} ${className}`}>
      {name}
    </span>
  );
}

function DefaultRightRail({ balance, transactions, creditCard, billers }) {
  const recentSpend = transactions
    .filter((txn) => Date.now() - new Date(txn.createdAt).getTime() < 30 * 24 * 60 * 60 * 1000)
    .reduce((sum, txn) => sum + txn.amount, 0);

  const foodSpend = transactions
    .filter((txn) => /gift|grocer|food|restaurant/i.test(txn.remarks || ''))
    .reduce((sum, txn) => sum + txn.amount, 0);

  const nextBill = [...billers].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0];
  const utilization = Math.round((creditCard.outstanding / creditCard.limit) * 100);

  return (
    <div className="space-y-4">
      <section className="rounded-[28px] border border-white/60 bg-white/80 p-5 shadow-card backdrop-blur-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-400">Live Summary</p>
            <h3 className="font-headline text-xl font-extrabold text-slate-900">Today&apos;s pulse</h3>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-primary-container">
            <Icon name="monitoring" className="text-xl" />
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Available balance</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-950">{formatINR(balance)}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-blue-50 p-4">
              <p className="text-slate-500">30 day spend</p>
              <p className="mt-1 font-bold text-slate-900">{formatINR(recentSpend)}</p>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-4">
              <p className="text-slate-500">Card util.</p>
              <p className="mt-1 font-bold text-slate-900">{utilization}%</p>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[28px] border border-slate-200/70 bg-slate-950 p-5 text-white shadow-card-lg">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10">
            <Icon name="auto_awesome" className="text-xl text-blue-200" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-blue-200/80">AI Insight</p>
            <h3 className="font-headline text-lg font-bold">Spending pattern</h3>
          </div>
        </div>
        <p className="text-sm leading-6 text-slate-200">
          {foodSpend > 0
            ? `You spent ${formatINR(foodSpend)} on social and food-related transfers recently.`
            : 'Your spending is healthy this week. Large transfers are clustered around bills and repayments.'}
        </p>
      </section>

      <section className="rounded-[28px] border border-white/60 bg-white/80 p-5 shadow-card backdrop-blur-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-400">Upcoming</p>
            <h3 className="font-headline text-lg font-bold text-slate-900">Watchlist</h3>
          </div>
          <Link
            to="/transactions"
            className="text-xs font-semibold text-primary-container transition hover:text-primary"
          >
            View History
          </Link>
        </div>

        <div className="space-y-3 text-sm">
          {nextBill && (
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <p className="font-semibold text-slate-900">{nextBill.name}</p>
              <p className="mt-1 text-slate-500">
                Due {new Date(nextBill.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </p>
              <p className="mt-2 font-bold text-slate-900">{formatINR(nextBill.amount)}</p>
            </div>
          )}
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <p className="font-semibold text-slate-900">Last card activity</p>
            <p className="mt-1 text-slate-500">{transactions[0] ? formatDate(transactions[0].createdAt) : 'No activity yet'}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function AppLayout({
  children,
  title,
  eyebrow,
  actions,
  rightRail,
  contentClassName = '',
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, balance, transactions, creditCard, billers } = useBankStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const firstName = (user?.fullName || 'Ayush').split(' ')[0];
  const activeItem = NAV_ITEMS.find((item) => location.pathname.startsWith(item.path));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#eef3f8] text-slate-900">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[-12rem] top-[-10rem] h-[28rem] w-[28rem] rounded-full bg-blue-200/45 blur-3xl" />
        <div className="absolute right-[-8rem] top-[6rem] h-[22rem] w-[22rem] rounded-full bg-cyan-200/35 blur-3xl" />
        <div className="absolute bottom-[-10rem] right-[10%] h-[24rem] w-[24rem] rounded-full bg-emerald-100/50 blur-3xl" />
      </div>

      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/60 bg-white/65 backdrop-blur-2xl">
        <div className="flex w-full items-center gap-3 px-3 py-3 sm:px-4 lg:px-4">
          <button
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            className="hidden h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white/90 text-slate-600 shadow-card-sm transition hover:bg-slate-100 lg:flex"
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            <Icon name={sidebarCollapsed ? 'left_panel_open' : 'left_panel_close'} className="text-[20px]" />
          </button>

          <Link to="/dashboard" className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1E3A8A] via-[#2554C7] to-[#34a4ff] text-white shadow-card">
              <Icon name="account_balance" filled className="text-[23px]" />
            </div>
            <div className="min-w-0">
              <p className="font-headline text-base font-black tracking-tight text-slate-950">Fake Bank</p>
              <p className="truncate text-[10px] uppercase tracking-[0.26em] text-slate-400">Personal Command Center</p>
            </div>
          </Link>

          <div className="hidden min-w-0 flex-1 items-center lg:flex">
            <div className="relative w-full max-w-2xl">
              <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder="Search payments, beneficiaries, billers"
                className="w-full rounded-full border border-slate-200/70 bg-white/85 py-2.5 pl-12 pr-4 text-sm text-slate-700 outline-none transition focus:border-primary-container focus:ring-4 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <button className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-white/60 bg-white/75 text-slate-600 shadow-card-sm transition hover:-translate-y-0.5 hover:text-primary-container">
              <Icon name="notifications" className="text-[22px]" />
              <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-rose-500" />
            </button>
            <Link
              to="/settings"
              className="flex items-center gap-2 rounded-xl border border-white/60 bg-white/80 px-2.5 py-1.5 shadow-card-sm transition hover:-translate-y-0.5"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white">
                {firstName.slice(0, 1)}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-sm font-semibold text-slate-900">{user?.fullName || 'Guest User'}</p>
                <p className="text-xs text-slate-500">{user?.customerId || 'FB-USER'}</p>
              </div>
            </Link>
          </div>
        </div>
      </header>

      <div className="relative mt-5 flex w-full gap-3 px-2 pb-28 pt-[78px] sm:px-3 lg:px-4">
        <aside
          className={`sticky top-[78px] hidden h-[calc(100vh-78px)] shrink-0 border-r border-slate-200/70 bg-slate-950 p-3 text-white shadow-card-xl transition-all duration-300 lg:flex lg:flex-col ${
            sidebarCollapsed ? 'w-[92px]' : 'w-[300px]'
          }`}
        >
          <div className={`mb-5 rounded-2xl border border-white/10 bg-white/5 p-3 ${sidebarCollapsed ? 'text-center' : ''}`}>
            {sidebarCollapsed ? (
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-blue-100">
                <Icon name="account_balance_wallet" className="text-[20px]" />
              </div>
            ) : (
              <>
                <p className="text-[10px] uppercase tracking-[0.22em] text-blue-200/70">Workspace</p>
                <h2 className="mt-2 font-headline text-lg font-black leading-tight">
                  {firstName}&apos;s bank
                </h2>
                <p className="mt-1.5 text-xs text-slate-300">Track balances and move money in one place.</p>
              </>
            )}
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  title={item.label}
                  className={`group flex items-center rounded-xl px-3 py-2.5 text-sm transition ${
                    active
                      ? 'bg-white text-slate-950 shadow-card'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${active ? 'bg-blue-50 text-primary-container' : 'bg-white/5 text-slate-300'} ${sidebarCollapsed ? 'mx-auto' : ''}`}>
                    <Icon name={item.icon} filled={active} className="text-[22px]" />
                  </div>
                  {!sidebarCollapsed && (
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{item.label}</p>
                      <p className={`text-xs ${active ? 'text-slate-500' : 'text-slate-400'}`}>
                        {item.label === 'Payments' ? 'UPI, IMPS, NEFT, RTGS' : item.label === 'Cards' ? 'Freeze, limits, activity' : 'Manage your banking flow'}
                      </p>
                    </div>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto space-y-3">
            {!sidebarCollapsed && (
              <div className="rounded-2xl bg-gradient-to-br from-blue-600 via-blue-500 to-cyan-400 p-3.5 text-white">
                <p className="text-[10px] uppercase tracking-[0.22em] text-blue-100/80">Simulator Mode</p>
                <p className="mt-1.5 text-xs font-semibold">Realtime-feeling UI with local playback.</p>
              </div>
            )}
            <button
              onClick={handleLogout}
              title="Logout"
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
            >
              <Icon name="logout" className="text-lg" />
              {!sidebarCollapsed && 'Logout'}
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          {(title || eyebrow || actions) && (
            <section className="mb-6 rounded-[30px] border border-white/60 bg-white/75 p-5 shadow-card backdrop-blur-xl sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  {eyebrow && (
                    <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-400">{eyebrow}</p>
                  )}
                  {title && (
                    <h1 className="mt-2 font-headline text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
                      {title}
                    </h1>
                  )}
                  <p className="mt-2 text-[13px] text-slate-500">
                    {activeItem?.label || 'Overview'} workspace for {user?.fullName || 'your profile'}.
                  </p>
                </div>
                {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
              </div>
            </section>
          )}

          <div className={contentClassName || ''}>{children}</div>
        </main>

        <aside className="sticky top-[108px] hidden h-fit w-[320px] shrink-0 xl:block">
          {rightRail || (
            <DefaultRightRail
              balance={balance}
              transactions={transactions}
              creditCard={creditCard}
              billers={billers}
            />
          )}
        </aside>
      </div>

      <nav className="fixed inset-x-3 bottom-3 z-50 rounded-[30px] border border-white/70 bg-white/80 p-2 shadow-card-lg backdrop-blur-xl lg:hidden">
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_ITEMS.map((item) => {
            const active = location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center justify-center rounded-[22px] px-2 py-3 text-[11px] font-semibold ${
                  active ? 'bg-slate-950 text-white' : 'text-slate-500'
                }`}
              >
                <Icon name={item.icon} filled={active} className="text-[22px]" />
                <span className="mt-1">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
