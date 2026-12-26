"use client";

import { useEffect, useMemo, useState } from "react";

type Task = {
  title: string;
  status: "completed" | "pending" | "needs_review";
  detail: string;
  source: string;
};

type Analysis = {
  summary: string;
  tasks: Task[];
  followUp: string[];
  language: string;
  mode: "ai" | "demo";
  note: string;
};

type HistoryItem = {
  id: string;
  createdAt: string;
  preview: string;
  analysis: Analysis;
};

const SAMPLE = `Good morning, I stopped by at 9. We had breakfast and I confirmed the grocery delivery arrived.
I will call the pharmacy this afternoon to ask about the refill.
The appointment is scheduled for Thursday, but I am not sure whether transportation has been arranged.
I left a note for the family and will check in again tomorrow.`;

const examples = [
  {
    label: "Daily caregiver update",
    text: SAMPLE
  },
  {
    label: "Several updates",
    text: `The grocery order was delivered this morning.
I haven't heard back about the ride to Thursday's appointment.
I will check with the neighbor later today.
The family calendar was updated.`
  }
];

export default function Home() {
  const [message, setMessage] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"overview" | "tasks" | "followups">("overview");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("sursolid-message-history");
      if (saved) setHistory(JSON.parse(saved));
    } catch {
      localStorage.removeItem("sursolid-message-history");
    }
  }, []);

  const counts = useMemo(() => ({
    completed: analysis?.tasks.filter((task) => task.status === "completed").length ?? 0,
    pending: analysis?.tasks.filter((task) => task.status === "pending").length ?? 0,
    review: analysis?.tasks.filter((task) => task.status === "needs_review").length ?? 0
  }), [analysis]);

  async function analyze() {
    if (!message.trim() || loading) return;
    setLoading(true);
    setError("");
    setAnalysis(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to analyze this message.");
      const result = data as Analysis;
      setAnalysis(result);

      const item: HistoryItem = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        preview: message.slice(0, 100),
        analysis: result
      };
      setHistory((previous) => {
        const next = [item, ...previous].slice(0, 12);
        try { localStorage.setItem("sursolid-message-history", JSON.stringify(next)); } catch {}
        return next;
      });
      setActiveTab("overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function openHistory(item: HistoryItem) {
    setAnalysis(item.analysis);
    setMessage(item.preview);
    setActiveTab("overview");
    setError("");
  }

  function clearHistory() {
    setHistory([]);
    localStorage.removeItem("sursolid-message-history");
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Sursolid home">
          <span className="brand-mark">s</span>
          <span>sursolid</span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <button className="nav-item active" type="button"><span className="nav-icon">▤</span> Message assistant</button>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <span className="privacy-icon">◇</span>
            <div>
              <strong>Private workspace</strong>
              <p>Messages are processed only when you submit them.</p>
            </div>
          </div>
          <div className="profile-row">
            <div className="avatar">CA</div>
            <div><strong>Care assistant</strong><span>Personal workspace</span></div>
            <span className="more">···</span>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <strong>Message assistant</strong></div>
          <div className="topbar-right"><span className="status-dot" /> Local workspace <span className="top-avatar">CA</span></div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">CARE COORDINATION</div>
              <h1>Message assistant</h1>
              <p className="subtitle">Turn caregiver updates into clear summaries and next steps.</p>
            </div>
            <div className="date-chip">{new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date())}</div>
          </div>

          <div className="intro-strip">
            <div className="intro-icon">✳</div>
            <div><strong>A clearer picture of every update.</strong><p>Paste a caregiver message. The assistant organizes what was reported, what may need follow-up, and what a family member should review.</p></div>
          </div>

          <div className="workspace-grid">
            <section className="panel input-panel">
              <div className="panel-heading">
                <div><span className="step-label">01 / INPUT</span><h2>Caregiver messages</h2></div>
                <span className="subtle-tag">Text only</span>
              </div>
              <label className="field-label" htmlFor="message">Paste one or more updates</label>
              <textarea
                id="message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Example: I visited this morning. The grocery delivery arrived, and I will call about the appointment..."
                maxLength={12000}
              />
              <div className="input-meta"><span>Separate updates with a new line</span><span>{message.length.toLocaleString()} / 12,000</span></div>
              <div className="sample-row"><span>TRY A SAMPLE</span>{examples.map((example) => <button key={example.label} type="button" onClick={() => { setMessage(example.text); setError(""); }}>{example.label}</button>)}</div>
              {error && <div className="error-message" role="alert">{error}</div>}
              <button className="primary-button" type="button" onClick={analyze} disabled={!message.trim() || loading}>
                {loading ? <><span className="spinner" /> Analyzing message...</> : <>Analyze message <span>→</span></>}
              </button>
              <p className="input-footnote"><span>⌑</span> Your message is not saved to a patient record. History is stored in this browser only.</p>
            </section>

            <section className="panel result-panel">
              <div className="panel-heading result-heading">
                <div><span className="step-label">02 / INSIGHTS</span><h2>Analysis</h2></div>
                {analysis && <span className={analysis.mode === "ai" ? "mode-tag ai" : "mode-tag"}>{analysis.mode === "ai" ? "AI analysis" : "Demo mode"}</span>}
              </div>

              {!analysis && !loading && (
                <div className="empty-state">
                  <div className="empty-illustration"><div className="paper paper-back" /><div className="paper paper-front"><span /><span /><span /><i>✳</i></div></div>
                  <h3>Your summary will appear here</h3>
                  <p>Submit a caregiver update to see a concise summary, task statuses, and suggested follow-ups.</p>
                  <div className="empty-points"><span>01 <b>Summarize</b></span><span>02 <b>Organize tasks</b></span><span>03 <b>Review next steps</b></span></div>
                </div>
              )}

              {loading && <div className="loading-state"><span className="big-spinner" /><strong>Organizing the update</strong><p>Identifying reported tasks and follow-ups...</p></div>}

              {analysis && (
                <div className="analysis-content">
                  <div className="summary-card">
                    <div className="summary-top"><span className="summary-icon">✳</span><span>MESSAGE SUMMARY</span><span className="language-label">{analysis.language}</span></div>
                    <p>{analysis.summary}</p>
                  </div>

                  <div className="stat-grid">
                    <div className="stat-card"><span className="stat-number">{counts.completed}</span><span className="stat-label"><i className="status-dot green" /> Completed</span></div>
                    <div className="stat-card"><span className="stat-number">{counts.pending}</span><span className="stat-label"><i className="status-dot amber" /> Pending</span></div>
                    <div className="stat-card"><span className="stat-number">{counts.review}</span><span className="stat-label"><i className="status-dot red" /> Review</span></div>
                  </div>

                  <div className="result-tabs">
                    <button type="button" className={activeTab === "overview" ? "selected" : ""} onClick={() => setActiveTab("overview")}>Overview</button>
                    <button type="button" className={activeTab === "tasks" ? "selected" : ""} onClick={() => setActiveTab("tasks")}>Tasks <span>{analysis.tasks.length}</span></button>
                    <button type="button" className={activeTab === "followups" ? "selected" : ""} onClick={() => setActiveTab("followups")}>Follow-ups</button>
                  </div>

                  {activeTab !== "followups" && (
                    <div className="task-list">
                      {analysis.tasks.length === 0 ? <div className="no-items">No clear tasks were identified. Review the original message to confirm.</div> : analysis.tasks.filter((task) => activeTab === "overview" ? true : true).map((task, index) => (
                        <div className="task-item" key={index}>
                          <span className={"task-marker " + task.status}>{task.status === "completed" ? "✓" : task.status === "pending" ? "○" : "!"}</span>
                          <div className="task-copy"><div className="task-title-row"><strong>{task.title}</strong><span className={"task-status " + task.status}>{task.status === "needs_review" ? "Review" : task.status}</span></div><p>{task.detail}</p>{task.source && <small>Source: “{task.source}”</small>}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeTab === "followups" && (
                    <div className="followup-list">
                      {analysis.followUp.length ? analysis.followUp.map((item, index) => <div className="followup-item" key={index}><span>{String(index + 1).padStart(2, "0")}</span><p>{item}</p></div>) : <div className="no-items">No follow-ups suggested.</div>}
                    </div>
                  )}

                  <div className="review-note"><span>ⓘ</span><p>{analysis.note} Always check the original message. This tool does not provide medical advice or determine emergencies.</p></div>
                </div>
              )}
            </section>
          </div>

          <section className="history-section">
            <div className="history-heading"><div><span className="step-label">RECENT ACTIVITY</span><h2>Analysis history</h2></div>{history.length > 0 && <button type="button" onClick={clearHistory}>Clear history</button>}</div>
            {history.length === 0 ? <div className="history-empty">Your recent analyses will show up here.</div> : <div className="history-list">{history.map((item) => <button type="button" className="history-item" key={item.id} onClick={() => openHistory(item)}><span className="history-file">▤</span><span className="history-preview">{item.preview}{item.preview.length >= 100 ? "..." : ""}</span><span className="history-time">{new Date(item.createdAt).toLocaleString()}</span><span className="history-arrow">↗</span></button>)}</div>}
          </section>

          <footer className="footer"><span>© 2026 Sursolid · Independent prototype</span><span>Built for clearer care coordination</span></footer>
        </div>
      </section>
    </main>
  );
}
