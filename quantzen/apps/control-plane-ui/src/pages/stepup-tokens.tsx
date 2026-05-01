import { useEffect, useState } from "react";
import { fetchStepUpTokens, type StepUpTokenEntry } from "../api/client";

export function StepUpTokensPage() {
  const [rows, setRows] = useState<StepUpTokenEntry[]>([]);

  useEffect(() => {
    fetchStepUpTokens()
      .then((res) => setRows(res.tokens))
      .catch(() => setRows([]));
  }, []);

  return (
    <section>
      <h3>Step-Up Tokens</h3>
      <table>
        <thead>
          <tr>
            <th>Token ID</th>
            <th>User</th>
            <th>Profile</th>
            <th>Status</th>
            <th>Issued</th>
            <th>Expires</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.token_id}>
              <td>{row.token_id}</td>
              <td>{row.user_id}</td>
              <td>{row.profile}</td>
              <td>{row.status}</td>
              <td>{new Date(row.issued_at).toLocaleString()}</td>
              <td>{new Date(row.expires_at).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
