import { NextResponse } from "next/server";
import { createClientOptional } from "@/lib/supabase/server";
import { marketplaceService } from "@/services/marketplace-service";
import { intelligenceService } from "@/services/intelligence-service";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const client = await createClientOptional();
  if (!client) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  try {
    const vehicle = await marketplaceService.getVehicle(client, id);
    if (!vehicle) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const response = NextResponse.json(await intelligenceService.analyzeVehicle(client, vehicle));
    response.headers.set("Cache-Control", "public, s-maxage=30, stale-while-revalidate=120");
    return response;
  } catch { return NextResponse.json({ error: "intelligence_unavailable" }, { status: 503 }); }
}
