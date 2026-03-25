import { useEffect, useState } from "react";
import { fetchDevices, type DeviceEntry } from "../api/client";

export function DevicesPage() {
  const [rows, setRows] = useState<DeviceEntry[]>([]);

  useEffect(() => {
    fetchDevices("local")
      .then((res) => setRows(res.devices))
      .catch(() => setRows([]));
  }, []);

  return (
    <section>
      <h3>Device Registry (TPM-Style Local Demo)</h3>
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
          {rows.map((row) => (
            <tr key={row.device_id}>
              <td>{row.device_id}</td>
              <td>{row.user_id}</td>
              <td>{row.status}</td>
              <td>{row.trust_level}</td>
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
