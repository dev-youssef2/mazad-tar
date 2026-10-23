import { NextRequest, NextResponse } from "next/server";
import { createClientOptional } from "@/lib/supabase/server";
import { marketplaceService } from "@/services/marketplace-service";
import { parseMarketplaceFilters } from "@/domain/marketplace";
import { demoMarketplace } from "@/mock/marketplace-demo";
import { isShowcaseDataEnabled } from "@/lib/showcase";

export async function GET(request: NextRequest) {
  const client = await createClientOptional();
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const filters = parseMarketplaceFilters(params);
  if (!client) {
    return isShowcaseDataEnabled()
      ? NextResponse.json(demoMarketplace.list(filters))
      : NextResponse.json({ error: "marketplace_unavailable" }, { status: 503 });
  }
  try { return NextResponse.json(await marketplaceService.list(client, filters)); }
  catch {
    return isShowcaseDataEnabled()
      ? NextResponse.json(demoMarketplace.list(filters))
      : NextResponse.json({ error: "marketplace_unavailable" }, { status: 503 });
  }
}
