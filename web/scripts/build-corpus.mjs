#!/usr/bin/env node
/**
 * Builds the web app's static data from the Python project — read-only, nothing outside web/ is written.
 *
 *   ../processed_data/<true|noisy>/*.json  → exact chunk text that the ingestion pipeline upserted to
 *                                            Qdrant (payload "text"), used to label returned sources.
 *   ../DATA/<true_data|noisy_data>/*       → full document inventory (the noisy shell in the 3D field).
 *   ../evals/golden_dataset.json            → golden dataset for the /evals page.
 *
 * Outputs (committed, so builds never reach outside web/):
 *   src/data/chunks.server.json  server-only lookup: normalized text → { docId, chunkIndex }
 *   src/data/field.json          client: document inventory + per-doc point counts
 *   src/data/golden.json         client: golden dataset
 *
 * Run with: npm run corpus
 */
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname, extname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, "..");
const root = join(web, "..");
const out = join(web, "src", "data");
mkdirSync(out, { recursive: true });

/** Same normalization is applied server-side when matching (src/lib/server/match.ts). */
export const normalize = (s) => s.replace(/\s+/g, " ").trim();
const keyOf = (s) => createHash("sha1").update(normalize(s)).digest("hex");
const PREFIX = 240; // keep in sync with src/lib/server/match.ts

const DOC_TYPES = { true_data: "true", noisy_data: "noisy" };

// ── 1. Document inventory from DATA/ ──────────────────────────────────────────
const docs = [];
const byFile = new Map();
for (const [folder, sourceType] of Object.entries(DOC_TYPES)) {
  const dir = join(root, "DATA", folder);
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (!statSync(p).isFile()) continue;
    const doc = {
      id: docs.length,
      name,
      title: basename(name, extname(name)),
      ext: extname(name).slice(1).toLowerCase(),
      type: sourceType,
      bytes: statSync(p).size,
      indexedChunks: 0, // chunks present in the local processed_data snapshot
    };
    docs.push(doc);
    byFile.set(`${sourceType}/${name}`, doc);
  }
}

// ── 2. Chunk lookup from processed_data/ ──────────────────────────────────────
const lookup = {};
let chunkTotal = 0;
for (const sourceType of ["true", "noisy"]) {
  const dir = join(root, "processed_data", sourceType);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).sort()) {
    if (!f.endsWith(".json")) continue;
    const data = JSON.parse(readFileSync(join(dir, f), "utf8"));
    let doc = byFile.get(`${sourceType}/${data.filename}`);
    if (!doc) {
      // processed file whose original is not in DATA/ — still register it
      doc = {
        id: docs.length,
        name: data.filename,
        title: basename(data.filename, extname(data.filename)),
        ext: extname(data.filename).slice(1).toLowerCase(),
        type: sourceType,
        bytes: 0,
        indexedChunks: 0,
      };
      docs.push(doc);
      byFile.set(`${sourceType}/${data.filename}`, doc);
    }
    data.chunks.forEach((chunk, i) => {
      const entry = { d: doc.id, c: i, n: normalize(chunk).length };
      lookup[keyOf(chunk)] = entry;
      // Prefix key: tolerates trailing differences (e.g. truncation) in what the backend returns.
      lookup[`p:${keyOf(normalize(chunk).slice(0, PREFIX))}`] ??= entry;
    });
    doc.indexedChunks = data.chunks.length;
    chunkTotal += data.chunks.length;
  }
}

// ── 3. Golden dataset ─────────────────────────────────────────────────────────
const golden = JSON.parse(readFileSync(join(root, "evals", "golden_dataset.json"), "utf8"));

// Map each golden domain to the true document it was written from.
const domainDoc = {};
for (const s of golden.rag_samples) {
  const doc = docs.find((d) => d.type === "true" && d.title === s.domain);
  if (doc) domainDoc[s.domain] = doc.id;
}

writeFileSync(join(out, "chunks.server.json"), JSON.stringify(lookup));
writeFileSync(
  join(out, "field.json"),
  JSON.stringify({ docs, domainDoc, generatedFrom: "processed_data + DATA (read-only)" }, null, 1),
);
writeFileSync(join(out, "golden.json"), JSON.stringify(golden, null, 1));

const t = docs.filter((d) => d.type === "true").length;
const n = docs.filter((d) => d.type === "noisy").length;
console.log(`docs: ${t} true + ${n} noisy · snapshot chunks: ${chunkTotal} · golden: ${golden.rag_samples.length} rag + ${golden.guardrails_samples.length} guardrail`);
