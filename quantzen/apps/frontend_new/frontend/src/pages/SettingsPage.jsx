import { useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import useBankStore from '../store/bankStore';
import { useToast } from '../hooks/use-toast';
import { formatDate } from '../lib/format';

export default function SettingsPage() {
  const { toast } = useToast();
  const { user, security, devices, updateProfile, updateSecurity } = useBankStore();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    mobile: user?.mobile || '',
    changePassword: '',
  });

  const saveSettings = async () => {
    const profileResult = await updateProfile({ fullName: form.fullName, email: form.email, mobile: form.mobile });
    if (!profileResult.ok) {
      toast({ title: 'Update failed', description: profileResult.message || 'Unable to save profile.', variant: 'destructive' });
      return;
    }
    if (form.changePassword) {
      const securityResult = await updateSecurity({ passwordUpdatedAt: new Date().toISOString() });
      if (!securityResult.ok) {
        toast({ title: 'Security update failed', description: securityResult.message || 'Unable to save security settings.', variant: 'destructive' });
        return;
      }
    }
    toast({ title: 'Settings saved', description: 'Profile and security preferences updated.' });
  };

  const toggleTwoFactor = async () => {
    const result = await updateSecurity({ twoFactorEnabled: !security.twoFactorEnabled });
    if (!result.ok) {
      toast({ title: 'Security update failed', description: result.message || 'Unable to update 2FA.', variant: 'destructive' });
    }
  };

  return (
    <AppLayout eyebrow="Profile" title="Settings & Security">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card lg:col-span-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Profile Info</p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Name" value={form.fullName} onChange={(value) => setForm((prev) => ({ ...prev, fullName: value }))} />
            <Input label="Email" value={form.email} onChange={(value) => setForm((prev) => ({ ...prev, email: value }))} />
            <Input label="Phone" value={form.mobile} onChange={(value) => setForm((prev) => ({ ...prev, mobile: value }))} />
            <Input label="Change Password" type="password" value={form.changePassword} onChange={(value) => setForm((prev) => ({ ...prev, changePassword: value }))} />
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Security</p>
            <label className="mt-3 flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm">
              <span>Two-factor authentication</span>
              <button
                onClick={toggleTwoFactor}
                className={`h-7 w-12 rounded-full p-1 ${security.twoFactorEnabled ? 'bg-emerald-500' : 'bg-slate-300'}`}
              >
                <span className={`block h-5 w-5 rounded-full bg-white transition ${security.twoFactorEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </label>
            <p className="mt-2 text-xs text-slate-500">Password updated: {formatDate(security.passwordUpdatedAt)}</p>
          </div>

          <button onClick={saveSettings} className="brand-gradient mt-6 rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-blue">
            Save Changes
          </button>
        </section>

        <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Trusted Devices</p>
          <div className="mt-3 space-y-3">
            {devices.map((device) => (
              <div key={device.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p className="font-semibold text-slate-900">{device.name}</p>
                <p className="text-slate-500">{device.location}</p>
                <p className="text-xs text-slate-400">Last active: {formatDate(device.lastActiveAt)}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}

function Input({ label, value, onChange, type = 'text' }) {
  return (
    <div>
      <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-primary-container focus:ring-4 focus:ring-blue-100"
      />
    </div>
  );
}
