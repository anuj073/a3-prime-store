// The running store already has migrations 0001 through 0003. Never re-run admin setup.
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
if (process.env.VERCEL_ENV === "production" || process.env.TEST_STORE_UPGRADE === "1") {
  if ((process.env.STORE_ACCOUNT_KEY?.length || 0) < 32) throw Error("Missing customer account key");
  const db = new PrismaClient();
  try {
    const sql = readFileSync(new URL("./migrations/0004_store_updates/migration.sql", import.meta.url), "utf8");
    await db.$transaction(async tx => {
      await tx.$executeRawUnsafe("SET LOCAL lock_timeout='5s'");
      await tx.$executeRawUnsafe('LOCK TABLE "Product" IN SHARE ROW EXCLUSIVE MODE');
      const before = await tx.product.count();
      const admin = await tx.storeSettings.findUnique({where:{id:"singleton"},select:{adminHash:true,adminSetupId:true}});
      if(!admin?.adminHash) throw Error("Existing admin required");
      await tx.customer.count();
      await tx.order.count();
      await tx.adminSession.findFirst({select:{digest:true}});
      const [schema] = await tx.$queryRaw`SELECT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='Product' AND column_name='position') AS done`;
      if (!schema.done) {
        for (const stmt of sql.replace(/^--.*$/gm,"").split(";").map(s=>s.trim())) {
          if (!stmt || stmt === "BEGIN" || stmt === "COMMIT") continue;
          if (!/^(ALTER TABLE|CREATE TABLE|CREATE INDEX|WITH ranked)/.test(stmt)) throw Error("Unexpected migration step");
          await tx.$executeRawUnsafe(stmt);
        }
      }
      await tx.pushKey.count();
      await tx.pushDevice.count();
      await tx.product.findFirst({select:{minimumQuantity:true,position:true}});
      if (await tx.product.count() !== before) throw Error("Catalog count changed");
    }, {timeout:45000, maxWait:10000});
    console.log("Store upgrade verified. Positions, minimum quantities and push tables ready.");
  } catch(err) {
    console.error("Store upgrade rolled back", err.code || "schema check", err.meta?.code || "");
    process.exitCode = 1;
  } finally {await db.$disconnect()}
}
