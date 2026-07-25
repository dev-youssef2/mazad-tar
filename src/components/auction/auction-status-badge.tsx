import type { AuctionStatus } from "@/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function AuctionStatusBadge({
  status,
  label,
  className,
}: {
  status: AuctionStatus;
  label: string;
  className?: string;
}) {
  if (status === "live") {
    return (
      <Badge variant="live" className={cn("gap-1.5", className)}>
        <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden />
        {label}
      </Badge>
    );
  }

  if (status === "upcoming") {
    return (
      <Badge variant="softUpcoming" className={className}>
        {label}
      </Badge>
    );
  }

  if (status === "ended") {
    return (
      <Badge variant="softEnded" className={className}>
        {label}
      </Badge>
    );
  }

  return (
    <Badge variant="muted" className={className}>
      {label}
    </Badge>
  );
}
