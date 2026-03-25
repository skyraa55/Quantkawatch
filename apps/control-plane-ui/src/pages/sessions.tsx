import { useEffect, useState } from "react";
import { fetchSessions, type SessionEntry } from "../api/client";

export function SessionsPage() {
  const [rows, setRows] = useState<SessionEntry[]>([]);

  useEffect(() => {
    fetchSessions()
      .then((res) => setRows(res.sessions))
      .catch(() => setRows([]));
  }, []);

  return (
    <section>
      <h3>Session Registry</h3>
      <table>
        <thead>
          <tr>
            <th>Session</th>
            <th>User</th>
            <th>Device</th>
            <th>Channel</th>
            <th>Status</th>
            <th>Expires</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.session_id}>
              <td>{row.session_id}</td>
              <td>{row.user_id}</td>
              <td>{row.device_id}</td>
              <td>{row.channel}</td>
              <td>{row.status}</td>
              <td>{new Date(row.expires_at).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
