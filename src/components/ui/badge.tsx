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
