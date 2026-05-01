import { formatINR } from '../../lib/format';

export default function CardDisplay({ outstanding, minDue }) {
  // Calculate a due date 15 days from now for realism
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 15);
  const dueDateStr = dueDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <div className="relative rounded-card overflow-hidden text-white select-none"
      style={{ background: 'linear-gradient(135deg, #1B3A6B 0%, #0f2347 50%, #1a1a2e 100%)', minHeight: '200px' }}>
      {/* Decorative circles */}
      <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-white/5" />
      <div className="absolute -bottom-16 -left-8 w-56 h-56 rounded-full bg-white/5" />

      <div className="relative p-6">
        {/* Bank name + chip */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="text-white font-bold text-lg tracking-wide">FAKE BANK</p>
            <p className="text-white/60 text-xs">Platinum Credit Card</p>
          </div>
          {/* EMV chip icon */}
          <div className="w-10 h-8 rounded-md border border-white/30 grid grid-cols-3 gap-px p-1 opacity-70">
            {Array(9).fill(0).map((_, i) => (
              <div key={i} className="bg-white/40 rounded-sm" />
            ))}
          </div>
        </div>

        {/* Masked card number */}
        <p className="font-mono text-lg tracking-[0.2em] mb-6 text-white/90">
          XXXX &nbsp; XXXX &nbsp; XXXX &nbsp; 4242
        </p>

        {/* Outstanding + Min Due + Due Date */}
        <div className="flex items-end justify-between">
          <div>
            <p className="text-white/50 text-xs uppercase tracking-wider mb-1">Outstanding</p>
            <p className="text-xl font-bold">{formatINR(outstanding)}</p>
          </div>
          <div className="text-right">
            <p className="text-white/50 text-xs uppercase tracking-wider mb-1">Min Due</p>
            <p className="text-base font-semibold">{formatINR(minDue)}</p>
          </div>
          <div className="text-right">
            <p className="text-white/50 text-xs uppercase tracking-wider mb-1">Due Date</p>
            <p className="text-sm text-white/80">{dueDateStr}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
