import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandLogo } from "@/components/brand/brand-logo";

export default function PublicLoading() {
  return <Container className="py-8"><div className="mb-8 flex items-center gap-4"><BrandLogo variant="icon" className="h-12 w-12 rounded-xl shadow-sm" /><div className="grid flex-1 gap-3"><Skeleton className="h-8 w-64 max-w-full" /><Skeleton className="h-4 w-full max-w-xl" /></div></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div key={index} className="overflow-hidden rounded-2xl border bg-card"><Skeleton className="aspect-[4/3] w-full rounded-none" /><div className="space-y-3 p-4"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-10 w-full" /></div></div>)}</div></Container>;
}
