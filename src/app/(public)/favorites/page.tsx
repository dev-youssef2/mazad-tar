import type { Metadata } from "next";
import { WatchlistGrid } from "@/components/marketplace/watchlist-grid";
import { Container } from "@/components/ui/container";
export const metadata: Metadata = { title: "قائمة المتابعة", description: "تابع السيارات اللي تهمك وحركة مزاداتها في مكان واحد.", alternates: { canonical: "/favorites" } };
export default function FavoritesPage() { return <Container className="py-8"><header className="mb-6"><p className="text-xs font-bold tracking-wide text-primary">سيارات تهمك</p><h1 className="mt-2 text-3xl font-black">قائمة المتابعة</h1><p className="mt-2 text-sm text-muted-foreground">احفظ السيارة اللي لفتت نظرك وارجع لها بسهولة. وإذا سجلت دخولك، تبقى القائمة محفوظة في حسابك.</p></header><WatchlistGrid /></Container>; }
