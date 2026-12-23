import { createHash } from "node:crypto";
import { db } from "./db";

export function client(req: Request) {
  // Only trust forwarding headers set by the deployment platform.
  return process.env.VERCEL
    ? req.headers.get("x-real-ip") || "shared"
    : "local";
}

export async function allow(scope: string, max: number, seconds: number) {
  const key = createHash("sha256").update(scope).digest("hex");
  // One atomic fixed window per key across all server instances.
  const [row] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "Limit" ("key","count","expiresAt")
    VALUES (${key},1,now() + ${seconds} * interval '1 second')
    ON CONFLICT ("key") DO UPDATE SET
    "count" = CASE WHEN "Limit"."expiresAt" <= now() THEN 1 ELSE "Limit"."count" + 1 END,
    "expiresAt" = CASE WHEN "Limit"."expiresAt" <= now() THEN EXCLUDED."expiresAt" ELSE "Limit"."expiresAt" END
    RETURNING "count"`;
  if (Math.random() < 0.02) {
    const where = { expiresAt: { lt: new Date() } };
    await Promise.all([
      db.limit.deleteMany({ where }),
      db.adminSession.deleteMany({ where }),
      db.customerSession.deleteMany({ where }),
    ]);
  }
  return row.count <= max;
}
