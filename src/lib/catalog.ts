import type { Prisma } from "@prisma/client";

export const productOrder: Prisma.ProductOrderByWithRelationInput[] = [
  { position: "asc" },
  { createdAt: "desc" },
  { id: "asc" },
];

export function validProductNumbers(body: Record<string, unknown>) {
  return ["position", "minimumQuantity", "stock"].every((field) => {
    const n = body[field];
    return (
      n === undefined ||
      (typeof n === "number" &&
        Number.isInteger(n) &&
        n >= (field === "stock" ? 0 : 1) &&
        n <= 2147483647)
    );
  });
}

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
