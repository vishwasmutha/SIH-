import { NextResponse } from "next/server";
import { getDataset, invalidateCache, markNotificationsRead } from "@/server/data";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getDataset();
  return NextResponse.json({ notifications: data.notifications, unread: data.notifications.filter((n) => !n.read).length });
}

export async function PATCH() {
  await markNotificationsRead();
  invalidateCache();
  return NextResponse.json({ ok: true });
}
