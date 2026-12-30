import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        default:
          "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)]",
        primary: "border-[#99f6e4] bg-[#eaf3ff] text-[#034bb8]",
        outline: "border-[var(--border)] bg-transparent text-[var(--muted-foreground)]",
        warning: "border-[#fde68a] bg-[#fffbeb] text-[#92400e]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { badgeVariants };
