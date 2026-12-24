import { after } from "next/server";
import { networkConfig } from "../../config/chains";
import { getPublicClient } from "../studio/chain";
import type { Sql } from "../studio/db";
import { ensureTables } from "./store";
import { syncActivity, type ActivityClient } from "./sync";

let tablesReady = false; // sunucu ornegi basina bir kez

// Yanit gonderildikten SONRA zincirdeki yeni islemleri toplar (son tarama 1 dakikadan eskiyse).
export function syncAfterResponse(sql: Sql): void {
  const marketplace = networkConfig.marketplace;
  if (!marketplace) return;
  after(async () => {
    try {
      if (!tablesReady) {
        await ensureTables(sql);
        tablesReady = true;
      }
      await syncActivity(
        sql,
        getPublicClient() as unknown as ActivityClient,
        marketplace,
        networkConfig.demoNft ? [networkConfig.demoNft] : []
      );
    } catch {
      console.error("activity sync failed");
    }
  });
}
