import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "./db";

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    );
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(password, salt)).toString("hex");
}

export async function matches(password: string, encoded: string) {
  const [salt, key] = encoded.split(":");
  return (
    !!key &&
    key.length === 128 &&
    timingSafeEqual(Buffer.from(key, "hex"), await derive(password, salt))
  );
}

export function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export const adminCookie = "a3_admin";
export const lifetime = 30 * 86400;
export function sessionId(req: Request) {
  const token = req.headers.get("cookie")?.split(";").map(c => c.trim())
    .find(c => c.startsWith(adminCookie+"="))?.slice(adminCookie.length+1);
  return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : undefined;
}

export async function verifyAdmin(req: Request) {
  if(req.headers.get("sec-fetch-site") === "cross-site") return false;
  if (req.method !== "GET" && req.headers.get("x-admin-token") !== "session") return false;
  const token = sessionId(req);
  if (!token) return false;
  const session = await db.adminSession.findUnique({
    where: { digest: token },
  });
  return !!session && session.expiresAt > new Date();
}

export function adminErrorResponse() {
  return NextResponse.json(
    { error: "Sign in again to continue" },
    { status: 401 },
  );
}
