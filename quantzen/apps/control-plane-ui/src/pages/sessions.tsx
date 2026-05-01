import { useEffect, useState } from "react";
import { fetchSessions, type SessionEntry } from "../api/client";
import { Badge } from "../components/ui";

export function SessionsPage() {
  const [rows, setRows] = useState<SessionEntry[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetchSessions()
      .then((res) => setRows(res.sessions))
      .catch(() => setRows([]));
  }, []);

  return (
    <section>
      <h3>Session Registry</h3>
      <div className="row">
        <input
          placeholder="Search session / user / device"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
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
          {rows
            .filter((row) => {
              const q = query.trim().toLowerCase();
              if (!q) {
                return true;
              }
              return (
                row.session_id.toLowerCase().includes(q) ||
                row.user_id.toLowerCase().includes(q) ||
                row.device_id.toLowerCase().includes(q)
              );
            })
            .map((row) => (
            <tr key={row.session_id}>
              <td>{row.session_id}</td>
              <td>{row.user_id}</td>
              <td>{row.device_id}</td>
              <td>{row.channel}</td>
              <td><Badge tone={row.status === "active" ? "ok" : "warn"}>{row.status}</Badge></td>
              <td>{new Date(row.expires_at).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
