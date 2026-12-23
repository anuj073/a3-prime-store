import { notify } from "./push";
import type { Product, Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "./db";

export const visible: Prisma.ProductWhereInput = {
  active: true,
  OR: [{ category: null }, { categoryRef: { active: true } }],
};
const money = z.number().min(0).max(99999999).multipleOf(0.01);
const text = z.string().trim().max(150).nullish();
const image = z
  .string()
  .max(2048)
  .regex(/^(https:\/\/|\/(?!\/))/);
const product = z.object({
  name: z.string().trim().min(1).max(180),
  description: z.string().max(5000).optional(),
  price: money,
  originalPrice: money.nullish(),
  category: text,
  brand: text,
  unit: text,
  minimumQuantity:z.number().int().min(1).max(999).optional(),
  position:z.number().int().min(1).max(2147483647).optional(),
  stock: z.number().int().min(0).max(10000000).optional(),
  rating: z.number().min(0).max(5).optional(),
  active: z.boolean().optional(),
  featured: z.boolean().optional(),
  showPrice: z.boolean().optional(),
  images: z.array(image).max(12).optional(),
  imageUrl: image.nullish(),
  updatedAt: z.iso.datetime().optional(),
});

export function present(p: Product, admin = false) {
  let images: string[] = [];
  try {
    const a = JSON.parse(p.images);
    if (Array.isArray(a)) images = a;
  } catch {}
  const display = admin || p.showPrice;
  return {
    ...p,
    images,
    price: display ? Number(p.price) : 0,
    originalPrice:
      display && p.originalPrice !== null ? Number(p.originalPrice) : null,
  };
}

export async function saveProduct(req: Request, id?: string) {
  const body = await req.json().catch(() => null);
  const current = id ? await db.product.findUnique({ where: { id } }) : null;
  if (id && !current)
    return Response.json({ error: "Product not found" }, { status: 404 });
  const result = product.safeParse(
    current && body
      ? { ...present(current, true), updatedAt: undefined, ...body }
      : body,
  );
  if (
    !result.success ||
    (result.data.showPrice !== false && result.data.price <= 0)
  )
    return Response.json(
      { error: "Check product details, price and stock." },
      { status: 400 },
    );
  const { images, updatedAt, ...fields } = result.data;
  if (
    fields.category &&
    !(await db.category.findUnique({ where: { name: fields.category } }))
  )
    return Response.json(
      { error: "Choose an existing category." },
      { status: 400 },
    );
  const data = {
    ...fields,
    images: JSON.stringify(
      images ?? (fields.imageUrl ? [fields.imageUrl] : []),
    ),
    publishedAt:
      fields.active === false
        ? null
        : current?.active
          ? current.publishedAt
          : new Date(),
  };
  const saved = await db.$transaction(async tx => {
    await lockCatalog(tx);
    if (!current) {
      const position = await insertPosition(tx, fields.position);
      return tx.product.create({data:{...data,position}});
    }
    const fresh=await tx.product.findUnique({where:{id:current.id}});
    if (!fresh || fresh.updatedAt.getTime() !== (updatedAt ? new Date(updatedAt) : current.updatedAt).getTime()) return null;
    const position = await movePosition(tx, fresh.position, fields.position ?? fresh.position);
    return tx.product.update({where:{id:current.id},data:{...data,position}});
  });
  if (!saved) return Response.json({error:"Product or stock changed. Reload before saving."},{status:409});
  if (!current?.active && saved.active && await db.product.findFirst({where:{...visible,id:saved.id},select:{id:true}})) {
    notify("products", saved.id, saved.name);
  }
  return Response.json(present(saved,true), {status:current ? 200 : 201});
}
export const productOrder: Prisma.ProductOrderByWithRelationInput[] = [
  { position: "asc" },
  { createdAt: "desc" },
  { id: "asc" },
];

// Serialize catalog edits so simultaneous moves cannot assign duplicate positions.
export async function lockCatalog(tx: Prisma.TransactionClient) {
  await tx.$executeRaw`LOCK TABLE "Product" IN SHARE ROW EXCLUSIVE MODE`;
}

export async function insertPosition(tx: Prisma.TransactionClient, requested = 1) {
  const position = Math.min(requested, (await tx.product.count()) + 1);
  await tx.product.updateMany({
    where: { position: { gte: position } },
    data: { position: { increment: 1 } },
  });
  return position;
}

export async function movePosition(tx: Prisma.TransactionClient, from: number, requested: number) {
  const to = Math.min(requested, await tx.product.count());
  if (to < from) {
    await tx.product.updateMany({
      where: { position: { gte: to, lt: from } },
      data: { position: { increment: 1 } },
    });
  } else if (to > from) {
    await tx.product.updateMany({
      where: { position: { gt: from, lte: to } },
      data: { position: { decrement: 1 } },
    });
  }
  return to;
}
