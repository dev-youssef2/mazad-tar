import Link from "next/link";
import { CarFront, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export default function VehicleNotFound() {
  return <Container className="grid min-h-[60vh] place-items-center py-10"><div className="w-full max-w-xl rounded-2xl border border-dashed bg-card p-8 text-center"><CarFront className="mx-auto h-10 w-10 text-muted-foreground" /><h1 className="mt-4 text-2xl font-black">هذه السيارة غير متاحة</h1><p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">قد يكون المزاد انتهى أو توقف عرض السيارة. تصفح المزادات الحالية للعثور على خيارات مشابهة.</p><Button asChild className="mt-5"><Link href="/auctions"><Search /> تصفح المزادات</Link></Button></div></Container>;
}
