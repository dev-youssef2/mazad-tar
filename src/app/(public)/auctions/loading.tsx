import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";

export default function AuctionsLoading() {
  return <><header className="border-b bg-card"><Container className="py-8 sm:py-10"><Skeleton className="h-4 w-24" /><Skeleton className="mt-3 h-9 w-72 max-w-full" /><Skeleton className="mt-3 h-4 w-full max-w-xl" /></Container></header><Container className="py-6 sm:py-8"><div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]"><Skeleton className="h-[38rem] rounded-2xl" /><div><Skeleton className="mb-4 h-20 rounded-2xl" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div key={index} className="overflow-hidden rounded-2xl border bg-card"><Skeleton className="aspect-[4/3] w-full rounded-none" /><div className="space-y-3 p-4"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-10 w-full" /></div></div>)}</div></div></div></Container></>;
}
