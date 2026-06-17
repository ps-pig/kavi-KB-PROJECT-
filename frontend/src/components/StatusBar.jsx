import React from "react";
import "./StatusBar.css";

export default function StatusBar({ ollamaStatus, documents, selectedDocs }) {
  const online = ollamaStatus?.online;
  const model = ollamaStatus?.currentModel || "—";

  return (
    <div className="status-bar">
      <div className="status-left">
        <div className={`status-dot ${online ? "status-dot--on" : "status-dot--off"}`} />
        <span className="status-text">
          Ollama {online ? "connected" : "offline"}
        </span>
        <span className="status-sep">·</span>
        <span className="status-model">{model}</span>
        {ollamaStatus?.models?.length > 0 && (
          <>
            <span className="status-sep">·</span>
            <span className="status-text">{ollamaStatus.models.length} model{ollamaStatus.models.length > 1 ? "s" : ""} available</span>
          </>
        )}
      </div>
      <div className="status-right">
        <span className="status-text">
          {documents.length} doc{documents.length !== 1 ? "s" : ""}
        </span>
        {selectedDocs.length > 0 && (
          <>
            <span className="status-sep">·</span>
            <span className="status-focused">
              {selectedDocs.length} focused
            </span>
          </>
        )}
      </div>
    </div>
  );
}
