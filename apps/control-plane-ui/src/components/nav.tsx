import type { Dispatch, SetStateAction } from "react";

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
  return (
    <nav className="nav">
      <button className={tab === "dashboard" ? "active" : ""} onClick={() => setTab("dashboard")}>Dashboard</button>
      <button className={tab === "monitor" ? "active" : ""} onClick={() => setTab("monitor")}>Transaction Monitor</button>
      <button className={tab === "events" ? "active" : ""} onClick={() => setTab("events")}>Security Events</button>
      <button className={tab === "services" ? "active" : ""} onClick={() => setTab("services")}>Services</button>
      <button className={tab === "keys" ? "active" : ""} onClick={() => setTab("keys")}>Keys</button>
      <button className={tab === "capabilities" ? "active" : ""} onClick={() => setTab("capabilities")}>Crypto Capabilities</button>
      <button className={tab === "identities" ? "active" : ""} onClick={() => setTab("identities")}>Identities</button>
      <button className={tab === "devices" ? "active" : ""} onClick={() => setTab("devices")}>Devices</button>
      <button className={tab === "sessions" ? "active" : ""} onClick={() => setTab("sessions")}>Sessions</button>
      <button className={tab === "stepup" ? "active" : ""} onClick={() => setTab("stepup")}>Step-Up Tokens</button>
      <button className={tab === "policy" ? "active" : ""} onClick={() => setTab("policy")}>Policy Editor</button>
    </nav>
  );
}
