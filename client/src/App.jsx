import { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Copy,
  Check,
  Send,
  FileText,
  RefreshCw,
  Zap,
  Clock,
  ChevronDown,
  Mail,
  MessageSquare,
  User,
  ArrowRight,
  X,
  Wand2,
  Inbox,
  Loader2,
} from "lucide-react";
import "./App.css";

// ─── Pill Button ──────────────────────────────────────────
function PillButton({ selected, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`pill-btn ${selected ? "pill-btn--active" : ""}`}
      type="button"
    >
      <span className="pill-btn__dot" />
      <span>{children}</span>
    </button>
  );
}

// ─── Section Label ────────────────────────────────────────
function SectionLabel({ children, hint }) {
  return (
    <div className="section-label">
      <span className="section-label__text">{children}</span>
      {hint && <span className="section-label__hint">{hint}</span>}
    </div>
  );
}

// ─── Toast ────────────────────────────────────────────────
function Toast({ message, type = "success", onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`toast toast--${type}`} role="alert">
      <div className="toast__icon">
        {type === "success" ? <Check size={16} strokeWidth={2.5} /> : <X size={16} strokeWidth={2.5} />}
      </div>
      <span className="toast__message">{message}</span>
    </div>
  );
}

// ─── Typing Indicator ─────────────────────────────────────
function TypingIndicator() {
  return (
    <div className="typing-indicator">
      <span />
      <span />
      <span />
    </div>
  );
}

// ─── Skeleton Card ────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="skeleton-card">
      <div className="skeleton skeleton--title" />
      <div className="skeleton skeleton--line" />
      <div className="skeleton skeleton--line short" />
    </div>
  );
}

// ─── Draft Card ───────────────────────────────────────────
function DraftCard({ item, onDecision, actionLoading, success }) {
  const [expanded, setExpanded] = useState(false);
  const previewLength = 180;
  const isLong = item.generatedReply?.length > previewLength;

  return (
    <div className="draft-card">
      <div className="draft-card__header">
        <div className="draft-card__meta">
          <div className="draft-card__avatar">
            <User size={14} strokeWidth={2.5} />
          </div>
          <div className="draft-card__info">
            <div className="draft-card__sender">
              {item.sender || "Unknown sender"}
            </div>
            <div className="draft-card__subject">
              {item.subject || item.preview || "New message"}
            </div>
          </div>
        </div>
        <div className="draft-card__time">
          <Clock size={12} />
          <span>
            {new Date(item.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </span>
        </div>
      </div>

      <div className="draft-card__reply">
        <div className="draft-card__reply-text">
          {expanded || !isLong
            ? item.generatedReply
            : item.generatedReply.slice(0, previewLength) + "…"}
        </div>
        {isLong && (
          <button
            className="draft-card__expand"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Show less" : "Show more"}
            <ChevronDown
              size={14}
              className={`draft-card__expand-icon ${expanded ? "rotated" : ""}`}
            />
          </button>
        )}
      </div>

      <div className="draft-card__actions">
        {success ? (
          <div
            className={`draft-card__success ${
              success === "sent" ? "draft-card__success--sent" : ""
            }`}
          >
            <div className="draft-card__success-icon">
              <Check size={14} strokeWidth={2.5} />
            </div>
            {success === "sent" ? "Reply sent successfully" : "Draft saved"}
          </div>
        ) : (
          <>
            <button
              onClick={() => onDecision(item.id, true)}
              disabled={actionLoading}
              className="btn btn--success btn--sm"
            >
              {actionLoading?.action === "send" ? (
                <Loader2 size={14} className="spin" />
              ) : (
                <Send size={14} />
              )}
              <span>Send</span>
            </button>
            <button
              onClick={() => onDecision(item.id, false)}
              disabled={actionLoading}
              className="btn btn--ghost btn--sm"
            >
              {actionLoading?.action === "keep" ? (
                <Loader2 size={14} className="spin" />
              ) : (
                <FileText size={14} />
              )}
              <span>Keep Draft</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────
export default function App() {
  const [message, setMessage] = useState("");
  const [keywords, setKeywords] = useState("");
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(false);
  const [tone, setTone] = useState("professional");
  const [replyType, setReplyType] = useState("medium");
  const [language, setLanguage] = useState("english");
  const [pendingReplies, setPendingReplies] = useState([]);
  const [loadingDrafts, setLoadingDrafts] = useState(false);
  const [draftActionLoading, setDraftActionLoading] = useState({});
  const [draftSuccess, setDraftSuccess] = useState({});
  const [draftError, setDraftError] = useState("");
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState(null);
  const replyRef = useRef(null);

  const generateReply = async () => {
    if (!message) return;
    try {
      setLoading(true);
      setReply("");
      const response = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, keywords, tone, replyType, language }),
      });
      if (!response.ok) throw new Error("Failed to generate reply");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let streamedReply = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.chunk) {
                streamedReply += data.chunk;
                setReply(streamedReply);
              }
            } catch (e) {
              console.error("Parse error:", e);
            }
          }
        }
      }
    } catch (err) {
      console.log(err);
      setToast({
        message: "Something went wrong. Please try again.",
        type: "error",
      });
      setReply("");
    } finally {
      setLoading(false);
    }
  };

  const copyText = async () => {
    await navigator.clipboard.writeText(reply);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const loadPendingReplies = async () => {
    try {
      setLoadingDrafts(true);
      setDraftError("");
      const response = await fetch("/api/pending-replies");
      const data = await response.json();
      setPendingReplies(data.items || []);
    } catch (error) {
      console.error(error);
      setDraftError("Failed to load pending drafts.");
    } finally {
      setLoadingDrafts(false);
    }
  };

  const handleDraftDecision = async (id, approve) => {
    try {
      setDraftActionLoading({ id, action: approve ? "send" : "keep" });
      const response = await fetch(`/api/pending-replies/${id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approve }),
      });
      if (!response.ok) throw new Error("Failed to update draft");
      setDraftActionLoading({});
      setDraftSuccess({ id, action: approve ? "sent" : "kept" });
      setTimeout(() => {
        setDraftSuccess({});
        setPendingReplies((prev) => prev.filter((item) => item.id !== id));
      }, 2000);
    } catch (error) {
      console.error(error);
      setDraftActionLoading({});
      setToast({ message: "Unable to perform that action.", type: "error" });
    }
  };

  const generateDraftsNow = async () => {
    try {
      setLoadingDrafts(true);
      setDraftError("");
      const response = await fetch("/api/trigger-morning-digest", {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to trigger draft generation");
      await loadPendingReplies();
    } catch (error) {
      console.error(error);
      setDraftError("Unable to generate drafts now.");
    } finally {
      setLoadingDrafts(false);
    }
  };

  useEffect(() => {
    loadPendingReplies();
  }, []);

  useEffect(() => {
    if (reply && replyRef.current) {
      replyRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [reply]);

  return (
    <div className="app">
      {/* Toast */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Ambient Background */}
      <div className="ambient-bg">
        <div className="ambient-bg__orb ambient-bg__orb--1" />
        <div className="ambient-bg__orb ambient-bg__orb--2" />
        <div className="ambient-bg__orb ambient-bg__orb--3" />
      </div>

      {/* Header */}
      <header className="header">
        <div className="header__brand">
          <div className="header__logo">
            <Sparkles size={22} strokeWidth={2} />
          </div>
          <div className="header__brand-text">
            <h1 className="header__title">AI Reply Assistant</h1>
            <p className="header__subtitle">
              Intelligent replies, crafted in seconds
            </p>
          </div>
        </div>
        <div className="header__badge">
          <span className="header__badge-dot" />
          <Zap size={12} strokeWidth={2.5} />
          <span>Powered by AI</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="main">
        {/* ── Compose & Reply Grid ──────────────────────── */}
        <div className="content-grid">
          {/* Compose Panel */}
          <section className="card card--compose" id="compose-panel">
            <div className="card__header">
              <div className="card__header-icon-wrapper">
                <Wand2 size={18} strokeWidth={2} />
              </div>
              <div>
                <h2 className="card__title">Compose Reply</h2>
                <p className="card__description">
                  Configure tone and style, then paste your message
                </p>
              </div>
            </div>

            <div className="form-grid">
              {/* Tone */}
              <div className="field">
                <SectionLabel>Tone</SectionLabel>
                <div className="pill-group">
                  {[
                    { id: "professional", label: "Professional" },
                    { id: "casual", label: "Casual" },
                    { id: "friendly", label: "Friendly" },
                    { id: "recruiter", label: "Aggressive Recruiter" },
                  ].map((t) => (
                    <PillButton
                      key={t.id}
                      selected={tone === t.id}
                      onClick={() => setTone(t.id)}
                    >
                      {t.label}
                    </PillButton>
                  ))}
                </div>
              </div>

              {/* Reply Length */}
              <div className="field">
                <SectionLabel>Reply Length</SectionLabel>
                <div className="pill-group">
                  {[
                    { id: "short", label: "Short" },
                    { id: "medium", label: "Medium" },
                    { id: "formal", label: "Formal" },
                  ].map((rt) => (
                    <PillButton
                      key={rt.id}
                      selected={replyType === rt.id}
                      onClick={() => setReplyType(rt.id)}
                    >
                      {rt.label}
                    </PillButton>
                  ))}
                </div>
              </div>

              {/* Language */}
              <div className="field">
                <SectionLabel>Language</SectionLabel>
                <div className="pill-group">
                  {[
                    { id: "english", label: "English" },
                    { id: "hinglish", label: "Hinglish" },
                  ].map((lang) => (
                    <PillButton
                      key={lang.id}
                      selected={language === lang.id}
                      onClick={() => setLanguage(lang.id)}
                    >
                      {lang.label}
                    </PillButton>
                  ))}
                </div>
              </div>
            </div>

            {/* Message Input */}
            <div className="field field--message">
              <SectionLabel>Message to reply to</SectionLabel>
              <textarea
                id="message-input"
                className="textarea"
                placeholder="Paste an email, WhatsApp, or LinkedIn message here…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
              />
            </div>

            {/* Keywords */}
            <div className="field">
              <SectionLabel hint="Optional">Keywords to include</SectionLabel>
              <textarea
                id="keywords-input"
                className="textarea textarea--sm"
                placeholder="Add keywords or phrases, separated by commas…"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                rows={2}
              />
            </div>

            {/* Generate Button */}
            <button
              id="generate-reply-btn"
              onClick={generateReply}
              disabled={loading || !message}
              className="btn btn--primary btn--lg"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="spin" />
                  <span>Crafting reply…</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  <span>Generate Reply</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </section>

          {/* AI Reply Output */}
          {reply && (
            <section
              ref={replyRef}
              className="card card--reply"
              id="reply-panel"
            >
              <div className="card__header">
                <div className="card__header-icon-wrapper card__header-icon-wrapper--accent">
                  <Sparkles size={18} strokeWidth={2} />
                </div>
                <div className="card__header-text">
                  <h2 className="card__title">AI-Generated Reply</h2>
                  <p className="card__description">Ready to use</p>
                </div>
                <button
                  id="copy-reply-btn"
                  onClick={copyText}
                  className={`btn btn--icon ${copied ? "btn--icon--success" : ""}`}
                  title="Copy to clipboard"
                >
                  {copied ? (
                    <Check size={16} strokeWidth={2.5} />
                  ) : (
                    <Copy size={16} strokeWidth={2} />
                  )}
                </button>
              </div>

              <div className="reply-content">
                {reply}
                {loading && <TypingIndicator />}
              </div>

              {copied && (
                <div className="copy-toast">
                  <Check size={12} strokeWidth={2.5} />
                  Copied to clipboard
                </div>
              )}
            </section>
          )}
        </div>

        {/* ── Pending Drafts ────────────────────────────── */}
        <section className="card card--drafts" id="drafts-panel">
          <div className="card__header card__header--spread">
            <div className="card__header-start">
              <div className="card__header-icon-wrapper">
                <Inbox size={18} strokeWidth={2} />
              </div>
              <div>
                <h2 className="card__title">Pending Drafts</h2>
                <p className="card__description">
                  {pendingReplies.length > 0
                    ? `${pendingReplies.length} draft${pendingReplies.length > 1 ? "s" : ""} awaiting review`
                    : "AI-generated replies awaiting your review"}
                </p>
              </div>
            </div>
            <div className="card__header-actions">
              <button
                id="refresh-drafts-btn"
                onClick={loadPendingReplies}
                disabled={loadingDrafts}
                className="btn btn--ghost btn--sm"
              >
                <RefreshCw
                  size={14}
                  className={loadingDrafts ? "spin" : ""}
                />
                <span>Refresh</span>
              </button>
              <button
                id="generate-drafts-btn"
                onClick={generateDraftsNow}
                disabled={loadingDrafts}
                className="btn btn--primary btn--sm"
              >
                {loadingDrafts ? (
                  <>
                    <Loader2 size={14} className="spin" />
                    <span>Working…</span>
                  </>
                ) : (
                  <>
                    <Zap size={14} />
                    <span>Generate Now</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {draftError && (
            <div className="error-banner">
              <X size={14} strokeWidth={2.5} />
              {draftError}
            </div>
          )}

          {loadingDrafts && pendingReplies.length === 0 ? (
            <div className="skeleton-list">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : pendingReplies.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state__icon">
                <Mail size={28} strokeWidth={1.5} />
              </div>
              <p className="empty-state__text">No pending drafts</p>
              <p className="empty-state__hint">
                The assistant is monitoring for new messages to reply to
              </p>
            </div>
          ) : (
            <div className="drafts-list">
              {pendingReplies.map((item) => (
                <DraftCard
                  key={item.id}
                  item={item}
                  onDecision={handleDraftDecision}
                  actionLoading={
                    draftActionLoading.id === item.id
                      ? draftActionLoading
                      : null
                  }
                  success={
                    draftSuccess.id === item.id ? draftSuccess.action : null
                  }
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="footer">
        <p>AI Reply Assistant · Built with precision</p>
      </footer>
    </div>
  );
}
