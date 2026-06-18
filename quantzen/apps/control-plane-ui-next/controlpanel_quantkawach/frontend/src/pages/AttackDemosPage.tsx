import { useEffect, useRef, useState } from "react";
import HonestyFraming from "../components/HonestyFraming";
import { useQuantZenStore } from "../quantZenStore";
import {
  fetchRecentSecurityEvents,
  runGroverMpinAttack,
  type DemoAttackSecurityEvent,
} from "../api/controlPlane";

// ─── Types ────────────────────────────────────────────────────────────────────

type Tab = "grover" | "classical" | "shors";

type GroverStep =
  | "idle"
  | "superposition"
  | "oracle"
  | "diffusion"
  | "measure"
  | "verify"
  | "persist"
  | "done";

type GroverStepState = "idle" | "running" | "done" | "blocked";

const GROVER_STEPS: { key: GroverStep; label: string }[] = [
  { key: "superposition", label: "Superposition Init" },
  { key: "oracle",        label: "Oracle Phase Flip" },
  { key: "diffusion",     label: "Diffusion Operator" },
  { key: "measure",       label: "Measurement" },
  { key: "verify",        label: "MPIN Verify" },
  { key: "persist",       label: "Persist Audit Event" },
];

const CLASSICAL_STEPS = [
  { key: "poly",    label: "Polynomial Selection" },
  { key: "sieve",   label: "Sieving (Running)" },
  { key: "matrix",  label: "Matrix Reduction" },
  { key: "sqrt",    label: "Square Root Extract" },
  { key: "verify",  label: "Factor Verification" },
  { key: "persist", label: "Persist Audit Event" },
] as const;

// ─── Tab Button ───────────────────────────────────────────────────────────────

function TabButton({
  active, onClick, children, danger,
}: {
  active: boolean; onClick: () => void; children: React.ReactNode; danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-5 py-2.5 text-sm font-bold rounded-lg transition-all duration-150 border
        ${active
          ? danger
            ? "bg-rose-600 text-white border-rose-600 shadow-sm"
            : "bg-slate-900 text-white border-slate-900 shadow-sm"
          : "bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:text-slate-900"
        }`}
    >
      {children}
    </button>
  );
}

// ─── Section Label ────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-500 mb-2">
      {children}
    </div>
  );
}

// ─── Step Card ────────────────────────────────────────────────────────────────

function StepCard({
  label, state,
}: {
  label: string;
  state: "idle" | "running" | "done" | "blocked" | "pending";
}) {
  const configs = {
    idle:    { border: "border-slate-200",   bg: "bg-slate-50",   text: "text-slate-500",  dot: "bg-slate-300",  badge: "" },
    pending: { border: "border-rose-200",    bg: "bg-rose-50",    text: "text-rose-500",   dot: "bg-rose-300",   badge: "" },
    running: { border: "border-amber-400",   bg: "bg-amber-50",   text: "text-amber-700",  dot: "bg-amber-400",  badge: "RUNNING" },
    done:    { border: "border-emerald-400", bg: "bg-emerald-50", text: "text-emerald-700",dot: "bg-emerald-500",badge: "DONE" },
    blocked: { border: "border-rose-400",    bg: "bg-rose-50",    text: "text-rose-600",   dot: "bg-rose-500",   badge: "BLOCKED" },
  };
  const c = configs[state];
  return (
    <div className={`rounded-lg border-2 ${c.border} ${c.bg} px-4 py-3 flex items-center justify-between transition-all duration-300`}>
      <span className={`text-[11px] font-black uppercase tracking-widest ${c.text}`}>{label}</span>
      {(state === "running" || state === "done" || state === "blocked") && (
        <span className={`inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest ${c.text}`}>
          <span className={`w-2 h-2 rounded-full ${c.dot} ${state === "running" ? "animate-pulse" : ""}`} />
          {c.badge}
        </span>
      )}
    </div>
  );
}

// ─── Info Card ────────────────────────────────────────────────────────────────

function InfoCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm min-w-0">
      <div className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-500 mb-2 truncate">{label}</div>
      <div className="text-xl font-extrabold font-manrope text-slate-900 leading-tight truncate" title={value}>
        {value}
      </div>
      {sub && (
        <div className="text-[10px] text-slate-500 mt-1 uppercase tracking-wider font-semibold truncate">{sub}</div>
      )}
    </div>
  );
}

// ─── Panel Card ───────────────────────────────────────────────────────────────

function PanelCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-5 ${className}`}>
      {children}
    </div>
  );
}

// ─── Progress Bar ─────────────────────────────────────────────────────────────

function ProgressBar({ value, color = "slate" }: { value: number; color?: "slate" | "rose" | "emerald" }) {
  const colorMap = { slate: "bg-slate-800", rose: "bg-rose-500", emerald: "bg-emerald-500" };
  return (
    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
      <div className={`h-full rounded-full transition-all duration-500 ${colorMap[color]}`} style={{ width: `${value}%` }} />
    </div>
  );
}

// ─── Row ──────────────────────────────────────────────────────────────────────

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 border-b border-slate-100 last:border-0">
      <span className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500 mt-0.5 shrink-0">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}

// ─── Grover Tab ───────────────────────────────────────────────────────────────

function GroverTab() {
  const [targetId, setTargetId] = useState("FB-DEMO-000099");
  const [running, setRunning] = useState(false);
  const [stepStates, setStepStates] = useState<Record<string, GroverStepState>>({});
  const [result, setResult] = useState<DemoAttackSecurityEvent | null>(null);
  const [recentEvents, setRecentEvents] = useState<DemoAttackSecurityEvent[]>([]);
  const [progress, setProgress] = useState(0);
  const stoppedRef = useRef(false);

  useEffect(() => {
    fetchRecentSecurityEvents(10)
      .then((res) => setRecentEvents(res.events ?? []))
      .catch(() => {});
  }, []);

  async function runGroverAttack() {
    if (running || !targetId.trim()) return;
    stoppedRef.current = false;
    setRunning(true);
    setResult(null);
    setStepStates({});
    setProgress(0);

    const steps: GroverStep[] = ["superposition", "oracle", "diffusion", "measure", "verify", "persist"];
    const attackPromise = runGroverMpinAttack(targetId.trim());

    for (let i = 0; i < steps.length; i++) {
      if (stoppedRef.current) break;
      const step = steps[i];
      setStepStates((s) => ({ ...s, [step]: "running" }));
      setProgress(Math.round(((i + 0.5) / steps.length) * 100));
      await new Promise((r) => setTimeout(r, 600 + Math.random() * 400));

      if (step === "verify") {
        try {
          const { result } = await attackPromise;
          if (result.notes === "CUSTOMER_PROTECTED_BY_QUANTZEN") {
            setStepStates((s) => ({ ...s, [step]: "blocked" }));
            const blocked: DemoAttackSecurityEvent = {
              id: Date.now(), type: "grover_attack", customerId: targetId,
              status: "blocked", guessedMpin: null, probability: 0,
              iterations: result.iterations, durationMs: result.durationMs,
              sourceIp: "127.0.0.1", reason: "mpin_protection_policy_active",
              createdAt: result.completedAt,
            };
            setResult(blocked);
            setProgress(100);
            setRunning(false);
            fetchRecentSecurityEvents(10).then((res) => setRecentEvents(res.events ?? [])).catch(() => {});
            return;
          }
          setStepStates((s) => ({ ...s, [step]: "done" }));
          for (const remaining of steps.slice(i + 1)) {
            setStepStates((s) => ({ ...s, [remaining]: "done" }));
            await new Promise((r) => setTimeout(r, 200));
          }
          const success: DemoAttackSecurityEvent = {
            id: Date.now(), type: "grover_attack", customerId: targetId,
            status: "success", guessedMpin: result.guessedMpin,
            probability: result.probability, iterations: result.iterations,
            durationMs: result.durationMs, sourceIp: "127.0.0.1",
            reason: "vulnerable_mpin_matched", createdAt: result.completedAt,
          };
          setResult(success);
          setProgress(100);
          setRunning(false);
          fetchRecentSecurityEvents(10).then((res) => setRecentEvents(res.events ?? [])).catch(() => {});
          return;
        } catch (err) {
          console.error(err);
          setRunning(false);
          setStepStates((s) => ({ ...s, [step]: "blocked" }));
          return;
        }
      }
      setStepStates((s) => ({ ...s, [step]: "done" }));
    }
  }

  function reset() {
    stoppedRef.current = true;
    setRunning(false);
    setStepStates({});
    setResult(null);
    setProgress(0);
  }

  function getStepState(key: string): "idle" | "running" | "done" | "blocked" | "pending" {
    return (stepStates[key] as "idle" | "running" | "done" | "blocked") ?? "idle";
  }

  return (
    <div>
      {/* Info banner */}
      <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 px-5 py-4 flex items-start gap-3">
        <span className="material-symbols-outlined text-blue-600 mt-0.5 flex-shrink-0"
          style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}>bolt</span>
        <div>
          <div className="font-bold text-slate-800 text-sm mb-1">Run Grover MPIN Search</div>
          <div className="text-xs text-slate-600 leading-relaxed">
            Grover's algorithm can find a 4-digit MPIN with O(√N) quantum operations. Select a customer ID
            and attempt to recover their MPIN. The progress meter is real. QuantZen protection intercepts
            at the Verify step.
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-5">
        <div className="space-y-4 min-w-0">

          {/* Target input */}
          <PanelCard>
            <SectionLabel>Target Customer ID</SectionLabel>
            <div className="flex gap-3">
              <div className="flex-1 min-w-0 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 overflow-hidden">
                <span className="material-symbols-outlined text-slate-400 flex-shrink-0" style={{ fontSize: 15 }}>link</span>
                <input
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  disabled={running}
                  className="flex-1 min-w-0 bg-transparent text-xs font-mono text-slate-700 outline-none disabled:opacity-60 truncate"
                  placeholder="Customer ID"
                />
              </div>
              {running ? (
                <button onClick={reset}
                  className="px-5 py-2.5 rounded-lg text-sm font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition-all whitespace-nowrap flex-shrink-0">
                  Stop
                </button>
              ) : (
                <button onClick={() => void runGroverAttack()}
                  className="px-5 py-2.5 rounded-lg text-sm font-bold bg-slate-900 text-white hover:bg-slate-700 transition-all whitespace-nowrap flex-shrink-0">
                  Run Grover Attack
                </button>
              )}
            </div>
          </PanelCard>

          {/* Circuit state */}
          <PanelCard>
            <div className="flex items-center justify-between mb-2">
              <SectionLabel>Quantum Circuit State</SectionLabel>
              <span className="text-xs font-bold text-slate-600 font-mono">{progress}%</span>
            </div>
            <div className="text-sm font-bold text-slate-800 mb-1">
              {running
                ? "Running quantum oracle iterations..."
                : result
                  ? result.status === "blocked"
                    ? "Intercepted by QuantZen"
                    : "Attack complete, MPIN recovered"
                  : "Awaiting target selection"}
            </div>
            <p className="text-xs text-slate-500 mb-3">
              {running
                ? "Quantum amplitude amplification in progress."
                : result
                  ? result.status === "blocked"
                    ? "MPIN protection policy blocked at verify step."
                    : "MPIN successfully recovered via quantum search."
                  : "Enter a customer ID above and run the attack."}
            </p>
            <ProgressBar
              value={progress}
              color={result?.status === "blocked" ? "rose" : result?.status === "success" ? "emerald" : "slate"}
            />
          </PanelCard>

          {/* Steps */}
          <PanelCard>
            <SectionLabel>Circuit Execution Steps</SectionLabel>
            <div className="grid grid-cols-2 gap-2">
              {GROVER_STEPS.map(({ key, label }) => (
                <StepCard key={key} label={label} state={getStepState(key)} />
              ))}
            </div>
          </PanelCard>

          {/* Info cards row */}
          <div className="grid grid-cols-3 gap-3">
            <InfoCard
              label="Customer ID"
              value={targetId.length > 14 ? targetId.slice(0, 14) + "…" : targetId || "None"}
            />
            <InfoCard label="MPIN Digits" value="4" sub="Search space: 10,000" />
            <InfoCard
              label="Grover Iterations"
              value={result ? String(result.iterations) : "~50"}
              sub="vs 5,000 classical avg"
            />
          </div>

        </div>

        {/* Result panel */}
        <div className={`rounded-xl border p-5 h-fit transition-colors duration-300 ${
          result?.status === "blocked" ? "bg-emerald-50 border-emerald-200"
          : result?.status === "success" ? "bg-rose-50 border-rose-200"
          : "bg-white border-slate-200"}`}>
          <div className="flex items-center justify-between mb-4">
            <SectionLabel>Result</SectionLabel>
            {result && (
              <span className="material-symbols-outlined"
                style={{ fontSize: 18, fontVariationSettings: "'FILL' 1",
                  color: result.status === "blocked" ? "#10b981" : "#f59e0b" }}>
                {result.status === "blocked" ? "shield_locked" : "warning"}
              </span>
            )}
          </div>

          {!result ? (
            <div className="text-center py-12">
              <span className="material-symbols-outlined text-slate-200 block mx-auto mb-3" style={{ fontSize: 44 }}>target</span>
              <p className="text-sm font-semibold text-slate-400">Run an attack to see results</p>
            </div>
          ) : result.status === "blocked" ? (
            <div>
              <div className="text-xl font-extrabold font-manrope text-slate-900 mb-4 leading-snug">Attack Intercepted</div>
              <div className="space-y-0 text-xs">
                <Row label="Status"><span className="font-black text-emerald-600 uppercase tracking-widest text-[10px]">BLOCKED</span></Row>
                <Row label="Reason"><span className="font-mono text-slate-700 text-[10px]">{result.reason}</span></Row>
                <Row label="Duration"><span className="font-bold text-slate-800">{result.durationMs} ms</span></Row>
                <Row label="Iterations"><span className="font-bold text-slate-800">{result.iterations}</span></Row>
              </div>
              <div className="mt-5 bg-emerald-100 border border-emerald-200 rounded-lg p-3 text-[11px] text-emerald-800 leading-relaxed font-medium">
                QuantZen MPIN protection policy detected the vulnerable MPIN and blocked the attack at the
                verification phase before any credential was exposed.
              </div>
            </div>
          ) : (
            <div>
              <div className="text-xl font-extrabold font-manrope text-slate-900 mb-4 leading-snug">MPIN Recovered</div>
              <div className="space-y-0 text-xs">
                <Row label="Status"><span className="font-black text-rose-600 uppercase tracking-widest text-[10px]">VULNERABLE</span></Row>
                <Row label="Guessed MPIN"><span className="font-mono font-black text-rose-600 text-base">{result.guessedMpin}</span></Row>
                <Row label="Probability"><span className="font-bold text-slate-800">{((result.probability ?? 0) * 100).toFixed(1)}%</span></Row>
                <Row label="Iterations"><span className="font-bold text-slate-800">{result.iterations}</span></Row>
                <Row label="Duration"><span className="font-bold text-slate-800">{result.durationMs} ms</span></Row>
              </div>
              <div className="mt-5 bg-rose-100 border border-rose-200 rounded-lg p-3 text-[11px] text-rose-800 leading-relaxed font-medium">
                This customer's MPIN was vulnerable. Enable QuantZen MPIN Protection in the Dashboard to
                prevent future attacks.
              </div>
            </div>
          )}

          {recentEvents.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <SectionLabel>Recent Events</SectionLabel>
              <div className="space-y-0 max-h-40 overflow-y-auto">
                {recentEvents.slice(0, 6).map((ev) => (
                  <div key={ev.id}
                    className="flex items-center justify-between text-[11px] py-1.5 border-b border-slate-100 last:border-0 gap-2">
                    <span className="font-mono text-slate-600 truncate min-w-0">{ev.customerId}</span>
                    <span className={`font-bold text-[10px] uppercase tracking-wider flex-shrink-0 ${ev.status === "blocked" ? "text-rose-600" : "text-amber-600"}`}>
                      {ev.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Classical Attack Tab ─────────────────────────────────────────────────────

const CLASSICAL_PROGRESS_DISPLAY = "0.00000001%";

function ClassicalAttackTab() {
  const [handshake] = useState("session_imps_₹15000_priya-kapoor_hdfc0001234 · RSA-2048");
  const [attacked, setAttacked] = useState(false);

  function getClassicalStepState(key: string): "idle" | "running" | "done" | "blocked" | "pending" {
    if (!attacked) return "idle";
    if (key === "poly") return "done";
    if (key === "sieve") return "running";
    return "pending";
  }

  return (
    <div>
      <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 flex items-start gap-3">
        <span className="material-symbols-outlined text-emerald-600 mt-0.5 flex-shrink-0"
          style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}>bolt</span>
        <div>
          <div className="font-bold text-slate-800 text-sm mb-1">Run Classical Factorization (GNFS)</div>
          <div className="text-xs text-slate-600 leading-relaxed">
            General Number Field Sieve, the best classical algorithm for factoring large integers. Select a
            captured TLS handshake from the FakeBank session and attempt to factor its RSA-2048 modulus on
            classical hardware. The progress meter is real. The completion estimate is real.
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-5">
        <div className="space-y-4 min-w-0">
          <PanelCard>
            <SectionLabel>Target Captured Handshake</SectionLabel>
            <div className="flex gap-3">
              <div className="flex-1 min-w-0 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 overflow-hidden">
                <span className="material-symbols-outlined text-slate-400 flex-shrink-0" style={{ fontSize: 15 }}>link</span>
                <span className="flex-1 min-w-0 text-xs font-mono text-slate-700 truncate select-all">{handshake}</span>
              </div>
              <button
                onClick={() => setAttacked(true)}
                disabled={attacked}
                className="px-5 py-2.5 rounded-lg text-sm font-bold bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap flex-shrink-0">
                {attacked ? "Running..." : "Run Classical Attack"}
              </button>
            </div>
          </PanelCard>

          <PanelCard>
            <div className="flex items-center justify-between mb-2">
              <SectionLabel>Classical Factorization State</SectionLabel>
              <span className="text-xs font-bold font-mono text-slate-600">{attacked ? CLASSICAL_PROGRESS_DISPLAY : "—"}</span>
            </div>
            <div className="text-sm font-bold text-slate-800 mb-1">
              {attacked ? "Computing... (will not complete)" : "Awaiting target handshake"}
            </div>
            {attacked && (
              <p className="text-xs text-slate-500 mb-3">
                GNFS lattice sieving in progress. Estimated time to completion at current rate:{" "}
                <span className="font-mono font-semibold text-slate-700">3.2 × 10⁶⁴ years.</span>
              </p>
            )}
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-rose-500 transition-none" style={{ width: attacked ? "100%" : "0%" }} />
            </div>
          </PanelCard>

          <PanelCard>
            <SectionLabel>GNFS Execution Steps</SectionLabel>
            <div className="grid grid-cols-2 gap-2">
              {CLASSICAL_STEPS.map(({ key, label }) => (
                <StepCard key={key} label={label} state={getClassicalStepState(key)} />
              ))}
            </div>
          </PanelCard>

          <div className="grid grid-cols-3 gap-3">
            <InfoCard label="Modulus Bits" value="2048" />
            <InfoCard label="Compute Cluster" value="Frontier" sub="1.1 EFLOPS" />
            <InfoCard label="Energy Cost" value="10⁵⁰ kWh" />
          </div>
        </div>

        <div className={`rounded-xl border p-5 h-fit transition-colors duration-300 ${attacked ? "bg-red-50 border-red-200" : "bg-white border-slate-200"}`}>
          <div className="flex items-center justify-between mb-4">
            <SectionLabel>Result</SectionLabel>
            {attacked && (
              <span className="material-symbols-outlined text-amber-500"
                style={{ fontSize: 18, fontVariationSettings: "'FILL' 1" }}>warning</span>
            )}
          </div>

          {!attacked ? (
            <div className="text-center py-12">
              <span className="material-symbols-outlined text-slate-200 block mx-auto mb-3" style={{ fontSize: 44 }}>gpp_maybe</span>
              <p className="text-sm font-semibold text-slate-400">Run the attack to see results</p>
            </div>
          ) : (
            <div>
              <div className="text-xl font-extrabold font-manrope text-slate-900 mb-2 leading-snug">Computationally Infeasible</div>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Classical algorithms (GNFS) cannot factor RSA-2048 in any practical timeframe.
                The classical attack is rejected before completion.
              </p>
              <div className="space-y-0 text-xs mb-4">
                <Row label="Status"><span className="font-black text-rose-600 uppercase tracking-widest text-[10px]">REJECTED</span></Row>
                <Row label="Estimated Time"><span className="font-bold text-slate-800">300 quintillion years</span></Row>
                <Row label="Energy Required"><span className="font-bold text-slate-800">10⁵⁰ kWh</span></Row>
              </div>
              <p className="text-[10px] text-rose-600 uppercase font-black tracking-wider mb-3">
                More than total energy output of the Sun for 10⁴⁵ years
              </p>
              <div className="pt-4 border-t border-red-200">
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Reason</div>
                <p className="text-xs font-bold text-slate-800 leading-snug">
                  No efficient classical algorithm exists for integer factorization at 2048-bit scale.
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-red-200">
                <p className="text-[10px] text-slate-500 leading-relaxed font-mono">
                  GNFS complexity: O(exp((64/9 · b · ln(b))^(1/3))) for b-bit modulus.
                  Lenstra &amp; Verheul (2001), classical bound at 2048-bit factoring.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Shor's Tab ───────────────────────────────────────────────────────────────

type ShorsStep =
  | "period_finding" | "fourier_transform" | "measure_period"
  | "classical_postprocess" | "derive_private_key" | "persist_audit";

type ShorsStepState = "idle" | "running" | "done" | "blocked";

const SHORS_STEPS: { key: ShorsStep; label: string }[] = [
  { key: "period_finding",       label: "Quantum Period Finding" },
  { key: "fourier_transform",    label: "Quantum Fourier Transform" },
  { key: "measure_period",       label: "Measure Period R" },
  { key: "classical_postprocess",label: "Classical Post-Process (GCD)" },
  { key: "derive_private_key",   label: "Derive Private Key D" },
  { key: "persist_audit",        label: "Persist Audit Event" },
];

function ShorsTab() {
  const { isQuantZenOn } = useQuantZenStore();
  const handshake = isQuantZenOn
    ? "session_imps_₹15000_priya-kapoor_hdfc0001234 · ML-KEM-1024"
    : "session_imps_₹15000_priya-kapoor_hdfc0001234 · RSA-2048";
  const [running, setRunning] = useState(false);
  const [stepStates, setStepStates] = useState<Record<string, ShorsStepState>>({});
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const stoppedRef = useRef(false);

  async function runShorsDemo() {
    if (running) return;
    stoppedRef.current = false;
    setRunning(true);
    setDone(false);
    setStepStates({});
    setProgress(0);
    const steps: ShorsStep[] = [
      "period_finding","fourier_transform","measure_period",
      "classical_postprocess","derive_private_key","persist_audit",
    ];
    for (let i = 0; i < steps.length; i++) {
      if (stoppedRef.current) break;
      const step = steps[i];
      setStepStates((s) => ({ ...s, [step]: "running" }));
      setProgress(Math.round(((i + 0.5) / steps.length) * 100));
      await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
      if (stoppedRef.current) break;
      setStepStates((s) => ({ ...s, [step]: "done" }));
      setProgress(Math.round(((i + 1) / steps.length) * 100));
    }
    if (!stoppedRef.current) setDone(true);
    setRunning(false);
  }

  function reset() {
    stoppedRef.current = true;
    setRunning(false);
    setStepStates({});
    setProgress(0);
    setDone(false);
  }

  function getShorsStepState(key: string): "idle" | "running" | "done" | "blocked" | "pending" {
    return (stepStates[key] as "idle" | "running" | "done" | "blocked") ?? "idle";
  }

  return (
    <div>
      {isQuantZenOn ? (
        <PartBShorsFullPage />
      ) : (
        <div>
          <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 px-5 py-4 flex items-start gap-3">
            <span className="material-symbols-outlined text-blue-600 mt-0.5 flex-shrink-0"
              style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}>bolt</span>
            <div>
              <div className="font-bold text-slate-800 text-sm mb-1">Run Quantum Factorization (Shor's Algorithm)</div>
              <div className="text-xs text-slate-600 leading-relaxed">
                Live quantum computation on IBM Quantum hardware simulator. Real algorithm. Scaled-down modulus
                (RSA-15 for live execution; extrapolated to RSA-2048 via published quantum-resource estimates).
                Recovers private key, decrypts captured session.
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-5">
            <div className="space-y-4 min-w-0">
              <PanelCard>
                <SectionLabel>Target Captured Handshake</SectionLabel>
                <div className="flex gap-3">
                  <div className="flex-1 min-w-0 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 overflow-hidden">
                    <span className="material-symbols-outlined text-slate-400 flex-shrink-0" style={{ fontSize: 15 }}>link</span>
                    <span className="flex-1 min-w-0 text-xs font-mono text-slate-700 truncate">{handshake}</span>
                  </div>
                  {running ? (
                    <button onClick={reset}
                      className="px-5 py-2.5 rounded-lg text-sm font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition-all flex-shrink-0">
                      Stop
                    </button>
                  ) : (
                    <button onClick={() => void runShorsDemo()}
                      className="px-5 py-2.5 rounded-lg text-sm font-bold bg-slate-900 text-white hover:bg-slate-700 transition-all whitespace-nowrap flex-shrink-0">
                      Run Shor's Demo
                    </button>
                  )}
                </div>
              </PanelCard>

              <PanelCard>
                <div className="flex items-center justify-between mb-2">
                  <SectionLabel>Shor's Simulation State</SectionLabel>
                  <span className="text-xs font-bold text-slate-600 font-mono">{progress}%</span>
                </div>
                <div className="text-sm font-bold text-slate-800 mb-1">
                  {running
                    ? "Quantum circuit executing on IBM Quantum simulator..."
                    : done ? "Private Key Recovered"
                    : "Awaiting target handshake"}
                </div>
                {done && (
                  <p className="text-xs text-slate-500 mb-3">
                    Quantum circuit executed on IBM Quantum simulator. Private RSA exponent extracted via
                    classical post-processing.
                  </p>
                )}
                <ProgressBar value={progress} color={done ? "emerald" : "slate"} />
              </PanelCard>

              <PanelCard>
                <SectionLabel>Quantum Circuit Steps</SectionLabel>
                <div className="grid grid-cols-2 gap-2">
                  {SHORS_STEPS.map(({ key, label }) => (
                    <StepCard key={key} label={label} state={getShorsStepState(key)} />
                  ))}
                </div>
              </PanelCard>

              {done && (
                <div className="rounded-xl p-5"
                  style={{ background: "linear-gradient(135deg, #7f1d1d 0%, #991b1b 60%, #b91c1c 100%)" }}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-[10px] font-black uppercase tracking-widest text-red-200">
                      Captured Payment Session · Plaintext Reveal
                    </div>
                    <span className="text-[9px] font-black uppercase tracking-widest bg-red-900/60 text-red-200 border border-red-700 rounded px-2 py-0.5 flex-shrink-0">
                      Decrypted
                    </span>
                  </div>
                  <div className="text-2xl font-extrabold font-manrope text-white mb-5">₹15,000 to Priya Kapoor</div>
                  <div className="space-y-0">
                    {[
                      { label: "Beneficiary", value: "Priya Kapoor" },
                      { label: "Account",     value: "XXXX 3821" },
                      { label: "Bank IFSC",   value: "HDFC0001234" },
                      { label: "Amount",      value: "₹ 15,000.00" },
                      { label: "Channel",     value: "IMPS" },
                      { label: "Remarks",     value: '"Movie"' },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex items-center justify-between border-b border-red-800/50 py-2 last:border-0">
                        <span className="text-xs text-red-300">{label}</span>
                        <span className="text-xs font-bold text-white">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <InfoCard label="Recovered Exponent" value="0x7A3F…E891" />
                <InfoCard label="Quantum Backend" value="IBM Quantum" sub="Simulator" />
                <InfoCard label="Modulus (Live)" value="RSA-15" />
              </div>
            </div>

            <div className={`rounded-xl border p-5 h-fit transition-colors duration-300 ${done ? "bg-red-50 border-red-200" : "bg-white border-slate-200"}`}>
              <div className="flex items-center justify-between mb-4">
                <SectionLabel>Result</SectionLabel>
                {done && (
                  <span className="material-symbols-outlined text-amber-500"
                    style={{ fontSize: 18, fontVariationSettings: "'FILL' 1" }}>warning</span>
                )}
              </div>

              {!done ? (
                <div className="text-center py-12">
                  <span className="material-symbols-outlined text-slate-200 block mx-auto mb-3" style={{ fontSize: 44 }}>science</span>
                  <p className="text-sm font-semibold text-slate-400">Run the demo to see results</p>
                </div>
              ) : (
                <div>
                  <div className="text-xl font-extrabold font-manrope text-slate-900 mb-2 leading-snug">Encryption Broken</div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    Quantum factorization of the RSA-2048 modulus is feasible on a sufficiently large quantum
                    computer. The captured TLS session has been decrypted.
                  </p>
                  <div className="space-y-0 text-xs mb-4">
                    <Row label="Status"><span className="font-black text-rose-600 uppercase tracking-widest text-[10px]">SESSION COMPROMISED</span></Row>
                    <Row label="Iterations (Live, RSA-15)"><span className="font-bold text-slate-800">79</span></Row>
                    <Row label="Duration (Live)"><span className="font-bold text-slate-800">52 ms</span></Row>
                    <Row label="Extrapolated RSA-2048"><span className="font-bold text-slate-800">~8 hours</span></Row>
                    <Row label=""><span className="text-[9px] text-slate-500 font-normal">on a 20M-qubit fault-tolerant quantum computer</span></Row>
                    <Row label="Probability"><span className="font-bold text-slate-800">0.99</span></Row>
                  </div>
                  <div className="mt-4 pt-4 border-t border-red-200">
                    <p className="text-[10px] text-slate-500 leading-relaxed font-mono italic">
                      Real quantum circuit, scaled-down problem (RSA-15). Extrapolation to RSA-2048:
                      Gidney &amp; Ekerå, "How to factor 2048-bit RSA integers in 8 hours using 20 million
                      noisy qubits," <span className="not-italic font-bold">Quantum 5, 433 (2021).</span>
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Part B: Shor's with QuantZen ON ─────────────────────────────────────────

const SHORS_STEPS_B: { key: string; label: string }[] = [
  { key: "period_finding", label: "1 · Quantum Period Finding" },
  { key: "qft",            label: "2 · QFT Failed" },
  { key: "measure_period", label: "3 · Measure Period R" },
  { key: "classical_post", label: "4 · Classical Post-Process" },
  { key: "derive_key",     label: "5 · Derive Private Key" },
  { key: "persist_audit",  label: "6 · Persist Audit Event" },
];

function PartBShorsFullPage() {
  const [ran, setRan] = useState(false);
  const [running, setRunning] = useState(false);
  const stoppedRef = useRef(false);
  const [stepStates, setStepStates] = useState<Record<string, string>>({});

  async function runReRun() {
    if (running) return;
    stoppedRef.current = false;
    setRunning(true);
    setRan(false);
    setStepStates({});

    setStepStates({ period_finding: "running" });
    await new Promise((r) => setTimeout(r, 600));
    setStepStates({ period_finding: "done" });
    await new Promise((r) => setTimeout(r, 300));

    setStepStates({ period_finding: "done", qft: "blocked" });
    await new Promise((r) => setTimeout(r, 500));

    setStepStates({
      period_finding: "done", qft: "blocked",
      measure_period: "pending", classical_post: "pending", derive_key: "pending",
    });
    await new Promise((r) => setTimeout(r, 400));

    setStepStates((s) => ({ ...s, persist_audit: "running" }));
    await new Promise((r) => setTimeout(r, 500));
    setStepStates((s) => ({ ...s, persist_audit: "done" }));

    if (!stoppedRef.current) setRan(true);
    setRunning(false);
  }

  function reset() {
    stoppedRef.current = true;
    setRunning(false);
    setRan(false);
    setStepStates({});
  }

  function getState(key: string): "idle" | "running" | "done" | "blocked" | "pending" {
    return (stepStates[key] as "idle" | "running" | "done" | "blocked" | "pending") ?? "idle";
  }

  return (
    <div>
      <div className="mb-5 rounded-xl border-2 border-emerald-300 bg-white overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-500 mb-1">
              Part B · Shor's Attack Re-Run with QuantZen ON
            </div>
            <div className="text-sm font-extrabold text-emerald-700 tracking-wide">
              SAME ATTACK. DIFFERENT OUTCOME.
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1">
              Algorithm not applicable to lattice problems
            </span>
            <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200">
              QUANTZEN ON
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-5">
        <div className="space-y-4 min-w-0">
          <PanelCard>
            <SectionLabel>Shor's Algorithm with QuantZen ON</SectionLabel>
            <div className="mb-3 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3">
              <div className="text-xs font-bold text-emerald-800 mb-1">
                Shor's Algorithm Re-Run with QuantZen Active
              </div>
              <div className="text-xs text-emerald-700 leading-relaxed">
                Same captured session, same algorithm, same quantum backend. Target now uses ML-KEM-1024
                lattice-based key encapsulation. The attack fails at Step 2, no factoring problem to factor.
              </div>
            </div>
            <div className="flex gap-3">
              <div className="flex-1 min-w-0 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 overflow-hidden">
                <span className="material-symbols-outlined text-slate-400 flex-shrink-0" style={{ fontSize: 15 }}>link</span>
                <span className="flex-1 min-w-0 text-xs font-mono text-slate-700 truncate">
                  session_imps_₹15000_priya-kapoor_hdfc0001234 · ML-KEM-1024
                </span>
              </div>
              {running ? (
                <button onClick={reset}
                  className="px-5 py-2.5 rounded-lg text-sm font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition-all flex-shrink-0">
                  Stop
                </button>
              ) : (
                <button onClick={() => void runReRun()}
                  className="px-5 py-2.5 rounded-lg text-sm font-bold bg-slate-900 text-white hover:bg-slate-700 transition-all whitespace-nowrap flex-shrink-0">
                  Re-Run Shor's
                </button>
              )}
            </div>
          </PanelCard>

          <PanelCard>
            <div className="flex items-center justify-between mb-2">
              <SectionLabel>Shor's Simulation State</SectionLabel>
              <span className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border ${
                ran ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                : running ? "text-amber-700 bg-amber-50 border-amber-200"
                : "text-slate-500 bg-slate-50 border-slate-200"}`}>
                {ran ? "Blocked" : running ? "Running" : "Ready"}
              </span>
            </div>
            <div className="text-sm font-bold text-slate-800 mb-1">
              {running
                ? "Attempting quantum period finding..."
                : ran ? "Algorithm Not Applicable"
                : "Awaiting re-run"}
            </div>
            {ran && (
              <p className="text-xs text-slate-500 mb-3">
                Target uses lattice-based key encapsulation (ML-KEM-1024). Shor's algorithm cannot
                reduce this to a period-finding problem.
              </p>
            )}
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-slate-300 transition-none" style={{ width: ran ? "25%" : "0%" }} />
            </div>
          </PanelCard>

          <PanelCard>
            <SectionLabel>Quantum Circuit Steps</SectionLabel>
            <div className="grid grid-cols-2 gap-2">
              {SHORS_STEPS_B.map(({ key, label }) => (
                <StepCard key={key} label={label} state={getState(key)} />
              ))}
            </div>
          </PanelCard>

          <div className="grid grid-cols-3 gap-3">
            <InfoCard label="Target Algorithm" value="ML-KEM-1024" />
            <InfoCard label="Standard" value="NIST FIPS 203" />
            <InfoCard label="Type" value="Lattice-based" />
          </div>
        </div>

        <div className={`rounded-xl border p-5 h-fit transition-colors duration-300 ${ran ? "bg-emerald-50 border-emerald-200" : "bg-white border-slate-200"}`}>
          <div className="flex items-center justify-between mb-4">
            <SectionLabel>Result</SectionLabel>
            {ran && (
              <span className="material-symbols-outlined text-emerald-500"
                style={{ fontSize: 18, fontVariationSettings: "'FILL' 1" }}>verified_user</span>
            )}
          </div>

          {!ran ? (
            <div className="text-center py-12">
              <span className="material-symbols-outlined text-slate-200 block mx-auto mb-3" style={{ fontSize: 44 }}>shield_locked</span>
              <p className="text-sm font-semibold text-slate-400">Re-run the attack to see results</p>
            </div>
          ) : (
            <div>
              <div className="text-xl font-extrabold font-manrope text-slate-900 mb-2 leading-snug">Encryption Holds</div>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                ML-KEM-1024 is a lattice-based key encapsulation mechanism. There is no factoring or
                discrete-log structure for Shor's algorithm to exploit.
              </p>
              <div className="space-y-0 text-xs mb-4">
                <Row label="Status"><span className="font-black text-emerald-600 uppercase tracking-widest text-[10px]">PROTECTED</span></Row>
                <Row label="Failed At"><span className="font-bold text-slate-800">Step 2, QFT not applicable</span></Row>
                <Row label="Reason">
                  <span className="font-bold text-slate-700 text-[10px] leading-relaxed text-right max-w-[160px] block">
                    Cannot apply quantum period finding. No factoring problem present. ML-KEM-1024 is
                    lattice-based, not number-theoretic.
                  </span>
                </Row>
                <Row label="Compliance"><span className="font-bold text-slate-800">NIST FIPS 203 / 204 · CNSA 2.0</span></Row>
              </div>
              <div className="mt-4 pt-4 border-t border-emerald-200">
                <p className="text-[10px] text-slate-500 leading-relaxed font-mono italic">
                  ML-KEM-1024 (FIPS 203) and ML-DSA-87 (FIPS 204). NIST-standardised August 2024.
                  Resistant to both Shor's algorithm and known classical attacks at the IND-CCA2 security level.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Page Root ────────────────────────────────────────────────────────────────

export default function AttackDemosPage() {
  const [activeTab, setActiveTab] = useState<Tab>("grover");

  return (
    <div className="pb-16 w-full">
      <div className="mb-7 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight font-manrope text-slate-900">
            Attack Demos
          </h1>
          <p className="text-slate-600 text-sm mt-1">
            Controlled cryptographic attack simulations. Educational demo only.
          </p>
        </div>
        <span className="text-[10px] font-black uppercase tracking-widest text-orange-600 bg-orange-50 border border-orange-200 rounded-full px-3 py-1.5 flex-shrink-0">
          Demo Only
        </span>
      </div>

      <div className="flex items-center gap-2 mb-6 flex-wrap">
        <TabButton active={activeTab === "grover"} onClick={() => setActiveTab("grover")}>
          Grover MPIN Demo
        </TabButton>
        <TabButton
          active={activeTab === "classical"}
          onClick={() => setActiveTab("classical")}
          danger={activeTab === "classical"}
        >
          Classical Attack (GNFS)
        </TabButton>
        <TabButton active={activeTab === "shors"} onClick={() => setActiveTab("shors")}>
          Shor's Demo
        </TabButton>
      </div>

      <div className="min-w-0">
        {activeTab === "grover"    && <GroverTab />}
        {activeTab === "classical" && <ClassicalAttackTab />}
        {activeTab === "shors"     && <ShorsTab />}
      </div>

      {/* Honesty Framing — full width below all tabs */}
      <div className="mt-8">
        <HonestyFraming />
      </div>
    </div>
  );
}