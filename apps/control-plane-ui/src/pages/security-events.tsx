export function SecurityEvents({ events }: { events: Record<string, number> }) {
  const rows = Object.entries(events).sort((a, b) => b[1] - a[1]);

  return (
    <section>
      <h3>Security Events</h3>
      {rows.length === 0 ? (
        <p>No blocked security events recorded yet.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Event</th>
              <th>Count</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([event, count]) => (
              <tr key={event}>
                <td>{event}</td>
                <td>{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
