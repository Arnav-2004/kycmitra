import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bodyParser from "body-parser";
import { embedAndIndex, queryIndex } from "./retriever.js";
import { generateWithGranite } from "./watsonx.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: "2mb" }));

const PORT = process.env.PORT || 8787;

// Health
app.get("/health", (_req, res) => res.json({ ok: true }));

// Ingest endpoint (expects pre-chunked docs)
app.post("/api/ingest", async (req, res) => {
  try {
    const { documents } = req.body;
    if (!Array.isArray(documents))
      return res.status(400).json({ error: "documents must be an array" });
    await embedAndIndex(documents);
    res.json({ ok: true, count: documents.length });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "ingest_failed" });
  }
});

// Chat with RAG
app.post("/api/chat", async (req, res) => {
  const { query } = req.body;
  if (!query || typeof query !== "string")
    return res.status(400).json({ error: "invalid_query" });

  try {
    const retrieved = await queryIndex(query, 5);
    const contextText = retrieved
      .map(
        (r) =>
          `Source: ${r.meta?.source || "unknown"}${
            r.meta?.page ? ` p.${r.meta.page}` : ""
          }\n${r.text}`
      )
      .join("\n\n");

    const prompt = `You are a helpful compliance/KYC assistant. Answer using only the CONTEXT. If unknown, say you don't know.\n\nQUESTION: ${query}\n\nCONTEXT:\n${contextText}`;
    const llm =
      process.env.WATSONX_DISABLE === "1"
        ? null
        : await generateWithGranite(prompt);
    const answer =
      llm?.text ||
      "Granite disabled. This is a placeholder answer. Enable WatsonX or set WATSONX_API_KEY.";

    res.json({
      answer,
      sources: retrieved.map((r) => ({
        name: r.meta?.source || "Unknown",
        page: r.meta?.page,
        confidence:
          r.score != null ? Math.max(0.5, Math.min(0.99, 1 - r.score)) : 0.8,
      })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "chat_failed" });
  }
});

app.listen(PORT, () =>
  console.log(`RAG server running on http://localhost:${PORT}`)
);
