import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const cookieName = "a3-session";
const lifetime = 30 * 24 * 60 * 60;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export function sessionId(req: NextRequest) {
  const token = req.cookies.get(cookieName)?.value;
  return token ? digest(token) : undefined;
}

export async function verifyAdmin(req: NextRequest) {
  const id = sessionId(req);
  if (!id) return false;
  const session = await db.adminSession.findUnique({ where: { id } });
  return !!session && session.expiresAt > new Date();
}

export async function signIn(req: NextRequest, response: NextResponse) {
  const token = randomBytes(32).toString("base64url");
  const previous = sessionId(req);
  await db.$transaction([
    db.adminSession.deleteMany({
      where: { OR: [{ expiresAt: { lte: new Date() } }, ...(previous ? [{ id: previous }] : [])] },
    }),
    db.adminSession.create({
      data: {
        id: digest(token),
        expiresAt: new Date(Date.now() + lifetime * 1000),
      },
    }),
  ]);
  response.cookies.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: lifetime,
    secure: process.env.NODE_ENV === "production" || req.nextUrl.protocol === "https:",
  });
  return response;
}

export function adminErrorResponse() {
  return NextResponse.json({ error: "Sign in again to continue" }, { status: 401 });
}
