import { useState } from 'react';
import { useAppStore } from '../store';

export default function DeviceTrustPage() {
  const { setAuthStep } = useAppStore();
  const [trustLevel, setTrustLevel] = useState<'personal' | 'onetime'>('personal');

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface antialiased">
      {/* Header */}
      <header className="w-full sticky top-0 z-50 bg-gray-50">
        <div className="flex justify-between items-center max-w-7xl mx-auto px-8 h-20">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="QuantKawach" className="h-8 w-auto rounded-lg" />
          </div>
          <nav className="hidden md:flex items-center gap-8">
            {['Security', 'Intelligence', 'Support'].map((l) => (
              <a key={l} href="#" className="text-gray-500 hover:text-primary font-medium tracking-tight transition-colors text-sm">{l}</a>
            ))}
          </nav>
          <button className="px-6 py-2.5 bg-gradient-to-r from-primary to-primary-container text-on-primary rounded-2xl font-semibold text-sm tracking-tight cursor-pointer transition-all active:scale-95 hover:opacity-90">
            Enterprise Access
          </button>
        </div>
        <div className="h-px w-full bg-gradient-to-r from-transparent via-outline-variant/20 to-transparent" />
      </header>

      <main className="min-h-[calc(100vh-80px-100px)] flex items-center justify-center py-20 px-6">
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Branding side */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold tracking-widest uppercase">
                Identity Verification
              </span>
              <h1 className="text-5xl font-extrabold tracking-tighter leading-tight text-on-background font-manrope">
                Securing Your <span className="text-primary">Quant</span> Access.
              </h1>
              <p className="text-on-surface-variant leading-relaxed text-lg">
                We noticed a login attempt from a new device. To maintain the integrity of your digital vault, please verify this activity.
              </p>
            </div>
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-4 p-4 rounded-2xl bg-surface-container-low">
                <span className="material-symbols-outlined text-primary p-2 bg-surface-container-lowest rounded-lg">shield_lock</span>
                <div>
                  <p className="font-bold text-sm">Military-Grade Encryption</p>
                  <p className="text-xs text-on-surface-variant">Your device fingerprint is hashed and secured.</p>
                </div>
              </div>
              <div className="flex items-start gap-4 p-4 rounded-2xl bg-surface-container-low">
                <span className="material-symbols-outlined text-primary p-2 bg-surface-container-lowest rounded-lg">verified_user</span>
                <div>
                  <p className="font-bold text-sm">NIST Compliant Protocols</p>
                  <p className="text-xs text-on-surface-variant">Post-quantum cryptography standards in effect.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Device trust card */}
          <div className="lg:col-span-7">
            <div className="relative group">
              {/* Atmospheric glow */}
              <div className="absolute -inset-1 bg-gradient-to-r from-primary/20 to-primary-container/20 rounded-3xl blur opacity-75 group-hover:opacity-100 transition duration-1000" />
              <div className="relative bg-surface-container-lowest rounded-3xl overflow-hidden shadow-2xl">
                {/* Header banner */}
                <div className="bg-gradient-to-r from-primary to-primary-container text-on-primary px-8 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined" style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}>privacy_tip</span>
                    <span className="font-bold tracking-tight">New Device Detected</span>
                  </div>
                  <span className="text-[10px] font-black tracking-widest uppercase opacity-80">Ref: QV-992-X</span>
                </div>

                <div className="p-8 space-y-8">
                  {/* Device visualization */}
                  <div className="flex items-center gap-6">
                    <div className="w-20 h-20 rounded-2xl bg-surface-container-high flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary" style={{ fontSize: 40 }}>laptop_mac</span>
                    </div>
                    <div className="flex-1">
                      <h2 className="text-2xl font-bold tracking-tight text-on-background font-manrope">Linux Desktop</h2>
                      <p className="text-on-surface-variant font-medium">Detected Hardware Signature</p>
                    </div>
                  </div>

                  {/* Metadata grid */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-surface-container-low space-y-1">
                      <span className="text-[10px] font-bold text-primary tracking-widest uppercase">Location</span>
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined" style={{ fontSize: 14 }}>location_on</span>
                        <p className="font-semibold text-sm">India</p>
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-surface-container-low space-y-1">
                      <span className="text-[10px] font-bold text-primary tracking-widest uppercase">Browser</span>
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined" style={{ fontSize: 14 }}>language</span>
                        <p className="font-semibold text-sm">Chrome</p>
                      </div>
                    </div>
                  </div>

                  {/* Map placeholder */}
                  <div className="relative h-32 rounded-2xl overflow-hidden bg-surface-container-high flex items-center justify-center">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-primary-container/5" />
                    <div className="relative flex flex-col items-center gap-2">
                      <div className="w-4 h-4 bg-gradient-to-r from-primary to-primary-container rounded-full animate-ping absolute" />
                      <div className="w-3 h-3 bg-gradient-to-r from-primary to-primary-container border-2 border-white rounded-full" />
                    </div>
                    <div className="absolute bottom-2 right-3 text-[10px] font-mono text-outline">28.6139°N, 77.2090°E</div>
                  </div>

                  {/* Trust level options */}
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Select Trust Level</p>
                    <label
                      className={`flex items-center p-4 rounded-2xl cursor-pointer border-2 transition-all ${trustLevel === 'personal' ? 'border-primary bg-gradient-to-r from-primary to-primary-container-fixed/30' : 'border-transparent bg-surface-container hover:bg-surface-container-high'}`}
                    >
                      <input type="radio" name="trust" className="hidden" checked={trustLevel === 'personal'} onChange={() => setTrustLevel('personal')} />
                      <div className="flex flex-col flex-1">
                        <span className="font-bold text-on-background">This is my personal device</span>
                        <span className="text-xs text-on-surface-variant">Remember this device for 30 days. High-trust access.</span>
                      </div>
                      <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: trustLevel === 'personal' ? "'FILL' 1" : "'FILL' 0" }}>
                        {trustLevel === 'personal' ? 'check_circle' : 'circle'}
                      </span>
                    </label>
                    <label
                      className={`flex items-center p-4 rounded-2xl cursor-pointer border-2 transition-all ${trustLevel === 'onetime' ? 'border-primary bg-gradient-to-r from-primary to-primary-container-fixed/30' : 'border-transparent bg-surface-container hover:bg-surface-container-high'}`}
                    >
                      <input type="radio" name="trust" className="hidden" checked={trustLevel === 'onetime'} onChange={() => setTrustLevel('onetime')} />
                      <div className="flex flex-col flex-1">
                        <span className="font-bold text-on-background">One-time access</span>
                        <span className="text-xs text-on-surface-variant">Don't trust. Require 2FA for every login on this device.</span>
                      </div>
                      <span className="material-symbols-outlined text-outline" style={{ fontVariationSettings: trustLevel === 'onetime' ? "'FILL' 1" : "'FILL' 0" }}>
                        {trustLevel === 'onetime' ? 'check_circle' : 'circle'}
                      </span>
                    </label>
                  </div>

                  {/* Actions */}
                  <div className="pt-4 space-y-4">
                    <button
                      onClick={() => setAuthStep('dashboard')}
                      className="btn-primary w-full py-4 text-lg"
                    >
                      Confirm & Access Vault
                    </button>
                    <button className="w-full py-3 text-error font-bold text-sm tracking-tight hover:bg-error-container/20 rounded-2xl transition-colors">
                      Report Unauthorized Activity
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-gray-200/20 bg-gray-50">
        <div className="flex flex-col md:flex-row justify-between items-center max-w-7xl mx-auto px-8 py-8 gap-4">
          <div className="text-[10px] uppercase tracking-widest font-medium text-gray-400">© 2026 QUANTKAWACH SECURE SYSTEMS. ALL RIGHTS RESERVED.</div>
          <div className="flex gap-6">
            {['Privacy Policy', 'Terms of Service', 'Security Audit', 'Regulatory Disclosure'].map((l) => (
              <a key={l} href="#" className="text-[10px] uppercase tracking-widest font-medium text-gray-400 hover:text-primary transition-colors">{l}</a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
