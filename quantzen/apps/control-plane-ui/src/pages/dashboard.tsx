export function Dashboard({
  stats,
  policyMode,
  posture,
  channelBreakdown,
  failuresByChannel,
  stepUpByChannel
}: {
  stats: {
    total: number;
    blocked: number;
    replays: number;
    protectedTransactions: number;
    attacksBlocked: number;
    protectedPercentage: number;
    authorized: number;
    authorizationBlocked: number;
    stepUpRequiredEvents: number;
    downgradeAttemptsBlocked: number;
    identityBindingFailures: number;
    stepUpFailures: number;
  };
  policyMode: "strict" | "standard";
  posture: {
    total: number;
    enforce: number;
    monitor: number;
    disabled: number;
    pqc_enforced: number;
    user_bound_required: number;
    step_up_enabled: number;
    by_channel?: Record<string, number>;
  };
  channelBreakdown: Record<string, number>;
  failuresByChannel: Record<string, number>;
  stepUpByChannel: Record<string, number>;
}) {
  const channels = Object.keys(channelBreakdown).sort();
  return (
    <section>
      <div className="cards">
        <article className="card">
        <h3>Total Transactions</h3>
        <p>{stats.total}</p>
        </article>
        <article className="card warning">
        <h3>Blocked Requests</h3>
        <p>{stats.blocked}</p>
        </article>
        <article className="card danger">
        <h3>Replay Attempts</h3>
        <p>{stats.replays}</p>
        </article>
        <article className="card">
        <h3>Protected %</h3>
        <p>{stats.protectedPercentage}%</p>
        </article>
        <article className="card">
        <h3>Attacks Blocked</h3>
        <p>{stats.attacksBlocked}</p>
        </article>
        <article className={`card ${policyMode === "strict" ? "success" : "warning"}`}>
        <h3>Policy Mode</h3>
        <p>{policyMode}</p>
        </article>
        <article className="card success">
        <h3>Authorized Txns</h3>
        <p>{stats.authorized}</p>
        </article>
        <article className="card warning">
        <h3>Auth Blocks</h3>
        <p>{stats.authorizationBlocked}</p>
        </article>
        <article className="card warning">
        <h3>Step-Up Events</h3>
        <p>{stats.stepUpRequiredEvents}</p>
        </article>
        <article className="card danger">
        <h3>Downgrade Attempts</h3>
        <p>{stats.downgradeAttemptsBlocked}</p>
        </article>
        <article className="card warning">
        <h3>Identity Bind Failures</h3>
        <p>{stats.identityBindingFailures}</p>
        </article>
        <article className="card warning">
        <h3>Step-Up Failures</h3>
        <p>{stats.stepUpFailures}</p>
        </article>
        <article className="card">
        <h3>Protected Services</h3>
        <p>{posture.enforce}</p>
        </article>
        <article className="card warning">
        <h3>Monitor Services</h3>
        <p>{posture.monitor}</p>
        </article>
        <article className="card danger">
        <h3>Disabled Services</h3>
        <p>{posture.disabled}</p>
        </article>
        <article className="card">
        <h3>PQC Enforced Services</h3>
        <p>{posture.pqc_enforced}</p>
        </article>
        <article className="card">
        <h3>User-Bound Services</h3>
        <p>{posture.user_bound_required}</p>
        </article>
        <article className="card">
        <h3>Step-Up Enabled</h3>
        <p>{posture.step_up_enabled}</p>
        </article>
      </div>

      <h3>Channel Breakdown</h3>
      <table>
        <thead>
          <tr>
            <th>Channel</th>
            <th>Transactions</th>
            <th>Failures</th>
            <th>Step-Up Triggers</th>
          </tr>
        </thead>
        <tbody>
          {channels.length === 0 ? (
            <tr>
              <td colSpan={4}>No channel data yet.</td>
            </tr>
          ) : (
            channels.map((channel) => (
              <tr key={channel}>
                <td>{channel}</td>
                <td>{channelBreakdown[channel] ?? 0}</td>
                <td>{failuresByChannel[channel] ?? 0}</td>
                <td>{stepUpByChannel[channel] ?? 0}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  );
}
