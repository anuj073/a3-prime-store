import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminErrorResponse, sessionId, verifyAdmin } from "@/lib/auth";
import { pushKey, validEndpoint } from "@/lib/push";

export async function GET() {
  return NextResponse.json({ publicKey: (await pushKey()).publicKey });
}

export async function POST(req: NextRequest) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "Expected JSON" }, { status: 415 });
  }
  const { subscription, topic, enabled } = await req.json();
  const { endpoint, keys } = subscription || {};
  if (topic !== "products" && topic !== "orders") return new NextResponse(null, { status: 400 });
  if (topic === "orders" && !(await verifyAdmin(req))) return adminErrorResponse();
  if (
    typeof endpoint !== "string" ||
    endpoint.length > 2048 ||
    !validEndpoint(endpoint) ||
    !/^[\w-]{22}$/.test(keys?.auth) ||
    !/^[\w-]{87}$/.test(keys?.p256dh)
  ) {
    return NextResponse.json({ error: "Unsupported subscription" }, { status: 400 });
  }
  const adminId = sessionId(req);
  const device = await db.pushDevice.findUnique({ where: { endpoint } });
  if (device && (device.auth !== keys.auth || device.p256dh !== keys.p256dh)) {
    return new NextResponse(null, { status: 409 });
  }
  if (typeof enabled !== "boolean") {
    return NextResponse.json({
      enabled: !!device && (topic === "products" ? device.products : device.adminId === adminId),
    });
  }
  const changes = topic === "products" ? { products: enabled } : { adminId: enabled ? adminId : null };
  await db.pushDevice.upsert({
    where: { endpoint },
    update: changes,
    create: { endpoint, auth: keys.auth, p256dh: keys.p256dh, ...changes },
  });
  if (!enabled) await db.pushDevice.deleteMany({ where: { endpoint, adminId: null, products: false } });
  return NextResponse.json({ enabled });
}
