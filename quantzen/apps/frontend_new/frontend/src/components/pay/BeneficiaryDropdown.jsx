import { useState, useRef, useEffect } from 'react';

export default function BeneficiaryDropdown({ beneficiaries, value, onChange, error }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selected = beneficiaries.find((b) => b.id === value);

  const filtered = query.trim()
    ? beneficiaries.filter(
        (b) =>
          b.name.toLowerCase().includes(query.toLowerCase()) ||
          b.bank.toLowerCase().includes(query.toLowerCase())
      )
    : beneficiaries;

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelect = (b) => {
    onChange(b.id);
    setQuery('');
    setOpen(false);
  };

  const handleInputChange = (e) => {
    setQuery(e.target.value);
    onChange('');
    setOpen(true);
  };

  const displayValue = open ? query : (selected ? selected.name : query);

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-sm font-medium text-bank-text mb-1.5">
        Beneficiary
      </label>
      <input
        type="text"
        value={displayValue}
        onChange={handleInputChange}
        onFocus={() => setOpen(true)}
        placeholder="Search by name or bank…"
        className={`w-full h-12 px-3 rounded-lg border text-bank-text text-sm outline-none transition-colors
          ${error
            ? 'border-bank-danger focus:border-bank-danger focus:ring-2 focus:ring-bank-danger/20'
            : 'border-bank-border focus:border-vivid-blue focus:ring-2 focus:ring-vivid-blue/20'
          }`}
      />
      {error && <p className="mt-1 text-xs text-bank-danger">{error}</p>}

      {open && filtered.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full bg-white border border-bank-border rounded-lg shadow-card overflow-hidden">
          {filtered.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => handleSelect(b)}
                className="w-full px-4 py-3 text-left hover:bg-bank-bg transition-colors flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-medium text-bank-text">{b.name}</p>
                  <p className="text-xs text-bank-muted">{b.bank} · {b.accountNo}</p>
                </div>
                <span className="text-xs text-bank-muted flex-shrink-0">{b.ifsc}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && filtered.length === 0 && query && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-bank-border rounded-lg shadow-card px-4 py-3 text-sm text-bank-muted">
          No beneficiaries found.
        </div>
      )}
    </div>
  );
}
