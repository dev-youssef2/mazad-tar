import { NextRequest, NextResponse } from "next/server";
import { createClientOptional } from "@/lib/supabase/server";
import { marketplaceService } from "@/services/marketplace-service";
import { parseMarketplaceFilters } from "@/domain/marketplace";
import { demoMarketplace } from "@/mock/marketplace-demo";

export async function GET(request: NextRequest) {
  const client = await createClientOptional();
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const filters = parseMarketplaceFilters(params);
  if (!client) return NextResponse.json(demoMarketplace.list(filters));
  try { return NextResponse.json(await marketplaceService.list(client, filters)); }
  catch { return NextResponse.json(demoMarketplace.list(filters)); }
}
