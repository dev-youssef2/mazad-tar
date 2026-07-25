import { Badge } from "@/components/ui/badge";
import type { VehicleStatus } from "@/types/database";

const LABELS: Record<string, string> = {
  draft: "مسودة",
  pending_review: "قيد المراجعة",
  approved: "مقبولة",
  rejected: "مرفوضة",
  ready_for_auction: "جاهزة للمزاد",
  in_auction: "في المزاد",
  sold: "مباعة",
  withdrawn: "مسحوبة",
};

export function VehicleStatusBadge({ status }: { status: VehicleStatus }) {
  const label = LABELS[status] ?? status;
  if (status === "approved") return <Badge variant="success">{label}</Badge>;
  if (status === "pending_review") return <Badge variant="warning">{label}</Badge>;
  if (status === "rejected") return <Badge variant="live">{label}</Badge>;
  if (status === "draft") return <Badge variant="muted">{label}</Badge>;
  return <Badge variant="secondary">{label}</Badge>;
}
