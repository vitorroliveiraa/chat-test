import fs from "node:fs/promises";
import path from "node:path";
import { embedText } from "./embeddings";
import { getVectorTable, queryByVector, upsertDocuments } from "./vectordb";

const CONTEXT_PATH = path.join(process.cwd(), "data", "context.txt");

let seeded = false;
let lastSeededMtimeMs: number | null = null;

function splitIntoChunks(text: string, maxChars = 500): string[] {
  const paragraphs = text.split(/\n+/).map((t) => t.trim()).filter(Boolean);
  const chunks: string[] = [];
  for (const p of paragraphs) {
    if (p.length <= maxChars) {
      chunks.push(p);
    } else {
      for (let i = 0; i < p.length; i += maxChars) {
        chunks.push(p.slice(i, i + maxChars));
      }
    }
  }
  return chunks;
}

async function ensureSeeded() {
  // Ensure table exists
  const table = await getVectorTable();

  // Check context file mtime to decide whether to (re)seed
  try {
    const stat = await fs.stat(CONTEXT_PATH);
    if (seeded && lastSeededMtimeMs !== null && stat.mtimeMs === lastSeededMtimeMs) {
      return;
    }

    const content = await fs.readFile(CONTEXT_PATH, "utf8");
    const normalized = content.trim();
    if (normalized.length === 0) {
      seeded = true;
      lastSeededMtimeMs = stat.mtimeMs;
      return;
    }

    const chunks = splitIntoChunks(normalized, 600);
    const rows = await Promise.all(
      chunks.map(async (c, idx) => ({
        id: `seed:context.txt:${idx}`,
        text: c,
        embedding: await embedText(c),
      }))
    );

    // Upsert current rows
    await upsertDocuments(rows);

    // Clean up any stale rows from previous seedings
    const keepIdsSql = rows.map((r) => `'${r.id.replace(/'/g, "''")}'`).join(",");
    try {
      await table.delete(`id LIKE 'seed:context.txt:%' AND id NOT IN (${keepIdsSql})`);
    } catch {
      // If the engine doesn't support LIKE/NOT IN, ignore cleanup
    }

    seeded = true;
    lastSeededMtimeMs = stat.mtimeMs;
  } catch {
    // If file not found or stat fails, skip silently
    seeded = true;
  }
}

export async function retrieveRelevantContext(query: string, k = 4): Promise<string> {
  await ensureSeeded();
  const qEmb = await embedText(query);
  const hits = await queryByVector(qEmb, k);
  if (!hits || hits.length === 0) {
    // Best-effort fallback: return raw file content so the model has something
    try {
      const raw = await fs.readFile(CONTEXT_PATH, "utf8");
      return raw.trim();
    } catch {
      return "";
    }
  }
  // Filter by a reasonable cosine distance threshold (lower is closer)
  const filtered = hits.filter((h: any) => typeof h._distance === "number" ? h._distance < 0.8 : true);
  const chosen = filtered.length > 0 ? filtered : hits; // fallback to top-k even if threshold fails
  return chosen.map((h) => h.text).join("\n\n");
}


