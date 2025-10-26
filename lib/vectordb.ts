import { connect, Table } from "@lancedb/lancedb";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";

// Simple LanceDB singleton to reuse the same connection during dev hot-reloads
let tablePromise: Promise<Table> | null = null;

export type VectorRow = {
  id: string;
  text: string;
  embedding: number[];
};

const DB_DIR = path.join(os.homedir(), ".lancedb-local-chat");
const TABLE_NAME = "documents";

export async function getVectorTable(): Promise<Table> {
  if (!tablePromise) {
    tablePromise = (async () => {
      const db = await connect(DB_DIR);
      const tables = await db.tableNames();
      if (!tables.includes(TABLE_NAME)) {
        // Create table with an initial empty schema
        const tbl = await db.createTable(TABLE_NAME, [
          {
            id: randomUUID(),
            text: "__initialized__",
            embedding: Array(384).fill(0),
          },
        ]);
        // Remove the bootstrap row so we keep schema only
        await tbl.delete("text = '__initialized__'");
        return tbl;
      }
      return db.openTable(TABLE_NAME);
    })();
  }
  return tablePromise;
}

export async function upsertDocuments(rows: VectorRow[]): Promise<void> {
  if (!rows.length) return;
  const table = await getVectorTable();
  // LanceDB currently supports simple append. We'll delete by id before insert to emulate upsert
  const ids = rows.map((r) => `'${r.id.replace(/'/g, "''")}'`).join(",");
  await table.delete(`id IN (${ids})`);
  await table.add(rows as unknown as Record<string, unknown>[]);
}

export async function queryByVector(embedding: number[], k = 3) {
  const table = await getVectorTable();
  // @ts-ignore: type definitions may lag behind for vector search
  const arr: any = await table
    .search(embedding)
    .select(["id", "text", "_distance"]) // include distance for thresholding
    .limit(k)
    .toArray();
  return arr as Array<{ id: string; text: string; _distance?: number }>;
}


