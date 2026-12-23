import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdmin, adminErrorResponse } from "@/lib/auth";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();
  const { id } = await params;
  const deleted = await db.$transaction(async tx => {
    const [row] = await tx.$queryRaw<Array<{inventoryReserved:boolean;items:string}>>`SELECT "inventoryReserved","items" FROM "Order" WHERE id=${id} FOR UPDATE`;
    if (!row) return false;
    if (row.inventoryReserved) {
      for (const item of JSON.parse(row.items)) {
        await tx.product.updateMany({where:{id:item.productId},data:{stock:{increment:item.quantity}}});
      }
    }
    await tx.order.delete({where:{id}});
    return true;
  });
  return deleted ? NextResponse.json({success:true}) : NextResponse.json({error:"Order no longer exists"},{status:404});
}
