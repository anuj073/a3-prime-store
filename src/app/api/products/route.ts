import { db } from "@/lib/db";
import { verifyAdmin, adminErrorResponse } from "@/lib/auth";
import { visible, saveProduct, present, productOrder } from "@/lib/catalog";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const admin = q.get("admin") === "true";
  if (admin && !(await verifyAdmin(req))) return adminErrorResponse();
  const search = q.get("search")?.trim().slice(0, 160);
  const category = q.get("category");
  const term = { contains: search, mode: "insensitive" as const };
  const list = await db.product.findMany({
    where: {
      AND: admin ? [] : [visible],
      category: category && category !== "all" ? category : undefined,
      featured: q.get("featured") === "true" ? true : undefined,
      OR: search
        ? [{ name: term }, { description: term }, { brand: term }]
        : undefined,
    },
    orderBy: productOrder,
  });
  return Response.json(
    list.map((p) => present(p, admin)),
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();
  return saveProduct(req);
}
