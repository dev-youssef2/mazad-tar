import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  try {
    const client = createAdminClient();
    const { data, error } = await client.rpc("run_auction_scheduler", { p_batch_size: 250 });
    if (error) throw error;
    return NextResponse.json({ ok: true, result: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("auction scheduler failed", error);
    return NextResponse.json({ ok: false, error: "scheduler_failed" }, { status: 500 });
  }
}
