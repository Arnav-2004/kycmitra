import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, "db.json");

// Very simple BM25-ish scorer using term frequency inverse doc frequency
function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function buildIndex(docs) {
  const N = docs.length;
  const df = new Map();
  const tokenized = docs.map((d) => tokenize(d.text));
  tokenized.forEach((tokens) => {
    const uniq = new Set(tokens);
    uniq.forEach((t) => df.set(t, (df.get(t) || 0) + 1));
  });
  return { N, df, tokenized };
}

let memory = { docs: [], index: null };

export async function embedAndIndex(documents) {
  // documents: [{ id?, text, meta? }]
  memory.docs = documents.map((d, i) => ({
    id: d.id || String(i),
    text: d.text,
    meta: d.meta || {},
  }));
  memory.index = buildIndex(memory.docs);
  fs.writeFileSync(DB_PATH, JSON.stringify(memory, null, 2));
}

function score(queryTokens, docTokens, df, N) {
  // BM25-lite params
  const k1 = 1.2,
    b = 0.75;
  const avgdl =
    1 +
    memory.docs.reduce((a, d) => a + tokenize(d.text).length, 0) /
      Math.max(1, memory.docs.length);
  const dl = docTokens.length;
  const tf = new Map();
  docTokens.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
  let s = 0;
  for (const q of queryTokens) {
    const fq = tf.get(q) || 0;
    const Df = df.get(q) || 0.5;
    const idf = Math.log((N - Df + 0.5) / (Df + 0.5) + 1);
    s += (idf * (fq * (k1 + 1))) / (fq + k1 * (1 - b + b * (dl / avgdl)));
  }
  return -s; // smaller is better for our later transform
}

export async function queryIndex(query, k = 5) {
  if (!memory.index) {
    if (fs.existsSync(DB_PATH)) {
      memory = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
      // rebuild transient structures
      const docs = memory.docs;
      const idx = buildIndex(docs);
      memory.index = idx;
    } else {
      return [];
    }
  }
  const { N, df, tokenized } = memory.index;
  const qTok = tokenize(query);
  const scored = tokenized.map((toks, i) => ({
    idx: i,
    score: score(qTok, toks, df, N),
  }));
  scored.sort((a, b) => a.score - b.score);
  return scored
    .slice(0, k)
    .map((r) => ({ ...memory.docs[r.idx], score: Math.abs(r.score) }));
}
