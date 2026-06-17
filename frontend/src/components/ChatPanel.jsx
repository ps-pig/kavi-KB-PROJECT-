import React, { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./ChatPanel.css";

const SUGGESTIONS = [
  "Summarize the key points from the uploaded documents",
  "What are the main topics covered?",
  "List the important findings or conclusions",
  "What data or statistics are mentioned?",
];

export default function ChatPanel({ selectedDocs, documents, ollamaStatus }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (text) => {
    const msg = text || input.trim();
    if (!msg || streaming) return;
    setInput("");

    const userMsg = { role: "user", content: msg, id: Date.now() };
    const assistantId = Date.now() + 1;

    setMessages((prev) => [
      ...prev,
      userMsg,
      { role: "assistant", content: "", id: assistantId, streaming: true },
    ]);
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: msg,
          documentIds: selectedDocs,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok) throw new Error("Network error");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.error) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: `Error: ${parsed.error}`, streaming: false, error: true }
                    : m
                )
              );
            } else if (parsed.token) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content + parsed.token }
                    : m
                )
              );
            } else if (parsed.done) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, streaming: false } : m
                )
              );
            }
          } catch {}
        }
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId + 1 || m.streaming
            ? { ...m, content: `Connection error: ${err.message}`, streaming: false, error: true }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => setMessages([]);

  const isEmpty = messages.length === 0;

  return (
    <div className="chat-panel">
      {/* Messages */}
      <div className="chat-messages">
        {isEmpty ? (
          <div className="chat-empty">
            <div className="chat-empty-logo">KB</div>
            <h2 className="chat-empty-title">
              {documents.length === 0
                ? "Upload a PDF to get started"
                : "Ask anything about your documents"}
            </h2>
            <p className="chat-empty-sub">
              {documents.length === 0
                ? "Go to Upload PDF to add your documents, then come back to chat"
                : `${documents.length} document${documents.length > 1 ? "s" : ""} loaded · ${selectedDocs.length > 0 ? `${selectedDocs.length} selected` : "all in context"}`}
            </p>

            {documents.length > 0 && (
              <div className="suggestions">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={i}
                    className="suggestion-btn"
                    onClick={() => sendMessage(s)}
                    disabled={streaming}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {!ollamaStatus?.online && (
              <div className="ollama-warning">
                <span className="warning-icon">⚠</span>
                <div>
                  <strong>Ollama not detected</strong>
                  <br />
                  Install Ollama and run:{" "}
                  <code>ollama pull {ollamaStatus?.currentModel || "llama3.2"}</code>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Input */}
      <div className="chat-input-area">
        {messages.length > 0 && (
          <button className="clear-btn" onClick={clearChat} title="Clear chat">
            ✕ Clear
          </button>
        )}
        <div className="input-wrapper">
          <textarea
            ref={inputRef}
            className="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              documents.length === 0
                ? "Upload a PDF first..."
                : "Ask about your documents... (Enter to send, Shift+Enter for newline)"
            }
            disabled={streaming || documents.length === 0}
            rows={1}
          />
          <button
            className={`send-btn ${streaming ? "send-btn--streaming" : ""}`}
            onClick={() => sendMessage()}
            disabled={streaming || !input.trim() || documents.length === 0}
          >
            {streaming ? (
              <span className="sending-dots">
                <span />
                <span />
                <span />
              </span>
            ) : (
              "↑"
            )}
          </button>
        </div>
        <p className="input-hint">
          {selectedDocs.length > 0
            ? `◆ ${selectedDocs.length} document${selectedDocs.length > 1 ? "s" : ""} in focus`
            : documents.length > 0
            ? `Searching across all ${documents.length} document${documents.length > 1 ? "s" : ""}`
            : "No documents loaded"}
        </p>
      </div>
    </div>
  );
}

function MessageBubble({ message }) {
  const isUser = message.role === "user";

  return (
    <div className={`message-row ${isUser ? "message-row--user" : "message-row--assistant"}`}>
      <div className="message-avatar">
        {isUser ? "U" : "KB"}
      </div>
      <div className={`message-bubble ${message.error ? "message-bubble--error" : ""}`}>
        {isUser ? (
          <p className="message-text">{message.content}</p>
        ) : (
          <div className="message-md">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {message.content || " "}
            </ReactMarkdown>
            {message.streaming && (
              <span className="cursor-blink">▋</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
