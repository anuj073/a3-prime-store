import { after } from "next/server";
import webpush from "web-push";
import { db } from "@/lib/db";

export async function pushKey() {
  const where = { id: "store" };
  const key = await db.pushKey.findUnique({ where });
  if (key) return key;
  return db.pushKey.upsert({
    where,
    update: { id: where.id },
    create: { ...where, ...webpush.generateVAPIDKeys() },
  });
}

export function validEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return false;
    return [
      "fcm.googleapis.com",
      "updates.push.services.mozilla.com",
      "web.push.apple.com",
      "push.services.mozilla.com",
      "wns.windows.com",
    ].some((host) => url.hostname === host || url.hostname.endsWith("." + host));
  } catch {
    return false;
  }
}

export function notify(topic: "products" | "orders", id: string, label: string) {
  // Run after the successful response. A push provider failure must never repeat an order.
  after(async () => {
    const devices = await db.pushDevice.findMany({
      where: topic === "products" ? { products: true } : { session: { expiresAt: { gt: new Date() } } },
    });
    if (!devices.length) return;
    const { publicKey, privateKey } = await pushKey();
    const payload = JSON.stringify({
      title: topic === "orders" ? "New order received" : "New at A3 Prime Store",
      body: topic === "orders" ? `Order ${label}` : label.slice(0, 120),
      tag: topic + "-" + id,
      path: topic === "orders" ? "/admin#admin/orders/detail/" + id : "/#product/" + id,
    });
    for (let i = 0; i < devices.length; i += 15) {
      await Promise.all(
        devices.slice(i, i + 15).map(async ({ endpoint, auth, p256dh }) => {
          if (!validEndpoint(endpoint)) return;
          try {
            await webpush.sendNotification({ endpoint, keys: { auth, p256dh } }, payload, {
              TTL: 86400,
              timeout: 8000,
              vapidDetails: {
                subject: process.env.VAPID_SUBJECT || "https://github.com/anuj073/a3-prime-store",
                publicKey,
                privateKey,
              },
            });
          } catch (error) {
            const status = (error as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) {
              await db.pushDevice.deleteMany({ where: { endpoint, auth } });
            } else console.warn("Push delivery failed", status);
          }
        }),
      );
    }
  });
}
