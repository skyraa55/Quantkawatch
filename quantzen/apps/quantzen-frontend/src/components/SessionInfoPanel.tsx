import { BadgeCheck, Clock3, UserRound } from "lucide-react";

export function SessionInfoPanel({
  userId,
  sessionId,
  channel
}: {
  userId?: string;
  sessionId?: string;
  channel?: string;
}) {
  return (
    <section className="panel mini context-card">
      <h3>
        <Clock3 size={15} /> Session Context
      </h3>
      <p><strong>User:</strong> {userId ?? "-"}</p>
      <p><strong>Session:</strong> {sessionId ?? "-"}</p>
      <p><strong>Channel:</strong> {channel ?? "-"}</p>
      <div className="status-pill ok">
        <BadgeCheck size={13} />
        <span>Bound Session</span>
      </div>
      <div className="status-pill">
        <UserRound size={13} />
        <span>Identity Context Active</span>
      </div>
    </section>
  );
}
