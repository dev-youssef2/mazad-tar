import { NextResponse } from "next/server";
import { createClientOptional } from "@/lib/supabase/server";
import { marketplaceService } from "@/services/marketplace-service";
import { demoMarketplace } from "@/mock/marketplace-demo";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await createClientOptional();
  const demo = demoMarketplace.getVehicle(id);
  if (demo) return NextResponse.json(demo);
  if (!client) return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    const item = await marketplaceService.getVehicle(client, id);
    return item ? NextResponse.json(item) : NextResponse.json({ error: "not_found" }, { status: 404 });
  } catch { return NextResponse.json({ error: "marketplace_unavailable" }, { status: 503 }); }
}
