# KP — Knowledge Portal

A local PDF chat application using **React**, **Node.js**, and **Ollama** with RAG (Retrieval-Augmented Generation).

---

## Architecture

```
KP/
├── backend/          → Express API server (PDF parsing, RAG, Ollama bridge)
│   └── src/
│       └── server.js
├── frontend/         → React UI (chat, upload, document management)
│   └── src/
│       └── components/
└── start.sh          → One-command launcher
```

**How RAG works in KP:**
1. PDF is uploaded → parsed by `pdf-parse` → split into 500-word overlapping chunks
2. User sends a query → top-N chunks retrieved by keyword scoring (TF-IDF style)
3. Chunks injected as context into Ollama prompt → grounded, accurate answer streams back

---

## Prerequisites

| Dependency | Version | Notes |
|---|---|---|
| Node.js | v18+ | `node -v` to check |
| npm | v9+ | comes with Node |
| Ollama | latest | https://ollama.ai |

---

## Step 1 — Install Ollama

### macOS / Linux
```bash
curl -fsSL https://ollama.ai/install.sh | sh
```

### Windows
Download from: https://ollama.ai/download

---

## Step 2 — Pull a Model

```bash
# Recommended (fast, good quality)
ollama pull llama3.2

# Alternatives
ollama pull mistral
ollama pull gemma2:2b       # lightweight
ollama pull phi3             # very fast
```

---

## Step 3 — Start the App

### Option A: One command (Unix/Mac)
```bash
chmod +x start.sh
./start.sh
```

### Option B: Manual

**Terminal 1 — Ollama:**
```bash
ollama serve
```

**Terminal 2 — Backend:**
```bash
cd backend
npm install
npm start
```

**Terminal 3 — Frontend:**
```bash
cd frontend
npm install
npm start
```

Open: **http://localhost:3000**

---

## Configuration

Edit `backend/src/server.js` top section (or use environment variables):

```bash
# Change model
OLLAMA_MODEL=mistral node src/server.js

# Change Ollama URL (if running remotely)
OLLAMA_URL=http://192.168.1.100:11434 node src/server.js

# Change port
PORT=4000 node src/server.js
```

---

## Usage

1. **Upload** — Click "Upload PDF" in the sidebar → drag & drop or click to browse
2. **Select** — Click document checkboxes to focus context (or chat with all docs)
3. **Chat** — Ask questions, get AI-powered answers grounded in your PDFs
4. **Multi-doc** — Upload multiple PDFs and query across all simultaneously

---

## Troubleshooting

**"Ollama not connected"** in status bar:
- Run `ollama serve` in a terminal
- Verify: `curl http://localhost:11434/api/tags`

**Model not found error:**
- Run `ollama pull llama3.2` (or your chosen model)
- Check available models: `ollama list`

**PDF parse error:**
- Ensure PDF is not password-protected
- Try a different PDF; scanned image-only PDFs won't extract text

**Port already in use:**
- Backend default: 3001
- Frontend default: 3000
- Kill processes: `lsof -ti:3001 | xargs kill`
