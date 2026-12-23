import { notify } from "@/lib/push";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdmin, adminErrorResponse } from "@/lib/auth";

export const dynamic = "force-dynamic";

const NO_CACHE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

export async function GET(req: NextRequest) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();
  const orders = await db.order.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(
    orders.map((o) => ({ ...o, items: safeParse(o.items) })),
    { headers: NO_CACHE },
  );
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { customerName, customerPhone, customerAddress, customerNote, items: requested } = body;

  if (
    !customerName ||
    !customerPhone ||
    !customerAddress ||
    !Array.isArray(requested) ||
    !requested.length
  ) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const ids = requested.map((line) => line?.productId);
  if (ids.some((id) => typeof id !== "string") || new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: "Invalid or duplicate items" }, { status: 400 });
  }
  const products = await db.product.findMany({
    where: { id: { in: ids }, active: true, showPrice: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const items: Array<{
    productId: string;
    quantity: number;
    name: string;
    price: number;
    imageUrl: string | null;
    unit: string | null;
  }> = [];
  for (const { productId, quantity } of requested) {
    const p = byId.get(productId);
    if (!p || !Number.isInteger(quantity) || quantity < p.minimumQuantity || quantity > p.stock) {
      return NextResponse.json(
        {
          error:
            p && p.stock >= p.minimumQuantity
              ? `Choose ${p.minimumQuantity} to ${p.stock} for ${p.name}.`
              : "An item is unavailable. Please review your cart.",
        },
        { status: 400 },
      );
    }
    items.push({
      productId,
      quantity,
      name: p.name,
      price: p.price,
      imageUrl: p.imageUrl,
      unit: p.unit,
    });
  }
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
  const deliveryCharge = subtotal === 0 || subtotal >= 499 ? 0 : 40;
  const total = subtotal + deliveryCharge;
  if (body.total !== undefined && body.total !== total) {
    return NextResponse.json({ error: "Prices changed. Please reopen your cart." }, { status: 409 });
  }

  const orderNumber = `A3P${Date.now().toString().slice(-8)}`;

  const order = await db.order.create({
    data: {
      orderNumber,
      customerName,
      customerPhone,
      customerAddress,
      customerNote: customerNote || null,
      items: JSON.stringify(items),
      subtotal: Number(subtotal) || 0,
      deliveryCharge: Number(deliveryCharge) || 0,
      total: Number(total) || 0,
      status: "pending",
    },
  });

  notify("orders", order.id, order.orderNumber);
  return NextResponse.json({
    ...order,
    items: safeParse(order.items),
  });
}

function safeParse(s: string): unknown[] {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
