import { Link } from 'react-router-dom';

export default function AuthLayout({ children }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-8rem] top-[-7rem] h-[25rem] w-[25rem] rounded-full bg-blue-500/25 blur-3xl" />
        <div className="absolute bottom-[-10rem] right-[-8rem] h-[30rem] w-[30rem] rounded-full bg-cyan-400/20 blur-3xl" />
      </div>

      <header className="relative z-10 border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10">
              <span className="material-symbols-outlined text-blue-200">account_balance</span>
            </div>
            <div>
              <p className="font-headline text-lg font-black">Fake Bank</p>
              <p className="text-[10px] uppercase tracking-[0.24em] text-slate-300">Secure Access</p>
            </div>
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-300">TLS Protected Session</p>
        </div>
      </header>

      <main className="relative z-10 flex min-h-[calc(100vh-68px)] items-center justify-center px-4 py-10 sm:px-6">
        <div className="grid w-full max-w-5xl gap-6 md:grid-cols-2">
          <section className="hidden rounded-[32px] border border-white/15 bg-gradient-to-br from-blue-600/30 via-blue-500/10 to-cyan-400/20 p-8 md:block">
            <p className="text-[11px] uppercase tracking-[0.28em] text-blue-100/85">Trusted Banking</p>
            <h1 className="mt-4 font-headline text-4xl font-black leading-tight">Welcome to Fake Bank online banking.</h1>
            <p className="mt-4 text-sm leading-7 text-slate-200">
              Multi-step authentication protects every action, so you can bank securely with confidence.
            </p>
            <div className="mt-8 space-y-3 text-sm">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4">256-bit encryption tunnel active</div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4">Session scoring and transaction risk checks enabled</div>
            </div>
          </section>

          <section className="glass-card rounded-[32px] p-6 text-slate-900 shadow-blue-lg sm:p-8 md:p-10">
            {children}
            <div className="mt-8 border-t border-slate-200/70 pt-5 text-center text-xs text-slate-500">
              <Link to="/login" className="mx-2 hover:text-primary-container">Login</Link>
              <Link to="/register" className="mx-2 hover:text-primary-container">Register</Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
