import { db } from "@/lib/db";
import { verifyAdmin, adminErrorResponse } from "@/lib/auth";
import { visible } from "@/lib/catalog";
import { allow, client } from "@/lib/limits";
const headers = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  if (new URL(req.url).searchParams.get("scope") === "cart") {
    if (!(await verifyAdmin(req))) return adminErrorResponse();
    const events = await db.cartActivity.findMany({
      where: { updatedAt: { gte: new Date(Date.now() - 86400000) } },
      orderBy: { updatedAt: "desc" },
      take: 30,
      include: { product: { select: { name: true } } },
    });
    return Response.json(
      events.map((e) => ({
        id: e.productId + "-" + e.hour.toISOString(),
        name: e.product.name,
        at: e.updatedAt,
        additions: e.additions,
      })),
      { headers },
    );
  }
  const products = await db.product.findMany({
    where: { ...visible, publishedAt: { not: null } },
    orderBy: { publishedAt: "desc" },
    take: 20,
    select: { id: true, name: true, publishedAt: true },
  });
  return Response.json(
    products.map((p) => ({ id: p.id, name: p.name, at: p.publishedAt })),
    { headers },
  );
}

// Anonymous, best-effort shopping activity. Never use this for stock or revenue.
export async function POST(req: Request) {
  const id = (await req.json().catch(() => null))?.productId;
  if (typeof id !== "string" || !id || id.length > 64)
    return new Response(null, { status: 400 });
  if (!(await allow("cart:" + client(req), 90, 60)))
    return new Response(null, { status: 429 });
  const product = await db.product.findFirst({
    where: { id, ...visible, showPrice: true, stock: { gt: 0 } },
    select: { id: true },
  });
  if (!product) return new Response(null, { status: 404 });
  const hour = new Date(Math.floor(Date.now() / 3600000) * 3600000);
  await db.cartActivity.upsert({
    where: { productId_hour: { productId: id, hour } },
    create: { productId: id, hour },
    update: { additions: { increment: 1 } },
  });
  if (Math.random() < 0.05)
    await db.cartActivity.deleteMany({
      where: { hour: { lt: new Date(Date.now() - 48 * 3600000) } },
    });
  return new Response(null, { status: 204 });
}
