import { Link } from 'react-router-dom';

export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#f8fafc] p-6 relative overflow-hidden">
      {/* Dynamic Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none overflow-hidden">
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px]" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-blue-500/5 rounded-full blur-[120px]" />
      </div>

      <div className="w-full max-w-[1200px] grid grid-cols-1 lg:grid-cols-2 bg-white rounded-[3rem] shadow-2xl overflow-hidden relative z-10 border border-slate-100">
        
        {/* Visual Panel (Left) */}
        <div className="hidden lg:flex brand-gradient p-16 flex-col justify-between text-white relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10" />
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-12">
              <div className="h-12 w-12 rounded-2xl bg-white flex items-center justify-center shadow-lg">
                <span className="material-symbols-outlined text-primary text-3xl font-black">bolt</span>
              </div>
              <h1 className="text-2xl font-black tracking-tighter uppercase">Fakebank<span className="opacity-60 ml-2 font-light">Hub</span></h1>
            </div>
            
            <div className="space-y-6 max-w-sm">
              <h2 className="text-5xl font-black leading-[1.1] tracking-tight">The Future of Digital Banking.</h2>
              <p className="text-lg font-medium text-white/70">Experience a high-fidelity simulator designed for developers and fintech enthusiasts.</p>
            </div>
          </div>

          <div className="relative z-10">
            <div className="flex items-center gap-4 p-6 rounded-[2rem] bg-white/10 backdrop-blur-md border border-white/10">
              <div className="h-12 w-12 rounded-full bg-emerald-400/20 flex items-center justify-center border border-emerald-400/20">
                <span className="material-symbols-outlined text-emerald-400">verified_user</span>
              </div>
              <div>
                <p className="text-sm font-black uppercase tracking-widest">Secure Session</p>
                <p className="text-xs font-medium text-white/60">256-bit AES Encryption Active</p>
              </div>
            </div>
          </div>
        </div>

        {/* Content Panel (Right) */}
        <div className="p-8 sm:p-12 md:p-20 flex flex-col justify-center bg-white relative">
          <div className="lg:hidden flex items-center gap-2 mb-12">
            <span className="material-symbols-outlined text-primary text-3xl font-black">bolt</span>
            <span className="text-xl font-black uppercase tracking-tighter text-slate-900">Fakebank</span>
          </div>

          <div className="w-full">
            {children}
          </div>

          <div className="mt-16 pt-8 border-t border-slate-50 flex items-center justify-between opacity-40 grayscale group-hover:grayscale-0 transition-all">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">© 2026 Fakebank Simulator</p>
            <div className="flex gap-4">
              <span className="material-symbols-outlined text-lg">shield</span>
              <span className="material-symbols-outlined text-lg">fingerprint</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
