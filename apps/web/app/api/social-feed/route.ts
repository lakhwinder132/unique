import { NextRequest, NextResponse } from "next/server";
import { getFarmVideoFeed } from "./youtube-feed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1";
  try {
    const feed = await getFarmVideoFeed(forceRefresh);
    return NextResponse.json(feed, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("[social-feed] Could not retrieve the public PAU YouTube feed:", error);
    return NextResponse.json(
      { error: "Farm videos are temporarily unavailable. Please try again shortly." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
