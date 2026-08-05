import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() { return <Container className="py-8"><Skeleton className="aspect-[16/8] w-full rounded-2xl" /><div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]"><div className="space-y-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-48 w-full" /><Skeleton className="h-64 w-full" /></div><Skeleton className="h-80 w-full" /></div></Container>; }
