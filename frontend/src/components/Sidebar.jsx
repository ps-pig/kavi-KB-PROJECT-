import React, { useState } from "react";
import "./Sidebar.css";

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
}

function timeAgo(isoStr) {
  const diff = (Date.now() - new Date(isoStr)) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return Math.floor(diff / 60) + "m ago";
  if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
  return Math.floor(diff / 86400) + "d ago";
}

export default function Sidebar({
  documents,
  selectedDocs,
  onToggleDoc,
  onDeleteDoc,
  onUploadClick,
  view,
  onViewChange,
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside className={`sidebar ${collapsed ? "sidebar--collapsed" : ""}`}>
      {/* Header */}
      <div className="sidebar-header">
        {!collapsed && (
          <div className="sidebar-logo">
            <span className="logo-mark">KB</span>
            <div className="logo-text">
              <span className="logo-title">Knowledge</span>
              <span className="logo-sub">Base</span>
            </div>
          </div>
        )}
        <button
          className="collapse-btn"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? "Expand" : "Collapse"}
        >
          {collapsed ? "›" : "‹"}
        </button>
      </div>

      {!collapsed && (
        <>
          {/* Nav */}
          <nav className="sidebar-nav">
            <button
              className={`nav-btn ${view === "chat" ? "nav-btn--active" : ""}`}
              onClick={() => onViewChange("chat")}
            >
              <span className="nav-icon">💬</span>
              <span>Chat</span>
            </button>
            <button
              className={`nav-btn ${view === "upload" ? "nav-btn--active" : ""}`}
              onClick={() => onViewChange("upload")}
            >
              <span className="nav-icon">⊕</span>
              <span>Upload PDF</span>
            </button>
          </nav>

          {/* Documents */}
          <div className="sidebar-docs">
            <div className="docs-header">
              <span className="docs-label">Documents</span>
              <span className="docs-count">{documents.length}</span>
            </div>

            {documents.length === 0 ? (
              <div className="docs-empty">
                <div className="docs-empty-icon">⬡</div>
                <p>No PDFs uploaded yet</p>
                <button className="upload-prompt-btn" onClick={onUploadClick}>
                  Upload your first PDF
                </button>
              </div>
            ) : (
              <ul className="docs-list">
                {documents.map((doc) => {
                  const isSelected = selectedDocs.includes(doc.id);
                  return (
                    <li key={doc.id} className={`doc-item ${isSelected ? "doc-item--selected" : ""}`}>
                      <button
                        className="doc-select"
                        onClick={() => onToggleDoc(doc.id)}
                      >
                        <div className="doc-check">{isSelected ? "◆" : "◇"}</div>
                        <div className="doc-info">
                          <span className="doc-name truncate">{doc.name.replace(".pdf", "")}</span>
                          <span className="doc-meta">
                            {doc.pages}p · {formatBytes(doc.size)} · {timeAgo(doc.uploadedAt)}
                          </span>
                        </div>
                      </button>
                      <button
                        className="doc-delete"
                        onClick={() => onDeleteDoc(doc.id)}
                        title="Remove document"
                      >
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {documents.length > 0 && selectedDocs.length === 0 && (
              <p className="docs-hint">Select docs to focus context, or chat with all</p>
            )}
            {selectedDocs.length > 0 && (
              <p className="docs-hint docs-hint--active">
                ◆ {selectedDocs.length} document{selectedDocs.length > 1 ? "s" : ""} in context
              </p>
            )}
          </div>
        </>
      )}

      {collapsed && (
        <div className="sidebar-collapsed-icons">
          <button
            className={`collapsed-icon ${view === "chat" ? "collapsed-icon--active" : ""}`}
            onClick={() => { onViewChange("chat"); setCollapsed(false); }}
            title="Chat"
          >
            💬
          </button>
          <button
            className={`collapsed-icon ${view === "upload" ? "collapsed-icon--active" : ""}`}
            onClick={() => { onViewChange("upload"); setCollapsed(false); }}
            title="Upload PDF"
          >
            ⊕
          </button>
          <div className="collapsed-doc-count">{documents.length}</div>
        </div>
      )}
    </aside>
  );
}
