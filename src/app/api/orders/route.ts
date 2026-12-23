import { notify } from "@/lib/push";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Order } from "@prisma/client";
import { db } from "@/lib/db";
import { verifyAdmin, adminErrorResponse } from "@/lib/auth";
import { customerSession, sameSite } from "@/lib/customer";
import { digest } from "@/lib/auth";
import { Prisma } from "@prisma/client";
import { totals, nextStatuses } from "@/lib/pricing";
import { allow, client } from "@/lib/limits";

class CheckoutError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
function failure(err: unknown) {
  if (err instanceof CheckoutError)
    return Response.json({ error: err.message }, { status: err.status });
  return Response.json(
    { error: "Could not save this order. Please retry." },
    { status: 503 },
  );
}
function serialize(order: Order) {
  const { checkoutId, inventoryReserved, customerId, ...data } = order;
  let items: unknown = [];
  try {
    items = JSON.parse(data.items);
  } catch {
    /* legacy item data */
  }
  return {
    ...data,
    items: Array.isArray(items) ? items : [],
    subtotal: Number(data.subtotal),
    deliveryCharge: Number(data.deliveryCharge),
    total: Number(data.total),
  };
}
export async function GET(req: Request) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();
  const orders = await db.order.findMany({ orderBy: { createdAt: "desc" } });
  return Response.json(orders.map(serialize), {
    headers: { "Cache-Control": "no-store" },
  });
}

const input = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z.string().regex(/^[6-9]\d{9}$/),
  customerAddress: z.string().trim().min(10).max(500),
  customerNote: z.string().trim().max(500).nullish(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(64),
        quantity: z.number().int().min(1).max(999),
      }),
    )
    .min(1)
    .max(100),
  expectedTotal: z.number().positive(),
  checkoutId: z.uuid(),
});
export async function POST(req: Request) {
  if (!sameSite(req))
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  const result = input.safeParse(await req.json().catch(() => null));
  if (!result.success)
    return Response.json(
      { error: "Check your delivery details and cart." },
      { status: 400 },
    );
  const {
    customerName,
    customerAddress,
    customerNote,
    customerPhone: phone,
    items,
    checkoutId,
    expectedTotal,
  } = result.data;
  if (new Set(items.map((i) => i.productId)).size !== items.length)
    return Response.json(
      { error: "Duplicate product in cart." },
      { status: 400 },
    );
  const session = await customerSession(req);
  const customerId = session?.customerId ?? null;
  const id = digest(JSON.stringify([customerId, checkoutId]));
  async function replay() {
    const previous = await db.order.findUnique({ where: { checkoutId: id } });
    if (
      !previous ||
      previous.customerId !== customerId ||
      previous.customerPhone !== phone
    )
      return Response.json(
        { error: "Please restart checkout." },
        { status: 409 },
      );
    return Response.json(serialize(previous));
  }
  try {
    if (
      await db.order.findUnique({
        where: { checkoutId: id },
        select: { id: true },
      })
    )
      return replay();
    if (
      !(await allow("order:" + client(req), 20, 600)) ||
      !(await allow("delivery:" + phone, 6, 600))
    )
      throw new CheckoutError(
        "Too many orders. Try again in ten minutes.",
        429,
      );
    const order = await db.$transaction(
      async (tx) => {
        const lines: {
          productId: string;
          quantity: number;
          name: string;
          price: number;
          imageUrl: string | null;
          unit: string | null;
        }[] = [];
        // Always acquire stock locks in the same order. Any failure rolls back all lines.
        for (const { productId, quantity } of items.sort((a, b) =>
          a.productId.localeCompare(b.productId),
        )) {
          const changed = await tx.product.updateMany({
            where: {
              id: productId,
              active: true,
              showPrice: true,
              minimumQuantity: {lte:quantity},
              stock: { gte: quantity },
              price: { gt: 0 },
              OR: [{ category: null }, { categoryRef: { active: true } }],
            },
            data: { stock: { decrement: quantity } },
          });
          if (!changed.count)
            throw new CheckoutError(
              "Check minimum quantities and available stock in your cart.",
              409,
            );
          const p = await tx.product.findUniqueOrThrow({
            where: { id: productId },
          });
          lines.push({
            productId,
            quantity,
            name: p.name,
            price: Number(p.price),
            imageUrl: p.imageUrl,
            unit: p.unit,
          });
        }
        const amounts = totals(lines);
        if (amounts.total !== expectedTotal)
          throw new CheckoutError(
            "Prices have changed. Refresh your cart before ordering.",
            409,
          );
        return tx.order.create({
          data: {
            orderNumber: "A3P-" + randomUUID().slice(0, 13).toUpperCase(),
            checkoutId: id,
            customerId,
            inventoryReserved: true,
            customerName,
            customerAddress,
            customerNote,
            customerPhone: phone,
            items: JSON.stringify(lines),
            ...amounts,
          },
        });
      },
      { timeout: 15000 },
    );
    notify("orders",order.id,order.orderNumber);
    return Response.json(serialize(order), { status: 201 });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    )
      return replay();
    if (
      err instanceof CheckoutError &&
      err.status === 409 &&
      (await db.order.findUnique({
        where: { checkoutId: id },
        select: { id: true },
      }))
    )
      return replay();
    return failure(err);
  }
}

export async function PATCH(req: Request) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();
  const parsed = z
    .object({
      id: z.string(),
      status: z.enum(["confirmed", "delivered", "cancelled"]),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Invalid status." }, { status: 400 });
  const { id, status } = parsed.data;
  try {
    const updated = await db.$transaction(async (tx) => {
      const current = await tx.order.findUnique({ where: { id } });
      if (!current) throw new CheckoutError("Order not found.", 404);
      if (!nextStatuses[current.status]?.includes(status))
        throw new CheckoutError("Invalid order transition.", 409);
      const change = await tx.order.updateMany({
        where: { id, status: current.status },
        data: {
          status,
          inventoryReserved:
            status === "confirmed" && current.inventoryReserved,
        },
      });
      if (!change.count)
        throw new CheckoutError("Order changed. Refresh and retry.", 409);
      if (status === "cancelled" && current.inventoryReserved) {
        for (const item of JSON.parse(current.items)) {
          await tx.product.updateMany({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }
      return tx.order.findUniqueOrThrow({ where: { id } });
    });
    return Response.json(serialize(updated));
  } catch (err) {
    return failure(err);
  }
}
