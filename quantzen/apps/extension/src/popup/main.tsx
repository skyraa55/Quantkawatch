import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { readStatus } from '../state/status.js';

const App = (): React.JSX.Element => {
  const [status, setStatus] = useState<Awaited<ReturnType<typeof readStatus>> | null>(null);

  useEffect(() => {
    void readStatus().then(setStatus);
  }, []);

  return (
    <main style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo', padding: 12, width: 340 }}>
      <h1>QuantZen</h1>
      {status ? (
        <ul>
          <li>Key version: {status.keyVersion ?? 'none'}</li>
          <li>Entropy bytes: {status.entropyBytes}</li>
          <li>Entropy healthy: {String(status.entropyHealthy)}</li>
          <li>Fallback active: {String(status.fallbackActive)}</li>
          <li>Last handshake: {status.lastHandshakeMs ? new Date(status.lastHandshakeMs).toISOString() : 'never'}</li>
          <li>Last error: {status.lastError ?? 'none'}</li>
        </ul>
      ) : (
        <p>Loading...</p>
      )}
    </main>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
