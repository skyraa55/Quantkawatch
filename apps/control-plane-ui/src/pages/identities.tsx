import { useEffect, useState } from "react";
import { fetchIdentities, type IdentityEntry } from "../api/client";

export function IdentitiesPage() {
  const [rows, setRows] = useState<IdentityEntry[]>([]);

  useEffect(() => {
    fetchIdentities("local")
      .then((res) => setRows(res.users))
      .catch(() => setRows([]));
  }, []);

  return (
    <section>
      <h3>Identity Registry</h3>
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
          {rows.map((row) => (
            <tr key={row.user_id}>
              <td>{row.user_id}</td>
              <td>{row.user_key_id}</td>
              <td>{row.user_status}</td>
              <td>{row.allowed_channels.join(", ")}</td>
              <td>{row.linked_device_ids.join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
