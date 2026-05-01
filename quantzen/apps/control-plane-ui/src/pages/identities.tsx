import { useEffect, useState } from "react";
import { fetchIdentities, type IdentityEntry } from "../api/client";
import { Badge } from "../components/ui";

export function IdentitiesPage() {
  const [rows, setRows] = useState<IdentityEntry[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetchIdentities("local")
      .then((res) => setRows(res.users))
      .catch(() => setRows([]));
  }, []);

  return (
    <section>
      <h3>Identity Registry</h3>
      <div className="row">
        <input
          placeholder="Search user / key / device"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <table>
        <thead>
          <tr>
            <th>User</th>
            <th>Key ID</th>
            <th>Status</th>
            <th>Channels</th>
            <th>Linked Devices</th>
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
                row.user_id.toLowerCase().includes(q) ||
                row.user_key_id.toLowerCase().includes(q) ||
                row.linked_device_ids.some((deviceId) => deviceId.toLowerCase().includes(q))
              );
            })
            .map((row) => (
            <tr key={row.user_id}>
              <td>{row.user_id}</td>
              <td>{row.user_key_id}</td>
              <td><Badge tone={row.user_status === "active" ? "ok" : "warn"}>{row.user_status}</Badge></td>
              <td>{row.allowed_channels.join(", ")}</td>
              <td>{row.linked_device_ids.join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
