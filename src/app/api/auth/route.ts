import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cookieName, sessionId, signIn, verifyAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  return NextResponse.json(
    { authenticated: await verifyAdmin(req) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(req: NextRequest) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "Expected JSON" }, { status: 415 });
  }
  const { password } = await req.json();
  const settings = await db.storeSettings.findUnique({ where: { id: "singleton" } });
  if (!settings || !password || password !== settings.adminPassword) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }
  return signIn(req, NextResponse.json({ authenticated: true }));
}

export async function DELETE(req: NextRequest) {
  const id = sessionId(req);
  if (id) await db.adminSession.deleteMany({ where: { id } });
  const response = NextResponse.json({ success: true });
  response.cookies.delete(cookieName);
  return response;
}
