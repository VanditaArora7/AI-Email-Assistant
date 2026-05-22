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
} from "lucide-react";
import "./App.css";

// ─── Pill Button Component ────────────────────────────────
function PillButton({ selected, onClick, children, icon: Icon }) {
  return (
    <button
      onClick={onClick}
      className={`pill-btn ${selected ? "pill-btn--active" : ""}`}
    >
      {Icon && <Icon size={14} className="pill-btn__icon" />}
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

// ─── Toast Notification ───────────────────────────────────
function Toast({ message, type = "success", onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`toast toast--${type} animate-slide-down`}>
      <div className="toast__icon">
        {type === "success" ? <Check size={14} /> : <X size={14} />}
      </div>
      <span>{message}</span>
    </div>
  );
}

// ─── Draft Card Component ─────────────────────────────────
function DraftCard({ item, onDecision, actionLoading, success }) {
  const [expanded, setExpanded] = useState(false);
  const previewLength = 180;
  const isLong = item.generatedReply?.length > previewLength;

  return (
    <div className="draft-card animate-fade-in-up">
      <div className="draft-card__header">
        <div className="draft-card__meta">
          <div className="draft-card__avatar">
            <User size={14} />
          </div>
          <div>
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
          <span>{new Date(item.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}</span>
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
              style={{
                transform: expanded ? "rotate(180deg)" : "rotate(0)",
                transition: "transform 0.2s ease",
              }}
            />
          </button>
        )}
      </div>

      <div className="draft-card__actions">
        {success ? (
          <div className={`draft-card__success ${success === "sent" ? "draft-card__success--sent" : ""}`}>
            <Check size={14} />
            {success === "sent" ? "Email sent successfully" : "Draft saved"}
          </div>
        ) : (
          <>
            <button
              onClick={() => onDecision(item.id, true)}
              disabled={actionLoading}
              className="btn btn--success btn--sm"
            >
              {actionLoading?.action === "send" ? (
                <RefreshCw size={14} className="spin" />
              ) : (
                <Send size={14} />
              )}
              <span>Send reply</span>
            </button>
            <button
              onClick={() => onDecision(item.id, false)}
              disabled={actionLoading}
              className="btn btn--ghost btn--sm"
            >
              {actionLoading?.action === "keep" ? (
                <RefreshCw size={14} className="spin" />
              ) : (
                <FileText size={14} />
              )}
              <span>Keep draft</span>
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
      setToast({ message: "Something went wrong. Please try again.", type: "error" });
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
      const response = await fetch("/api/trigger-morning-digest", { method: "POST" });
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

      {/* Decorative background orbs */}
      <div className="bg-orb bg-orb--1" />
      <div className="bg-orb bg-orb--2" />

      {/* Header */}
      <header className="header animate-fade-in-up">
        <div className="header__brand">
          <div className="header__logo">
            <Sparkles size={20} />
          </div>
          <div>
            <h1 className="header__title">AI Reply Assistant</h1>
            <p className="header__subtitle">Craft perfect replies in seconds</p>
          </div>
        </div>
        <div className="header__badge">
          <Zap size={12} />
          <span>Powered by AI</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="main">
        {/* ── Compose Panel ───────────────────────── */}
        <section className="card card--compose animate-fade-in-up stagger-1" id="compose-panel">
          <div className="card__header">
            <MessageSquare size={18} className="card__header-icon" />
            <h2 className="card__title">Compose Reply</h2>
          </div>

          {/* Tone */}
          <div className="field animate-fade-in-up stagger-2">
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
          <div className="field animate-fade-in-up stagger-3">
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
          <div className="field animate-fade-in-up stagger-4">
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

          {/* Message Input */}
          <div className="field animate-fade-in-up stagger-5">
            <SectionLabel>Message</SectionLabel>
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
                <RefreshCw size={18} className="spin" />
                <span>Generating…</span>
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

        {/* ── AI Reply Output ─────────────────────── */}
        {reply && (
          <section ref={replyRef} className="card card--reply animate-fade-in-up" id="reply-panel">
            <div className="card__header">
              <Sparkles size={18} className="card__header-icon" />
              <h2 className="card__title">AI-Generated Reply</h2>
              <button
                id="copy-reply-btn"
                onClick={copyText}
                className="btn btn--icon"
                title="Copy to clipboard"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
            <div className="reply-content">{reply}</div>
            {copied && (
              <div className="copy-toast animate-fade-in">
                <Check size={12} />
                Copied to clipboard
              </div>
            )}
          </section>
        )}

        {/* ── Pending Drafts ──────────────────────── */}
        <section className="card card--drafts animate-fade-in-up stagger-2" id="drafts-panel">
          <div className="card__header">
            <Mail size={18} className="card__header-icon" />
            <div className="card__header-text">
              <h2 className="card__title">Pending Drafts</h2>
              <p className="card__description">
                AI-generated replies awaiting your review
              </p>
            </div>
            <div className="card__header-actions">
              <button
                id="refresh-drafts-btn"
                onClick={loadPendingReplies}
                disabled={loadingDrafts}
                className="btn btn--ghost btn--sm"
              >
                <RefreshCw size={14} className={loadingDrafts ? "spin" : ""} />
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
                    <RefreshCw size={14} className="spin" />
                    <span>Generating…</span>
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
            <div className="error-banner animate-slide-down">
              <X size={14} />
              {draftError}
            </div>
          )}

          {pendingReplies.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state__icon">
                <Mail size={24} />
              </div>
              <p className="empty-state__text">No pending drafts</p>
              <p className="empty-state__hint">
                The agent is monitoring for new messages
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
                    draftActionLoading.id === item.id ? draftActionLoading : null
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
      <footer className="footer animate-fade-in">
        <p>AI Reply Assistant · Built with care</p>
      </footer>
    </div>
  );
}