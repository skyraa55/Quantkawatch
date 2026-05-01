import type { Dispatch, ReactNode, SetStateAction } from "react";
import {
  ActivitySquare,
  AppWindow,
  Binary,
  ChartNoAxesCombined,
  KeyRound,
  Layers,
  ShieldAlert,
  ShieldUser,
  SmartphoneNfc,
  TimerReset,
  Users
} from "lucide-react";

export type Tab =
  | "dashboard"
  | "monitor"
  | "events"
  | "services"
  | "keys"
  | "capabilities"
  | "identities"
  | "devices"
  | "sessions"
  | "stepup"
  | "policy";

export function Nav({ tab, setTab }: { tab: Tab; setTab: Dispatch<SetStateAction<Tab>> }) {
  const items: Array<{ id: Tab; label: string; icon: ReactNode }> = [
    { id: "dashboard", label: "Dashboard", icon: <ChartNoAxesCombined size={16} /> },
    { id: "monitor", label: "Transactions", icon: <ActivitySquare size={16} /> },
    { id: "events", label: "Security Events", icon: <ShieldAlert size={16} /> },
    { id: "services", label: "Services", icon: <AppWindow size={16} /> },
    { id: "policy", label: "Policies", icon: <Layers size={16} /> },
    { id: "capabilities", label: "Crypto", icon: <Binary size={16} /> },
    { id: "keys", label: "Keys", icon: <KeyRound size={16} /> },
    { id: "identities", label: "Identities", icon: <Users size={16} /> },
    { id: "devices", label: "Devices", icon: <SmartphoneNfc size={16} /> },
    { id: "sessions", label: "Sessions", icon: <ShieldUser size={16} /> },
    { id: "stepup", label: "Step-Up", icon: <TimerReset size={16} /> }
  ];

  return (
    <nav className="side-nav">
      <div className="sidebar-title">Control Center</div>
      {items.map((item) => (
        <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}>
          <span className="side-icon">{item.icon}</span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
