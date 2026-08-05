import type { Metadata } from "next";
import { ComparisonWorkspace } from "@/components/marketplace/comparison-workspace";
import { Container } from "@/components/ui/container";
export const metadata: Metadata = { title: "مقارنة السيارات", description: "قارن المواصفات والمزايدة الحالية ونشاط المزاد بين السيارات التي اخترتها.", alternates: { canonical: "/compare" } };
export default function ComparePage() { return <Container className="py-8"><header className="mb-6"><p className="text-xs font-bold tracking-wide text-primary">اختيار أوضح</p><h1 className="mt-2 text-3xl font-black">قارن قبل المزايدة</h1><p className="mt-2 text-sm text-muted-foreground">قارن حتى أربع سيارات وشوف أهم الفروقات في مكان واحد.</p></header><ComparisonWorkspace /></Container>; }
