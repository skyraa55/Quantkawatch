import { useEffect, useState } from "react";
import { fetchKeys } from "../api/client";

export function KeysPage() {
  const [environment, setEnvironment] = useState<"local" | "uat" | "prod">("local");
  const [keys, setKeys] = useState<Array<{ key_id: string; algorithm: string; provider: string; version: string; status: string; created_at: string }>>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchKeys(environment)
      .then((response) => {
        setKeys(response.keys);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load keys"));
  }, [environment]);

  return (
    <section>
      <h3>Key Registry</h3>
      <div className="row">
        <label>Environment:</label>
        <select value={environment} onChange={(event) => setEnvironment(event.target.value as "local" | "uat" | "prod")}>
          <option value="local">local</option>
          <option value="uat">uat</option>
          <option value="prod">prod</option>
        </select>
      </div>
      {error && <p>{error}</p>}
      <table>
        <thead>
          <tr>
            <th>Key ID</th>
            <th>Algorithm</th>
            <th>Provider</th>
            <th>Version</th>
            <th>Status</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((key) => (
            <tr key={key.key_id}>
              <td>{key.key_id}</td>
              <td>{key.algorithm}</td>
              <td>{key.provider}</td>
              <td>{key.version}</td>
              <td>{key.status}</td>
              <td>{new Date(key.created_at).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
