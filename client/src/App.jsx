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
  User,
  ArrowRight,
  X,
  Wand2,
  Inbox,
  Loader2,
  PenTool,
  MessageCircle,
  AlignLeft,
  Globe,
  Hash,
  Sparkle,
} from "lucide-react";
import "./App.css";

// ─── Pill Button ──────────────────────────────────────────
function PillButton({ selected, onClick, children, icon: Icon }) {
  return (
    <button
      onClick={onClick}
      className={`pill-btn ${selected ? "pill-btn--active" : ""}`}
      type="button"
    >
      {Icon && <Icon size={13} strokeWidth={2.5} />}
      <span>{children}</span>
    </button>
  );
}

// ─── Section Label ────────────────────────────────────────
function SectionLabel({ children, icon: Icon }) {
  return (
    <div className="section-label">
      {Icon && <Icon size={14} strokeWidth={2} className="section-label__icon" />}
      <span>{children}</span>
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
        {type === "success" ? (
          <Check size={16} strokeWidth={2.5} />
        ) : (
          <X size={16} strokeWidth={2.5} />
        )}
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

// ─── Skeleton ─────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="skeleton-card">
      <div className="skeleton skeleton--header" />
      <div className="skeleton skeleton--line" />
      <div className="skeleton skeleton--line short" />
    </div>
  );
}

// ─── Draft Card ───────────────────────────────────────────
function DraftCard({ item, onDecision, actionLoading, success }) {
  const [expanded, setExpanded] = useState(false);
  const previewLength = 200;
  const isLong = item.generatedReply?.length > previewLength;

  return (
    <div className="draft-card animate-fade-in-up">
      <div className="draft-card__top">
        <div className="draft-card__sender-row">
          <div className="draft-card__avatar">
            <User size={14} strokeWidth={2.5} />
          </div>
          <div className="draft-card__sender-info">
            <div className="draft-card__sender-name">
              {item.sender || "Unknown sender"}
            </div>
            <div className="draft-card__sender-subject">
              {item.subject || item.preview || "New message"}
            </div>
          </div>
        </div>
        <div className="draft-card__time">
          <Clock size={11} strokeWidth={2} />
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

      <div className="draft-card__body">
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
            {expanded ? "Show less" : "Read more"}
            <ChevronDown
              size={14}
              className={`draft-card__expand-chevron ${
                expanded ? "rotated" : ""
              }`}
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
              <Check size={13} strokeWidth={3} />
            </div>
            {success === "sent" ? "Sent successfully" : "Saved to drafts"}
          </div>
        ) : (
          <>
            <button
              onClick={() => onDecision(item.id, true)}
              disabled={actionLoading}
              className="btn btn--send btn--sm"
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
              <span>Keep</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────
function EmptyState({ icon: Icon, title, hint }) {
  return (
    <div className="empty-state">
      <div className="empty-state__glow">
        <div className="empty-state__icon">
          <Icon size={32} strokeWidth={1.2} />
        </div>
      </div>
      <p className="empty-state__title">{title}</p>
      <p className="empty-state__hint">{hint}</p>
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
  const [activeTab, setActiveTab] = useState("compose");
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

  const toneOptions = [
    { id: "professional", label: "Professional", icon: PenTool },
    { id: "casual", label: "Casual", icon: MessageCircle },
    { id: "friendly", label: "Friendly", icon: Sparkle },
    { id: "recruiter", label: "Recruiter", icon: Zap },
  ];

  const lengthOptions = [
    { id: "short", label: "Short" },
    { id: "medium", label: "Medium" },
    { id: "formal", label: "Formal" },
  ];

  const langOptions = [
    { id: "english", label: "English" },
    { id: "hinglish", label: "Hinglish" },
  ];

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

      {/* Ambient Mesh Background */}
      <div className="mesh-bg">
        <div className="mesh-bg__orb mesh-bg__orb--1" />
        <div className="mesh-bg__orb mesh-bg__orb--2" />
        <div className="mesh-bg__orb mesh-bg__orb--3" />
      </div>

      {/* Grid Pattern Overlay */}
      <div className="grid-pattern" />

      {/* Header */}
      <header className="header animate-fade-in-up">
        <div className="header__logo">
          <Sparkles size={24} strokeWidth={2} />
        </div>
        <h1 className="header__title">
          <span className="gradient-text">AI Reply</span> Assistant
        </h1>
        <p className="header__subtitle">
          Intelligent replies crafted in seconds
        </p>
      </header>

      {/* Mobile Tab Switcher */}
      <div className="mobile-tabs animate-fade-in-up stagger-1">
        <button
          className={`mobile-tabs__btn ${activeTab === "compose" ? "active" : ""}`}
          onClick={() => setActiveTab("compose")}
        >
          <Wand2 size={15} />
          Compose
        </button>
        <button
          className={`mobile-tabs__btn ${activeTab === "drafts" ? "active" : ""}`}
          onClick={() => setActiveTab("drafts")}
        >
          <Inbox size={15} />
          Drafts
          {pendingReplies.length > 0 && (
            <span className="mobile-tabs__badge">{pendingReplies.length}</span>
          )}
        </button>
      </div>

      {/* Main Workspace */}
      <main className="workspace">
        {/* ── Compose Panel ─────────────────────────── */}
        <section
          className={`panel panel--compose ${
            activeTab === "compose" ? "panel--visible" : ""
          }`}
        >
          <div className="panel__inner animate-fade-in-up stagger-2">
            {/* Settings Bar */}
            <div className="settings-bar">
              <div className="settings-group">
                <SectionLabel icon={AlignLeft}>Tone</SectionLabel>
                <div className="pill-row">
                  {toneOptions.map((t) => (
                    <PillButton
                      key={t.id}
                      selected={tone === t.id}
                      onClick={() => setTone(t.id)}
                      icon={t.icon}
                    >
                      {t.label}
                    </PillButton>
                  ))}
                </div>
              </div>

              <div className="settings-group">
                <SectionLabel icon={PenTool}>Length</SectionLabel>
                <div className="pill-row">
                  {lengthOptions.map((rt) => (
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

              <div className="settings-group">
                <SectionLabel icon={Globe}>Language</SectionLabel>
                <div className="pill-row">
                  {langOptions.map((lang) => (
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

            {/* Inputs */}
            <div className="input-stack">
              <div className="input-field">
                <label className="input-field__label">
                  <MessageCircle size={14} />
                  Message to reply to
                </label>
                <textarea
                  className="textarea textarea--dark"
                  placeholder="Paste an email, WhatsApp, or LinkedIn message here…"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={5}
                />
              </div>

              <div className="input-field">
                <label className="input-field__label">
                  <Hash size={14} />
                  Keywords <span className="input-field__optional">optional</span>
                </label>
                <textarea
                  className="textarea textarea--dark textarea--sm"
                  placeholder="Add keywords or phrases to include, separated by commas…"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  rows={2}
                />
              </div>
            </div>

            {/* Generate CTA */}
            <button
              onClick={generateReply}
              disabled={loading || !message}
              className="generate-btn"
            >
              <div className="generate-btn__glow" />
              {loading ? (
                <>
                  <Loader2 size={18} className="spin" />
                  <span>Crafting your reply…</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  <span>Generate Reply</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>

          {/* Reply Output */}
          {reply && (
            <div
              ref={replyRef}
              className="panel__inner panel__inner--reply animate-fade-in-up"
            >
              <div className="reply-card">
                <div className="reply-card__header">
                  <div className="reply-card__title">
                    <div className="reply-card__icon">
                      <Sparkles size={16} strokeWidth={2} />
                    </div>
                    <span>AI-Generated Reply</span>
                  </div>
                  <button
                    onClick={copyText}
                    className={`copy-btn ${copied ? "copy-btn--success" : ""}`}
                    title="Copy to clipboard"
                  >
                    {copied ? (
                      <Check size={15} strokeWidth={2.5} />
                    ) : (
                      <Copy size={15} strokeWidth={2} />
                    )}
                  </button>
                </div>
                <div className="reply-card__body">
                  <div className="reply-text">{reply}</div>
                  {loading && <TypingIndicator />}
                </div>
                {copied && (
                  <div className="reply-card__copied animate-fade-in">
                    <Check size={12} strokeWidth={3} />
                    Copied to clipboard
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* ── Drafts Panel ──────────────────────────── */}
        <section
          className={`panel panel--drafts ${
            activeTab === "drafts" ? "panel--visible" : ""
          }`}
        >
          <div className="panel__inner animate-fade-in-up stagger-2">
            <div className="drafts-header">
              <div className="drafts-header__info">
                <div className="drafts-header__icon">
                  <Inbox size={18} strokeWidth={2} />
                </div>
                <div>
                  <h2 className="drafts-header__title">Pending Drafts</h2>
                  <p className="drafts-header__count">
                    {pendingReplies.length > 0
                      ? `${pendingReplies.length} awaiting review`
                      : "AI-generated replies waiting for you"}
                  </p>
                </div>
              </div>
              <div className="drafts-header__actions">
                <button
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
                  onClick={generateDraftsNow}
                  disabled={loadingDrafts}
                  className="btn btn--accent btn--sm"
                >
                  {loadingDrafts ? (
                    <>
                      <Loader2 size={14} className="spin" />
                      <span>Working…</span>
                    </>
                  ) : (
                    <>
                      <Zap size={14} />
                      <span>Generate</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {draftError && (
              <div className="error-banner animate-slide-down">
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
              <EmptyState
                icon={Mail}
                title="No pending drafts"
                hint="The assistant is monitoring your inbox for new messages"
              />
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
                      draftSuccess.id === item.id
                        ? draftSuccess.action
                        : null
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="footer animate-fade-in">
        <p>AI Reply Assistant</p>
      </footer>
    </div>
  );
}
