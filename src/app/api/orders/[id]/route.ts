import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdmin, adminErrorResponse } from "@/lib/auth";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();
  const { id } = await params;
  const { count } = await db.order.deleteMany({ where: { id } });
  return count
    ? NextResponse.json({ success: true })
    : NextResponse.json({ error: "Order no longer exists" }, { status: 404 });
}
