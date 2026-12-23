import { z } from "zod";
import { db } from "@/lib/db";
import { verifyAdmin, adminErrorResponse, hashPassword } from "@/lib/auth";

const optional = z.string().trim().max(500).nullish();
const image = z
  .string()
  .max(2000)
  .regex(/^(https:\/\/|\/(?!\/))/)
  .nullish();
const fields = z
  .object({
    storeName: z.string().trim().min(1).max(100),
    tagline: z.string().max(200),
    ownerName: z.string().max(100),
    address: z.string().max(500),
    phone: z.string().max(24),
    email: optional,
    logoUrl: image,
    heroTitle: z.string().max(200),
    heroSubtitle: z.string().max(500),
    heroImageUrl: image,
    announcement: optional,
    whatsapp: optional,
    instagram: optional,
    facebook: optional,
    freeShipMsg: z.string().max(500),
    adminPassword: z.string().trim().min(12).max(128),
  })
  .partial();

export async function GET() {
  const settings = await db.storeSettings.upsert({
    where: { id: "singleton" },
    create: { id: "singleton" },
    update: {},
    omit: { adminHash: true, adminSetupId: true },
  });
  return Response.json(settings, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();
  const result = fields.safeParse(await req.json().catch(() => null));
  if (!result.success)
    return Response.json(
      {
        error: "Check your settings. New passwords require 12–128 characters.",
      },
      { status: 400 },
    );
  const { adminPassword, ...data } = result.data;
  const adminHash = adminPassword
    ? await hashPassword(adminPassword)
    : undefined;
  const settings = await db.$transaction(async (tx) => {
    const updated = await tx.storeSettings.update({
      where: { id: "singleton" },
      data: { ...data, adminHash },
      omit: { adminHash: true, adminSetupId: true },
    });
    if (adminHash) await tx.adminSession.deleteMany();
    return updated;
  });
  return Response.json({ ...settings, passwordUpdated: !!adminHash });
}
