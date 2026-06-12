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

 const saveSettings = () => {
 updateProfile({ fullName: form.fullName, email: form.email, mobile: form.mobile });
 if (form.changePassword) {
 updateSecurity({ passwordUpdatedAt: new Date().toISOString() });
 }
 toast({ title: 'Settings saved', description: 'Profile and security preferences updated.' });
 };

 return (
 <AppLayout eyebrow="Profile" title="Settings & Security">
 <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
 <section className="rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-card lg:col-span-2">
 <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-slate-400 ">Profile Info</p>
 <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
 <Input label="Name" value={form.fullName} onChange={(value) => setForm((prev) => ({ ...prev, fullName: value }))} />
 <Input label="Email" value={form.email} onChange={(value) => setForm((prev) => ({ ...prev, email: value }))} />
 <Input label="Phone" value={form.mobile} onChange={(value) => setForm((prev) => ({ ...prev, mobile: value }))} />
 <Input label="Change Password" type="password" value={form.changePassword} onChange={(value) => setForm((prev) => ({ ...prev, changePassword: value }))} />
 </div>

 <div className="mt-8 rounded-3xl border border-outline-variant/20 bg-surface-container-low p-6">
 <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-slate-400 ">Security Options</p>
 <label className="mt-4 flex items-center justify-between rounded-2xl bg-white px-5 py-4 text-sm font-bold shadow-sm transition hover:shadow-md cursor-pointer border border-outline-variant/20">
 <span className="text-slate-800 ">Two-factor authentication</span>
 <button
 type="button"
 onClick={() => updateSecurity({ twoFactorEnabled: !security.twoFactorEnabled })}
 className={`h-8 w-14 rounded-full p-1 transition-colors duration-300 ${security.twoFactorEnabled ? 'bg-success' : 'bg-slate-300'}`}
 >
 <span className={`block h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-300 ${security.twoFactorEnabled ? 'translate-x-6' : 'translate-x-0'}`} />
 </button>
 </label>
 <p className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-500 ">
 <span className="material-symbols-outlined text-[16px]">history</span>
 Password updated: {formatDate(security.passwordUpdatedAt)}
 </p>
 </div>

 <button onClick={saveSettings} className="brand-gradient mt-8 rounded-full px-8 py-3.5 text-sm font-bold text-white shadow-orange-lg hover:scale-105 transition">
 Save Changes
 </button>
 </section>

 <section className="rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-card h-fit">
 <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-slate-400 ">Trusted Devices</p>
 <div className="mt-6 space-y-4">
 {devices.map((device) => (
 <div key={device.id} className="rounded-3xl border border-outline-variant/20 bg-surface-container-low p-5 text-sm">
 <p className="font-bold text-slate-900 flex items-center gap-2">
 <span className="material-symbols-outlined text-[18px] text-slate-500 ">devices</span>
 {device.name}
 </p>
 <p className="mt-2 text-slate-500 font-medium">{device.location}</p>
 <p className="mt-2 text-xs font-semibold text-slate-400 ">Last active: {formatDate(device.lastActiveAt)}</p>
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
 <label className="mb-2 block text-xs font-bold uppercase tracking-[0.2em] text-slate-500 ">{label}</label>
 <input
 type={type}
 value={value}
 onChange={(event) => onChange(event.target.value)}
 className="w-full rounded-2xl border border-outline-variant/30 bg-surface-container-low px-4 py-3.5 text-sm font-medium outline-none transition focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/10"
 />
 </div>
 );
}
