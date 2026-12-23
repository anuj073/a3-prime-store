import { NextResponse } from "next/server";
import { lifetime, adminCookie, sessionId, verifyAdmin } from "@/lib/auth";
import { sameSite } from "@/lib/customer";
export async function GET(req: Request) {
  return NextResponse.json({authenticated:await verifyAdmin(req)}, {headers:{"Cache-Control":"private, no-store"}});
}
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { digest, hashPassword, matches } from "@/lib/auth";
import { allow, client } from "@/lib/limits";

export async function POST(req: Request) {
  if(!sameSite(req)) return new Response(null,{status:403});
  if (!(await allow("login:" + client(req), 20, 600)))
    return Response.json(
      { error: "Too many sign-in attempts. Try again later." },
      { status: 429 },
    );
  const body = await req.json().catch(() => null);
  const password = body?.password;
  const invalid = () =>
    Response.json({ error: "Invalid password" }, { status: 401 });
  if (typeof password !== "string" || password.length > 128) return invalid();
  const settings = await db.storeSettings.upsert({
    where: { id: "singleton" },
    create: { id: "singleton" },
    update: {},
  });
  if (!settings.adminHash) {
    const first = process.env.ADMIN_INITIAL_PASSWORD?.trim();
    if (!first || first.length < 12 || first.length > 128) {
      return Response.json(
        { error: "Admin setup is incomplete." },
        { status: 503 },
      );
    }
    const hash = await hashPassword(first);
    await db.storeSettings.updateMany({
      where: { id: settings.id, adminHash: null },
      data: { adminHash: hash },
    });
  }
  const { adminHash } = await db.storeSettings.findUniqueOrThrow({
    where: { id: settings.id },
  });
  if (adminHash?.startsWith("setup:")) {
    if (!(await matches(password, adminHash.slice(6)))) return invalid();
    const replacement = body.newPassword;
    if (replacement === undefined)
      return Response.json(
        { mustChange: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    if (
      typeof replacement !== "string" ||
      replacement.length < 12 ||
      replacement.length > 128 ||
      replacement.trim() !== replacement ||
      replacement === password
    )
      return Response.json(
        {
          error:
            "Choose a different password of 12–128 characters without leading or trailing spaces.",
        },
        { status: 400 },
      );
    const hash = await hashPassword(replacement);
    const changed = await db.$transaction(async (tx) => {
      const result = await tx.storeSettings.updateMany({
        where: { id: settings.id, adminHash },
        data: { adminHash: hash },
      });
      if (result.count) await tx.adminSession.deleteMany();
      return result.count;
    });
    return changed
      ? Response.json(
          { changed: true },
          { headers: { "Cache-Control": "no-store" } },
        )
      : invalid();
  }
  if (body.newPassword !== undefined) return invalid();
  if (!adminHash || !(await matches(password, adminHash))) return invalid();
  const token = randomBytes(32).toString("hex");
  const created = await db.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw<
      { adminHash: string }[]
    >`SELECT "adminHash" FROM "StoreSettings" WHERE "id"='singleton' FOR UPDATE`;
    if (row.adminHash !== adminHash) return false;
    await tx.adminSession.create({
      data: {
        digest: digest(token),
        expiresAt: new Date(Date.now() + lifetime * 1000),
      },
    });
    return true;
  });
  if (!created) return invalid();
  // Existing admin controls send a fixed same-origin intent header. Only the cookie authenticates.
  const response = NextResponse.json({ token: "session", storeName: settings.storeName }, {headers:{"Cache-Control":"no-store"}});
  response.cookies.set(adminCookie,token,{httpOnly:true,sameSite:"lax",path:"/",maxAge:lifetime,secure:process.env.NODE_ENV==="production"});
  return response;
}
export async function DELETE(req: Request) {
  if(!sameSite(req)) return new Response(null,{status:403});
  const id=sessionId(req);
  if(id) await db.adminSession.deleteMany({where:{digest:id}});
  const response=new NextResponse(null,{status:204});
  response.cookies.delete(adminCookie);
  return response;
}
