import { useEffect, useState } from 'react';
import { useAppStore } from '../store';

export default function SessionTimeoutModal() {
  const { sessionTimeoutVisible, setSessionTimeoutVisible, updateActivity, logout } = useAppStore();
  const [seconds, setSeconds] = useState(120);

  useEffect(() => {
    if (!sessionTimeoutVisible) { setSeconds(120); return; }
    const interval = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) { clearInterval(interval); logout(); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionTimeoutVisible]);

  if (!sessionTimeoutVisible) return null;

  const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-on-surface/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-surface-container-lowest rounded-xl overflow-hidden shadow-modal border border-outline-variant/20">
        {/* Urgent header bar */}
        <div className="bg-tertiary-container h-1.5 w-full" />
        <div className="p-10 text-center">
          <div className="mb-8 inline-flex items-center justify-center w-16 h-16 rounded-full bg-tertiary-container/10">
            <span className="material-symbols-outlined text-tertiary" style={{ fontSize: 40 }}>timer</span>
          </div>
          <h2 className="text-2xl font-bold font-manrope tracking-tight text-on-surface mb-3">
            Session Security Alert
          </h2>
          <p className="text-on-surface-variant leading-relaxed mb-10 px-4">
            Your session is about to expire due to inactivity. For your protection, you will be automatically signed out.
          </p>
          {/* Countdown */}
          <div className="mb-12">
            <div className="text-6xl font-black tracking-tighter text-on-surface tab-num">
              {mins}:{secs}
            </div>
            <div className="text-[10px] uppercase tracking-widest font-bold text-tertiary mt-2">
              Minutes Remaining
            </div>
          </div>
          {/* Actions */}
          <div className="flex flex-col gap-3">
            <button
              onClick={() => { updateActivity(); setSessionTimeoutVisible(false); }}
              className="btn-primary w-full py-4"
            >
              Stay Logged In
            </button>
            <button
              onClick={() => logout()}
              className="w-full py-4 bg-transparent text-secondary font-semibold hover:bg-secondary-container/30 rounded-xl transition-colors"
            >
              Sign Out Now
            </button>
          </div>
        </div>
        {/* Footer */}
        <div className="bg-surface-container-low px-10 py-4 flex justify-center items-center gap-2">
          <span className="material-symbols-outlined text-xs text-outline" style={{ fontSize: 14, fontVariationSettings: "'FILL' 1" }}>verified_user</span>
          <span className="text-[10px] uppercase tracking-widest font-medium text-slate-400">QuantKawach Protection Active</span>
        </div>
      </div>
    </div>
  );
}
