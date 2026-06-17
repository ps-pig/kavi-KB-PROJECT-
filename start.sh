#!/bin/bash

echo ""
echo "  ██╗  ██╗██████╗ "
echo "  ██║ ██╔╝██╔══██╗"
echo "  █████╔╝ ██████╔╝"
echo "  ██╔═██╗ ██╔═══╝ "
echo "  ██║  ██╗██║     "
echo "  ╚═╝  ╚═╝╚═╝     "
echo "  Knowledge Portal"
echo ""

# Check Node
if ! command -v node &>/dev/null; then
  echo "❌  Node.js not found. Install from https://nodejs.org"
  exit 1
fi

# Check Ollama
if ! command -v ollama &>/dev/null; then
  echo "⚠️  Ollama not found. Install from https://ollama.ai"
  echo "    Continuing anyway — you can still upload PDFs."
fi

# Start Ollama in background if not running
if command -v ollama &>/dev/null; then
  if ! curl -s http://localhost:11434/api/tags >/dev/null 2>&1; then
    echo "🦙  Starting Ollama..."
    ollama serve &>/dev/null &
    sleep 2
  else
    echo "✅  Ollama already running"
  fi
fi

# Install & start backend
echo "📦  Installing backend dependencies..."
cd backend
npm install --silent
echo "🚀  Starting backend on :3001..."
npm start &
BACKEND_PID=$!
cd ..

sleep 2

# Install & start frontend
echo "📦  Installing frontend dependencies..."
cd frontend
npm install --silent
echo "🌐  Starting frontend on :3000..."
npm start &
FRONTEND_PID=$!
cd ..

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅  KP is starting up!"
echo "  🌐  Frontend: http://localhost:3000"
echo "  🔧  Backend:  http://localhost:3001"
echo "  🦙  Ollama:   http://localhost:11434"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Press Ctrl+C to stop all services"
echo ""

# Wait and cleanup
trap "echo ''; echo 'Stopping...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM
wait
