const express = require("express");
const cors = require("cors");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const { v4: uuidv4 } = require("uuid");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3001;
const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2";

app.use(cors());
app.use(express.json());

// In-memory document store
const documentStore = new Map();

// Multer config - store in memory
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") cb(null, true);
    else cb(new Error("Only PDF files are allowed"), false);
  },
});

// ─── Utility: split text into chunks ────────────────────────────────────────
function chunkText(text, chunkSize = 500, overlap = 100) {
  const words = text.split(/\s+/);
  const chunks = [];
  let i = 0;
  while (i < words.length) {
    const chunk = words.slice(i, i + chunkSize).join(" ");
    chunks.push(chunk);
    i += chunkSize - overlap;
  }
  return chunks;
}

// ─── Utility: simple keyword-based retrieval (no embedding needed) ───────────
function retrieveRelevantChunks(query, chunks, topK = 5) {
  const queryWords = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const scored = chunks.map((chunk, idx) => {
    const lowerChunk = chunk.toLowerCase();
    let score = 0;
    for (const word of queryWords) {
      const regex = new RegExp(word, "g");
      const matches = lowerChunk.match(regex);
      if (matches) score += matches.length;
    }
    return { chunk, score, idx };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .filter((s) => s.score > 0)
    .map((s) => s.chunk);
}

// ─── Route: Upload PDF ────────────────────────────────────────────────────────
app.post("/api/upload", upload.single("pdf"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No PDF file provided" });

    const data = await pdfParse(req.file.buffer);
    const text = data.text;
    const chunks = chunkText(text);

    const docId = uuidv4();
    const doc = {
      id: docId,
      name: req.file.originalname,
      size: req.file.size,
      pages: data.numpages,
      uploadedAt: new Date().toISOString(),
      text,
      chunks,
      info: data.info || {},
    };

    documentStore.set(docId, doc);

    res.json({
      success: true,
      document: {
        id: docId,
        name: doc.name,
        size: doc.size,
        pages: doc.pages,
        uploadedAt: doc.uploadedAt,
        chunkCount: chunks.length,
        preview: text.slice(0, 300) + (text.length > 300 ? "..." : ""),
      },
    });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: err.message || "Failed to process PDF" });
  }
});

// ─── Route: List Documents ────────────────────────────────────────────────────
app.get("/api/documents", (req, res) => {
  const docs = [...documentStore.values()].map((d) => ({
    id: d.id,
    name: d.name,
    size: d.size,
    pages: d.pages,
    uploadedAt: d.uploadedAt,
    chunkCount: d.chunks.length,
  }));
  res.json({ documents: docs });
});

// ─── Route: Delete Document ───────────────────────────────────────────────────
app.delete("/api/documents/:id", (req, res) => {
  if (!documentStore.has(req.params.id))
    return res.status(404).json({ error: "Document not found" });
  documentStore.delete(req.params.id);
  res.json({ success: true });
});

// ─── Route: Chat (RAG + Ollama) ───────────────────────────────────────────────
app.post("/api/chat", async (req, res) => {
  const { message, documentIds, history = [] } = req.body;

  if (!message) return res.status(400).json({ error: "Message is required" });

  // Gather relevant chunks from selected (or all) documents
  let contextChunks = [];
  const targetIds =
    documentIds && documentIds.length > 0
      ? documentIds
      : [...documentStore.keys()];

  for (const id of targetIds) {
    const doc = documentStore.get(id);
    if (!doc) continue;
    const relevant = retrieveRelevantChunks(message, doc.chunks, 3);
    if (relevant.length > 0) {
      contextChunks.push(`--- From "${doc.name}" ---\n${relevant.join("\n\n")}`);
    }
  }

  const contextText =
    contextChunks.length > 0
      ? contextChunks.join("\n\n")
      : "No specific context found in the uploaded documents.";

  // Build the prompt
  const systemPrompt = `You are KP (Knowledge Portal), an intelligent AI assistant specialized in answering questions about uploaded PDF documents.

You have access to the following document context retrieved via RAG (Retrieval-Augmented Generation):

<context>
${contextText}
</context>

Instructions:
- Answer questions based primarily on the document context provided above
- If the answer is found in the documents, cite relevant information clearly
- If the context doesn't contain enough information, say so honestly
- Be concise, accurate, and helpful
- Format responses with markdown when helpful (lists, bold, etc.)`;

  // Build messages for Ollama
  const ollamaMessages = [
    { role: "system", content: systemPrompt },
    ...history.slice(-6).map((h) => ({ role: h.role, content: h.content })),
    { role: "user", content: message },
  ];

  try {
    // Stream from Ollama
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const ollamaRes = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: ollamaMessages,
        stream: true,
      }),
    });

    if (!ollamaRes.ok) {
      const errText = await ollamaRes.text();
      res.write(
        `data: ${JSON.stringify({ error: `Ollama error: ${errText}` })}\n\n`
      );
      res.end();
      return;
    }

    const reader = ollamaRes.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const lines = decoder.decode(value).split("\n").filter(Boolean);
      for (const line of lines) {
        try {
          const parsed = JSON.parse(line);
          if (parsed.message?.content) {
            res.write(`data: ${JSON.stringify({ token: parsed.message.content })}\n\n`);
          }
          if (parsed.done) {
            res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
          }
        } catch {}
      }
    }
    res.end();
  } catch (err) {
    console.error("Chat error:", err);
    // Fallback if Ollama is not running
    const fallback = `⚠️ **Ollama not reachable** at \`${OLLAMA_URL}\`\n\nPlease ensure:\n1. Ollama is installed and running (\`ollama serve\`)\n2. The model is pulled (\`ollama pull ${OLLAMA_MODEL}\`)\n3. Ollama is accessible at \`${OLLAMA_URL}\`\n\n**Context retrieved from your documents:**\n\n${contextText.slice(0, 500)}...`;
    res.write(`data: ${JSON.stringify({ token: fallback })}\n\n`);
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  }
});

// ─── Route: Ollama status check ───────────────────────────────────────────────
app.get("/api/ollama-status", async (req, res) => {
  try {
    const r = await fetch(`${OLLAMA_URL}/api/tags`);
    const data = await r.json();
    const models = data.models?.map((m) => m.name) || [];
    res.json({ online: true, models, currentModel: OLLAMA_MODEL });
  } catch {
    res.json({ online: false, models: [], currentModel: OLLAMA_MODEL });
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀 KP Backend running on http://localhost:${PORT}`);
  console.log(`📡 Ollama URL: ${OLLAMA_URL}`);
  console.log(`🤖 Model: ${OLLAMA_MODEL}\n`);
});
