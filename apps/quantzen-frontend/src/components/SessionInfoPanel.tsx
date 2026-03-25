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
    <section className="panel mini">
      <h3>Session Context</h3>
      <p><strong>User:</strong> {userId ?? "-"}</p>
      <p><strong>Session:</strong> {sessionId ?? "-"}</p>
      <p><strong>Channel:</strong> {channel ?? "-"}</p>
    </section>
  );
}
