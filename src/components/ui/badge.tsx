import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        outline: "border-border bg-card text-foreground",
        live: "border-transparent bg-live text-white shadow-sm",
        success: "border-transparent bg-success text-white",
        warning: "border-transparent bg-warning text-white",
        accent: "border-transparent bg-accent text-accent-foreground",
        muted: "border-transparent bg-muted text-muted-foreground",
        info: "border-transparent bg-info text-white",
        softLive: "border-live/20 bg-live/10 text-live",
        softUpcoming: "border-status-upcoming/20 bg-status-upcoming/10 text-status-upcoming",
        softEnded: "border-status-ended/20 bg-status-ended/10 text-status-ended",
        softSold: "border-status-sold/20 bg-status-sold/10 text-status-sold",
        inspection:
          "border-emerald-300 bg-gradient-to-l from-emerald-100 to-emerald-50 px-3.5 py-1.5 text-emerald-950 shadow-[0_3px_10px_rgba(5,150,105,0.14)] ring-1 ring-emerald-500/10 dark:border-emerald-600 dark:from-emerald-900 dark:to-emerald-950 dark:text-emerald-50",
        verified:
          "border-blue-300 bg-gradient-to-l from-blue-100 to-sky-50 px-3.5 py-1.5 text-blue-950 shadow-[0_3px_10px_rgba(37,99,235,0.14)] ring-1 ring-blue-500/10 dark:border-blue-600 dark:from-blue-900 dark:to-sky-950 dark:text-blue-50",
        walletAvailable: "border-transparent wallet-available",
        walletReserved: "border-transparent wallet-reserved",
        walletBlocked: "border-transparent wallet-blocked",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { badgeVariants };
