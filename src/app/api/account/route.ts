import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { cookieName, customerSession, protect, sameSite } from "@/lib/customer";
import { db } from "@/lib/db";
import { digest, hashPassword, matches } from "@/lib/auth";
import { allow, client } from "@/lib/limits";

const headers = { "Cache-Control": "private, no-store" };
const input = z.object({
  action: z.enum(["signup", "login"]),
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(8).max(128),
});
const cookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
const lifetime = 30 * 86400;
function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers });
}

export async function GET(req: Request) {
  const session = await customerSession(req);
  if (!session)
    return NextResponse.json({ customer: null, orders: [] }, { headers });
  const orders = await db.order.findMany({
    where: { customerId: session.customerId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { orderNumber: true, status: true, total: true, createdAt: true },
  });
  return NextResponse.json({ customer: session.customer, orders }, { headers });
}

export async function POST(req: Request) {
  if (!sameSite(req)) return error("Please use the store website.", 403);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return error(
      "Enter a valid email and a password with 8–128 characters.",
      400,
    );
  const { action, name, email, password } = parsed.data;
  if (action === "signup" && !name) return error("Enter your full name.", 400);
  try {
    if (
      !(await allow("customer:" + client(req), 30, 600)) ||
      !(await allow("account:" + email, 12, 600))
    )
      return error("Too many attempts. Try again later.", 429);
    const emailKey = protect("email", email);
    const secret = protect("password", password);
    const token = randomBytes(32).toString("hex");
    const session = {
      digest: digest(token),
      expiresAt: new Date(Date.now() + lifetime * 1000),
    };
    let customer;
    if (action === "signup") {
      customer = await db.customer.create({
        data: {
          emailKey,
          name: name!,
          passwordHash: await hashPassword(secret),
          sessions: { create: session },
        },
        select: { name: true },
      });
    } else {
      const found = await db.customer.findUnique({ where: { emailKey } });
      const valid = await matches(
        secret,
        found?.passwordHash ?? "0".repeat(32) + ":" + "0".repeat(128),
      );
      if (!found || !valid) return error("Incorrect email or password.", 401);
      await db.customerSession.create({
        data: { ...session, customerId: found.id },
      });
      customer = { name: found.name };
    }
    const response = NextResponse.json({ customer }, { headers });
    response.cookies.set(cookieName, token, { ...cookie, maxAge: lifetime });
    return response;
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    )
      return error("This email is already registered. Sign in instead.", 409);
    return error(
      "Accounts are temporarily unavailable. Guest checkout is still available.",
      503,
    );
  }
}
export async function DELETE(req: Request) {
  if (!sameSite(req)) return error("Invalid origin.", 403);
  const session = await customerSession(req);
  if (session)
    await db.customerSession.deleteMany({ where: { digest: session.digest } });
  const response = NextResponse.json({ customer: null }, { headers });
  response.cookies.set(cookieName, "", { ...cookie, maxAge: 0 });
  return response;
}
