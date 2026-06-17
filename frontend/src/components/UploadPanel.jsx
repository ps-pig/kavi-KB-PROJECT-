import React, { useState, useRef, useCallback } from "react";
import "./UploadPanel.css";

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
}

export default function UploadPanel({ onSuccess }) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [preview, setPreview] = useState(null);
  const fileInputRef = useRef(null);

  const handleFile = useCallback(
    async (file) => {
      if (!file) return;
      if (file.type !== "application/pdf") {
        setError("Only PDF files are supported.");
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        setError("File too large. Maximum size is 50MB.");
        return;
      }

      setError(null);
      setPreview({ name: file.name, size: file.size });
      setUploading(true);
      setProgress(10);

      const formData = new FormData();
      formData.append("pdf", file);

      // Simulate progress
      const progressInterval = setInterval(() => {
        setProgress((p) => (p < 85 ? p + Math.random() * 10 : p));
      }, 200);

      try {
        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        clearInterval(progressInterval);
        setProgress(100);

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Upload failed");

        setTimeout(() => {
          setUploading(false);
          setProgress(0);
          setPreview(null);
          onSuccess(data.document);
        }, 600);
      } catch (err) {
        clearInterval(progressInterval);
        setError(err.message);
        setUploading(false);
        setProgress(0);
      }
    },
    [onSuccess]
  );

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      handleFile(file);
    },
    [handleFile]
  );

  const onDragOver = (e) => {
    e.preventDefault();
    setDragging(true);
  };

  const onDragLeave = () => setDragging(false);

  const onFileChange = (e) => handleFile(e.target.files[0]);

  return (
    <div className="upload-panel">
      <div className="upload-header">
        <h2 className="upload-title">Upload PDF</h2>
        <p className="upload-sub">
          Drop a PDF and it will be parsed, chunked, and indexed for RAG retrieval
        </p>
      </div>

      {/* Drop zone */}
      <div
        className={`drop-zone ${dragging ? "drop-zone--dragging" : ""} ${uploading ? "drop-zone--uploading" : ""}`}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onClick={() => !uploading && fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={onFileChange}
          style={{ display: "none" }}
        />

        {uploading && preview ? (
          <div className="upload-progress-view">
            <div className="progress-file-icon">⬡</div>
            <p className="progress-filename">{preview.name}</p>
            <p className="progress-filesize">{formatBytes(preview.size)}</p>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="progress-label">
              {progress < 30
                ? "Parsing PDF..."
                : progress < 60
                ? "Extracting text..."
                : progress < 90
                ? "Indexing chunks..."
                : "Complete!"}
            </p>
          </div>
        ) : (
          <div className="drop-content">
            <div className="drop-icon">
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                <rect
                  x="8"
                  y="6"
                  width="32"
                  height="36"
                  rx="4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  fill="none"
                />
                <path
                  d="M16 20h16M16 26h10"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <path
                  d="M28 6v8h8"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  fill="none"
                />
                <path
                  d="M36 32l-6 6-4-4"
                  stroke="var(--accent)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
            </div>
            <p className="drop-primary">
              {dragging ? "Release to upload" : "Drop your PDF here"}
            </p>
            <p className="drop-secondary">or click to browse</p>
            <div className="drop-constraints">
              <span>PDF only</span>
              <span>·</span>
              <span>Max 50MB</span>
            </div>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="upload-error">
          <span>⚠</span>
          <span>{error}</span>
        </div>
      )}

      {/* Info cards */}
      <div className="upload-info-grid">
        <InfoCard
          icon="◈"
          title="RAG Retrieval"
          desc="Your PDF is split into overlapping chunks for precise context retrieval"
        />
        <InfoCard
          icon="⬡"
          title="Keyword Search"
          desc="Relevant chunks are found using TF-IDF-style keyword matching"
        />
        <InfoCard
          icon="◇"
          title="Ollama LLM"
          desc="Retrieved context is injected into the Ollama prompt for grounded answers"
        />
        <InfoCard
          icon="✦"
          title="Multi-document"
          desc="Upload multiple PDFs and query across all of them simultaneously"
        />
      </div>
    </div>
  );
}

function InfoCard({ icon, title, desc }) {
  return (
    <div className="info-card">
      <span className="info-icon">{icon}</span>
      <strong>{title}</strong>
      <p>{desc}</p>
    </div>
  );
}
