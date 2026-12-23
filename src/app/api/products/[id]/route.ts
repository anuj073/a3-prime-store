import { db } from "@/lib/db";
import { verifyAdmin, adminErrorResponse } from "@/lib/auth";
import { visible, saveProduct, present, lockCatalog } from "@/lib/catalog";
type Context = { params: Promise<{ id: string }> };
export async function GET(req: Request, { params }: Context) {
  const { id } = await params;
  const p = await db.product.findFirst({ where: { id, ...visible } });
  return p
    ? Response.json(present(p))
    : Response.json({ error: "Not found" }, { status: 404 });
}
export async function PUT(req: Request, { params }: Context) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();
  return saveProduct(req, (await params).id);
}
export async function DELETE(req: Request, { params }: Context) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();
  const { id } = await params;
  await db.$transaction(async tx=>{
    await lockCatalog(tx);
    const row=await tx.product.findUnique({where:{id}});
    if(!row)return;
    await tx.product.delete({where:{id}});
    await tx.product.updateMany({where:{position:{gt:row.position}},data:{position:{decrement:1}}});
  });
  return Response.json({ success: true });
}
