import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

const VARIANT_ICON = {
  default: { icon: 'check_circle', color: 'text-emerald-500' },
  destructive: { icon: 'error', color: 'text-red-500' },
}

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, variant = 'default', ...props }) {
        const { icon, color } = VARIANT_ICON[variant] ?? VARIANT_ICON.default
        return (
          <Toast key={id} variant={variant} {...props}>
            <span className={`material-symbols-outlined text-[22px] shrink-0 mt-0.5 ${color}`}>{icon}</span>
            <div className="grid gap-0.5 min-w-0">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
