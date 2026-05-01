import { useEffect, useState } from "react";
import { fetchCryptoCapabilities } from "../api/client";

export function CapabilitiesPage() {
  const [capabilities, setCapabilities] = useState<
    Array<{ algorithm: string; status: "real" | "local-demo" | "unavailable"; provider: string; notes: string }>
  >([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchCryptoCapabilities()
      .then((response) => {
        setCapabilities(response.capabilities);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load capabilities"));
  }, []);

  return (
    <section>
      <h3>Crypto Capabilities</h3>
      {error && <p>{error}</p>}
      <table>
        <thead>
          <tr>
            <th>Algorithm</th>
            <th>Status</th>
            <th>Provider</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {capabilities.map((item) => (
            <tr key={item.algorithm}>
              <td>{item.algorithm}</td>
              <td>
                <span className={`status-badge ${item.status === "real" ? "ok" : item.status === "local-demo" ? "warn" : "danger"}`}>
                  {item.status}
                </span>
              </td>
              <td>{item.provider}</td>
              <td>{item.notes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
