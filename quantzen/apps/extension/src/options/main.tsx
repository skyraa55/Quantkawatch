import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

const Options = (): React.JSX.Element => {
  const [apiBaseUrl, setApiBaseUrl] = useState('https://localhost:3000');

  const save = async (): Promise<void> => {
    await chrome.storage.local.set({ apiBaseUrl, targetOrigins: [apiBaseUrl] });
  };

  return (
    <main style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo', padding: 12 }}>
      <h1>QuantZen Options</h1>
      <label>
        API Base URL
        <input value={apiBaseUrl} onChange={(e) => setApiBaseUrl(e.target.value)} />
      </label>
      <button onClick={() => void save()}>Save</button>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(<Options />);
