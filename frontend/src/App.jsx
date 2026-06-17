import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import ChatPanel from "./components/ChatPanel";
import UploadPanel from "./components/UploadPanel";
import StatusBar from "./components/StatusBar";
import "./App.css";

const API = "";

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [selectedDocs, setSelectedDocs] = useState([]);
  const [ollamaStatus, setOllamaStatus] = useState(null);
  const [view, setView] = useState("chat"); // 'chat' | 'upload'
  const [uploadSuccess, setUploadSuccess] = useState(null);

  // Check Ollama status
  useEffect(() => {
    const check = async () => {
      try {
        const r = await fetch("/api/ollama-status");
        const data = await r.json();
        setOllamaStatus(data);
      } catch {
        setOllamaStatus({ online: false });
      }
    };
    check();
    const id = setInterval(check, 15000);
    return () => clearInterval(id);
  }, []);

  // Load documents
  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    try {
      const r = await fetch("/api/documents");
      const data = await r.json();
      setDocuments(data.documents || []);
    } catch {}
  };

  const handleUploadSuccess = (doc) => {
    fetchDocuments();
    setUploadSuccess(doc);
    setView("chat");
    setTimeout(() => setUploadSuccess(null), 4000);
  };

  const handleDeleteDoc = async (id) => {
    try {
      await fetch(`/api/documents/${id}`, { method: "DELETE" });
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      setSelectedDocs((prev) => prev.filter((d) => d !== id));
    } catch {}
  };

  const toggleDocSelect = (id) => {
    setSelectedDocs((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]
    );
  };

  return (
    <div className="app">
      {/* Background */}
      <div className="app-bg">
        <div className="bg-orb bg-orb-1" />
        <div className="bg-orb bg-orb-2" />
        <div className="bg-grid" />
      </div>

      {/* Status toast */}
      {uploadSuccess && (
        <div className="toast toast-success">
          <span className="toast-icon">✦</span>
          <span>
            <strong>{uploadSuccess.name}</strong> uploaded — {uploadSuccess.pages} pages,{" "}
            {uploadSuccess.chunkCount} chunks indexed
          </span>
        </div>
      )}

      <div className="app-layout">
        {/* Sidebar */}
        <Sidebar
          documents={documents}
          selectedDocs={selectedDocs}
          onToggleDoc={toggleDocSelect}
          onDeleteDoc={handleDeleteDoc}
          onUploadClick={() => setView("upload")}
          view={view}
          onViewChange={setView}
        />

        {/* Main */}
        <div className="main">
          <StatusBar ollamaStatus={ollamaStatus} documents={documents} selectedDocs={selectedDocs} />

          {view === "upload" ? (
            <UploadPanel onSuccess={handleUploadSuccess} />
          ) : (
            <ChatPanel
              selectedDocs={selectedDocs}
              documents={documents}
              ollamaStatus={ollamaStatus}
            />
          )}
        </div>
      </div>
    </div>
  );
}
