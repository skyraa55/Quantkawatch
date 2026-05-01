import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva("inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground border-transparent",
      outline: "text-foreground",
      success: "bg-emerald-600 text-white border-emerald-700",
      warning: "bg-amber-500 text-black border-amber-600",
      danger: "bg-red-600 text-white border-red-700"
    }
  },
  defaultVariants: {
    variant: "outline"
  }
});

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
