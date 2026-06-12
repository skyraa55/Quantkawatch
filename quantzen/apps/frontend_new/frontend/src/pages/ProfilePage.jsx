import { useState } from 'react';
import useBankStore from '../store/bankStore';
import { formatINR } from '../lib/format';
import { useToast } from '../hooks/use-toast';

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

export default function ProfilePage() {
  const { toast } = useToast();
  const { user, updateUser, creditCard, setCardMpin, toggleTwoFactor, logout } = useBankStore();

  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });

  const [mpinForm, setMpinForm] = useState({ old: '', new: '', confirm: '' });
  const [loading, setLoading] = useState(false);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    await updateUser(form);
    setLoading(false);
    toast({ title: 'Profile Updated', description: 'Your personal details have been saved.' });
  };

  const handleUpdateMpin = (e) => {
    e.preventDefault();
    if (mpinForm.new !== mpinForm.confirm) {
      toast({ title: 'Mismatch', description: 'New MPINs do not match.', variant: 'destructive' });
      return;
    }
    if (mpinForm.new.length !== 4) {
      toast({ title: 'Invalid', description: 'MPIN must be 4 digits.', variant: 'destructive' });
      return;
    }
    setCardMpin(mpinForm.new);
    setMpinForm({ old: '', new: '', confirm: '' });
    toast({ title: 'MPIN Updated', description: 'Your transaction security pin is now active.' });
  };

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-12 animate-fade-up">
      
      {/* Left Column (8 cols) */}
      <div className="xl:col-span-8 space-y-8">
        
        {/* Personal Information */}
        <section className="bg-white rounded-[3rem] border border-slate-100 p-8 md:p-10 shadow-sm">
          <div className="flex items-center gap-4 mb-10">
            <div className="h-16 w-16 rounded-[2rem] bg-slate-900 text-white flex items-center justify-center text-2xl font-black">
              {user?.fullName?.[0]}
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">Personal Details</h2>
                <span className="px-3 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[10px] font-mono font-bold text-slate-500 uppercase tracking-tighter">
                  ID: {user?.customerId}
                </span>
              </div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">Manage your identity and contact info</p>
            </div>
          </div>

          <form onSubmit={handleUpdateProfile} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ProfileField label="Full Name" value={form.fullName} onChange={(v) => setForm({...form, fullName: v})} icon="person" />
            <ProfileField label="Email Address" value={form.email} onChange={(v) => setForm({...form, email: v})} icon="mail" />
            <ProfileField label="Phone Number" value={form.phone} onChange={(v) => setForm({...form, phone: v})} icon="phone" />
            <div className="md:col-span-2 flex justify-end mt-4">
              <button disabled={loading} className="brand-gradient px-10 py-4 rounded-2xl text-sm font-black text-white shadow-orange-lg active:scale-95 transition-all">
                {loading ? 'Saving...' : 'Update Profile'}
              </button>
            </div>
          </form>
        </section>

        {/* Security Settings */}
        <section className="bg-white rounded-[3rem] border border-slate-100 p-8 md:p-10 shadow-sm">
          <div className="mb-10">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Security & MPIN</h2>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">Protect your account and transactions</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            {/* 4-Digit MPIN Update */}
            <form onSubmit={handleUpdateMpin} className="space-y-6">
              <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-900 border-b border-slate-50 pb-4">Update Transaction MPIN</h3>
              <div className="flex gap-3">
                <input 
                  type="password" maxLength={4} placeholder="New MPIN" 
                  value={mpinForm.new} onChange={(e) => setMpinForm({...mpinForm, new: e.target.value})}
                  className="w-full rounded-xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white p-4 text-center text-xl font-black tracking-[0.5em] outline-none transition-all" 
                />
                <input 
                  type="password" maxLength={4} placeholder="Confirm" 
                  value={mpinForm.confirm} onChange={(e) => setMpinForm({...mpinForm, confirm: e.target.value})}
                  className="w-full rounded-xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white p-4 text-center text-xl font-black tracking-[0.5em] outline-none transition-all" 
                />
              </div>
              <button className="w-full py-4 rounded-xl border border-slate-200 bg-white text-[11px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-900 hover:text-white transition-all active:scale-95">
                Save Secure MPIN
              </button>
            </form>

            {/* 2FA Toggle */}
            <div className="space-y-6">
              <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-900 border-b border-slate-50 pb-4">Two-Factor Authentication</h3>
              <div className="p-6 rounded-[2rem] bg-slate-50 flex items-center justify-between group">
                <div className="flex items-center gap-4">
                  <div className="h-10 w-10 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 group-hover:text-primary transition-colors">
                    <Icon name="vibration" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-slate-900">OTP via SMS</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Recommended</p>
                  </div>
                </div>
                <button 
                  onClick={toggleTwoFactor}
                  className={`h-7 w-12 rounded-full p-1 transition-all ${user?.twoFactorEnabled ? 'bg-primary' : 'bg-slate-200'}`}
                >
                  <div className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${user?.twoFactorEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
              <p className="text-[10px] font-medium text-slate-400 leading-relaxed px-2">
                We'll ask for a 4-digit security code every time you sign in to confirm it's actually you.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Right Column (4 cols) */}
      <div className="xl:col-span-4 space-y-8">
        
        {/* Security Pulse */}
        <section className="bg-slate-900 rounded-[3rem] p-8 md:p-10 text-white relative overflow-hidden shadow-2xl">
          <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="relative z-10">
            <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-400 mb-8">Security Pulse</h3>
            <div className="flex items-center gap-6 mb-10">
              <div className="h-20 w-20 rounded-full border-[6px] border-emerald-500/20 flex items-center justify-center relative">
                <div className="absolute inset-0 rounded-full border-[6px] border-emerald-500 border-t-transparent animate-spin" />
                <span className="text-xl font-black">98%</span>
              </div>
              <div>
                <p className="text-lg font-black leading-none">Healthy</p>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500 mt-2">All systems secure</p>
              </div>
            </div>
            
            <div className="space-y-4">
              <SecurityItem label="Identity Verified" status="SUCCESS" />
              <SecurityItem label="Trusted Devices" status="SUCCESS" />
              <SecurityItem label="MPIN Security" status="SUCCESS" />
            </div>
          </div>
        </section>

        {/* Trusted Devices */}
        <section className="bg-white rounded-[3rem] p-8 md:p-10 border border-slate-100 shadow-sm">
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 mb-8">Trusted Devices</h3>
          <div className="space-y-6">
            <DeviceItem name="iPhone 15 Pro" info="Current Device • Mumbai, IN" active />
            <DeviceItem name="MacBook Air M2" info="Last seen: 2 hrs ago • Chrome" />
            <DeviceItem name="Windows Desktop" info="Last seen: Dec 12 • Firefox" />
          </div>
          <button className="w-full mt-10 py-3 rounded-xl border border-slate-100 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 hover:text-slate-900 transition-all">
            Manage All Devices
          </button>
        </section>

        {/* Logout Section (Mobile Only) */}
        <div className="xl:hidden">
          <button 
            onClick={logout}
            className="w-full flex items-center justify-center gap-3 py-5 rounded-[2.5rem] bg-rose-50 text-rose-600 border border-rose-100 font-black text-xs uppercase tracking-[0.2em] shadow-sm active:scale-95 transition-all"
          >
            <Icon name="logout" />
            Terminate Session
          </button>
        </div>
      </div>
    </div>
  );
}

function ProfileField({ label, value, onChange, icon }) {
  return (
    <div className="space-y-2">
      <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1">{label}</label>
      <div className="relative group">
        <Icon name={icon} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors text-[20px]" />
        <input 
          value={value} onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white py-4 pl-12 pr-4 text-sm font-black text-slate-900 outline-none transition-all shadow-inner" 
        />
      </div>
    </div>
  );
}

function SecurityItem({ label, status }) {
  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</span>
      <Icon name="check_circle" className="text-emerald-500 text-lg" />
    </div>
  );
}

function DeviceItem({ name, info, active }) {
  return (
    <div className="flex items-center gap-4 group cursor-default">
      <div className={`h-10 w-10 rounded-2xl flex items-center justify-center text-xl transition-colors ${active ? 'bg-primary/10 text-primary' : 'bg-slate-50 text-slate-400 group-hover:bg-slate-100'}`}>
        <Icon name={active ? 'smartphone' : 'laptop'} />
      </div>
      <div>
        <p className="text-xs font-black text-slate-900">{name}</p>
        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tight mt-0.5">{info}</p>
      </div>
    </div>
  );
}
