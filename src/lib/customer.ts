import { createHmac } from "node:crypto";
import { db } from "./db";
import { digest } from "./auth";
export const cookieName = "a3_customer";
export function sameSite(req: Request) {
  const origin = req.headers.get("origin");
  return (
    (!origin ||
      origin === "https://" + req.headers.get("host") ||
      (origin === "http://" + req.headers.get("host") &&
        !process.env.VERCEL)) &&
    req.headers.get("sec-fetch-site") !== "cross-site" &&
    (req.method !== "POST" ||
      !!req.headers.get("content-type")?.startsWith("application/json"))
  );
}
export function protect(kind: string, value: string) {
  const key = process.env.STORE_ACCOUNT_KEY;
  if (!key || key.length < 32)
    throw new Error("Customer accounts require a server key");
  return createHmac("sha256", key)
    .update(kind + "\0" + value)
    .digest("hex");
}
export async function customerSession(req: Request) {
  const token = req.headers
    .get("cookie")
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return db.customerSession.findFirst({
    where: { digest: digest(token), expiresAt: { gt: new Date() } },
    select: {
      digest: true,
      customerId: true,
      customer: { select: { name: true } },
    },
  });
}
