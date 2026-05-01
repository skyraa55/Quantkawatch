import { useEffect, useState } from "react";
import { fetchDevices, type DeviceEntry } from "../api/client";
import { Badge } from "../components/ui";

export function DevicesPage() {
  const [rows, setRows] = useState<DeviceEntry[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetchDevices("local")
      .then((res) => setRows(res.devices))
      .catch(() => setRows([]));
  }, []);

  return (
    <section>
      <h3>Device Registry (TPM-Style Local Demo)</h3>
      <div className="row">
        <input
          placeholder="Search device / user / TPM key"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <table>
        <thead>
          <tr>
            <th>Device</th>
            <th>User</th>
            <th>Status</th>
            <th>Trust Level</th>
            <th>TPM Key ID</th>
            <th>Attestation</th>
            <th>TPM Public Key</th>
            <th>Channels</th>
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
                row.device_id.toLowerCase().includes(q) ||
                row.user_id.toLowerCase().includes(q) ||
                row.tpm_key_id.toLowerCase().includes(q)
              );
            })
            .map((row) => (
            <tr key={row.device_id}>
              <td>{row.device_id}</td>
              <td>{row.user_id}</td>
              <td><Badge tone={row.status === "active" ? "ok" : "warn"}>{row.status}</Badge></td>
              <td><Badge tone={row.trust_level === "trusted" ? "ok" : "warn"}>{row.trust_level}</Badge></td>
              <td>{row.tpm_key_id}</td>
              <td>{row.tpm_attestation}</td>
              <td><code>{row.tpm_public_key_pem.split("\n")[1] ?? "n/a"}</code></td>
              <td>{row.allowed_channels.join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
