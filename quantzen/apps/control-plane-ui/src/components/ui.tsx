import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";

export function Badge({
  tone = "neutral",
  children
}: {
  tone?: "neutral" | "ok" | "warn" | "danger";
  children: ReactNode;
}) {
  const tones: Record<string, string> = {
    neutral: "border-slate-500/40 bg-slate-500/20 text-slate-100",
    ok: "border-emerald-700 bg-emerald-600 text-white",
    warn: "border-amber-700 bg-amber-500 text-black",
    danger: "border-red-700 bg-red-600 text-white"
  };
  return <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline: "border border-input bg-background hover:bg-muted"
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3 text-xs"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "sm"
    }
  }
);

export function CompactButton({
  children,
  className,
  variant,
  size,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> &
  { children: ReactNode } &
  VariantProps<typeof buttonVariants>) {
  return (
    <button {...props} className={`${buttonVariants({ variant, size })} ${className ?? ""}`.trim()}>
      {children}
    </button>
  );
}

export function DrawerPanel({
  open,
  title,
  children,
  onClose
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  if (!open) {
    return null;
  }
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed right-0 top-0 z-50 h-screen w-full max-w-2xl border-l bg-card p-4 shadow-lg">
          <div className="mb-3 flex items-center justify-between">
            <h3>{title}</h3>
            <button className="rounded-md p-1 hover:bg-muted" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
          <div className="h-[calc(100vh-90px)] overflow-auto">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
