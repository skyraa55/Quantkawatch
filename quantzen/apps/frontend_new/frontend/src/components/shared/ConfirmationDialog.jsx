import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import LoadingSpinner from './LoadingSpinner';

/**
 * Generic confirmation dialog — reused by Pay and Credit Card modules.
 *
 * Props:
 *   open        — boolean
 *   title       — string
 *   description — string (optional)
 *   details     — array of { label, value } pairs shown in a summary table
 *   confirmLabel — string (default "Confirm")
 *   onConfirm   — () => void
 *   onCancel    — () => void
 *   loading     — boolean (disables confirm button)
 */
export default function ConfirmationDialog({
  open,
  title,
  description,
  details = [],
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  loading = false,
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !loading) onCancel(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-bank-text">{title}</DialogTitle>
          {description && (
            <DialogDescription className="text-bank-muted">{description}</DialogDescription>
          )}
        </DialogHeader>

        {details.length > 0 && (
          <div className="mt-2 rounded-lg border border-bank-border overflow-hidden">
            {details.map(({ label, value }, i) => (
              <div
                key={i}
                className={`flex items-center justify-between px-4 py-3 text-sm ${
                  i < details.length - 1 ? 'border-b border-bank-border' : ''
                } ${i % 2 === 0 ? 'bg-bank-bg' : 'bg-white'}`}
              >
                <span className="text-bank-muted">{label}</span>
                <span className="font-medium text-bank-text">{value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-3 mt-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 h-11 border border-navy text-navy bg-white font-semibold rounded-lg hover:bg-navy/5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 h-11 bg-navy text-white font-semibold rounded-lg hover:bg-navy/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <LoadingSpinner size="sm" /> Processing…
              </span>
            ) : confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
