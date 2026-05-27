const express = require("express");
const cors = require("cors");
const fs = require("fs").promises;
const path = require("path");
require("dotenv").config();

const { GoogleGenerativeAI, GoogleGenerativeAIFetchError } = require("@google/generative-ai");
const { fetchUnreadEmails, sendEmailReply } = require("./emailConnector");

const app = express();

app.use(cors({
  origin: "http://localhost:5173",
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
}));
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const pendingFile = path.join(__dirname, "pendingReplies.json");
let pendingReplies = [];

async function loadPendingReplies() {
  try {
    const raw = await fs.readFile(pendingFile, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    return [];
  }
}

async function savePendingReplies(items) {
  await fs.writeFile(pendingFile, JSON.stringify(items, null, 2), "utf-8");
}

async function fetchNewMessages() {
  // Email connector should fetch new unread emails from the user's inbox.
  // This is where you plug in a real email API or IMAP/Gmail connector.
  const emails = await fetchUnreadEmails();

  // Convert email objects into the standard message format used by the agent.
  return emails.map((email) => ({
    id: email.id,
    originalMessageId: email.originalMessageId,
    threadId: email.threadId,
    messageIdHeader: email.messageIdHeader,
    referencesHeader: email.referencesHeader,
    source: "Email",
    sender: email.sender,
    subject: email.subject,
    preview: email.preview,
    body: email.body,
  }));
}

async function generateDraftForMessage(messageItem) {
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });
  const prompt = `
    You are an assistant creating a draft response for a ${messageItem.source} message.

    Message:
    ${messageItem.body}

    Write a polite and appropriate response to this sender. Keep it relevant to the channel and context.
    Reply directly without any introduction.
  `;

  const result = await model.generateContent(prompt);
  const responseText = typeof result.response.text === "function" ? result.response.text() : "";
  return responseText;
}

async function processNewMessages() {
  const newMessages = await fetchNewMessages();
  const existingIds = new Set((await loadPendingReplies()).map((item) => item.id));
  const newDrafts = [];

  for (const messageItem of newMessages) {
    if (!existingIds.has(messageItem.id)) {
      try {
        const generatedReply = await generateDraftForMessage(messageItem);
        newDrafts.push({
          id: messageItem.id,
          originalMessageId: messageItem.originalMessageId,
          threadId: messageItem.threadId,
          messageIdHeader: messageItem.messageIdHeader,
          referencesHeader: messageItem.referencesHeader,
          source: messageItem.source,
          sender: messageItem.sender,
          subject: messageItem.subject,
          preview: messageItem.preview,
          body: messageItem.body,
          generatedReply,
          createdAt: new Date().toISOString(),
        });
        
        // Add a 4 second delay to prevent hitting the Gemini 15 RPM rate limit
        await new Promise(resolve => setTimeout(resolve, 4000));
      } catch (error) {
        console.error("Failed to generate draft for email", messageItem.id, error.message);
        // If we hit the rate limit (429 Too Many Requests), stop processing this batch
        if (error.status === 429) {
          console.log("Hit Gemini API rate limit, will resume remaining emails in next cycle.");
          // Check if it's a daily limit (pause longer) vs per-minute limit
          const isDaily = error.message?.includes("PerDay");
          if (isDaily) {
            rateLimitPauseUntil = Date.now() + RATE_LIMIT_PAUSE;
            console.log("Daily quota hit. Pausing polling for 15 minutes.");
          }
          break;
        }
      }
    }
  }

  if (newDrafts.length > 0) {
    const existing = await loadPendingReplies();
    const combined = [...existing, ...newDrafts];
    await savePendingReplies(combined);
    pendingReplies = combined;
    console.log(`Generated ${newDrafts.length} new draft(s).`);
  }
}

// Poll every 2 minutes (120,000 milliseconds)
const POLLING_INTERVAL = 2 * 60 * 1000;
// When daily rate limit is hit, pause for 15 minutes instead of retrying every 2 min
const RATE_LIMIT_PAUSE = 15 * 60 * 1000;
let rateLimitPauseUntil = 0;

async function startContinuousPolling() {
  console.log("Starting continuous polling for new emails...");
  // Initial run — wrapped in try-catch so the server doesn't crash on auth errors
  try {
    await processNewMessages();
  } catch (err) {
    console.error("Initial polling failed (server will keep running):", err.message);
  }
  // Set interval for subsequent runs
  setInterval(async () => {
    if (Date.now() < rateLimitPauseUntil) {
      const mins = Math.ceil((rateLimitPauseUntil - Date.now()) / 60000);
      console.log(`Paused due to rate limit. Resuming in ~${mins} minute(s).`);
      return;
    }
    try {
      await processNewMessages();
    } catch (err) {
      console.error("Polling error:", err.message);
    }
  }, POLLING_INTERVAL);
}

startContinuousPolling();

app.get("/", (req, res) => {
  res.send("Backend Working");
});

app.get("/api/pending-replies", async (req, res) => {
  try {
    const items = await loadPendingReplies();
    res.json({ items });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Unable to load pending drafts." });
  }
});

app.post("/api/pending-replies/:id/decision", async (req, res) => {
  try {
    const { id } = req.params;
    const { approve, editedReply } = req.body;
    const items = await loadPendingReplies();
    const index = items.findIndex((item) => item.id === id);

    if (index === -1) {
      return res.status(404).json({ error: "Draft not found." });
    }

    const [draft] = items.splice(index, 1);

    // If the user manually edited the reply text, use their version
    if (editedReply !== undefined && editedReply.trim()) {
      draft.generatedReply = editedReply;
    }

    if (approve) {
      console.log("Sending reply for", draft.id, draft.source);
      
      if (draft.source === "Email") {
        try {
          await sendEmailReply(draft);
          console.log("Email sent successfully!");
        } catch (err) {
          console.error("Failed to send email:", err);
          return res.status(500).json({ error: "Failed to send email reply" });
        }
      } else {
        // TODO: implement actual send to WhatsApp API
      }

      draft.sentAt = new Date().toISOString();
      draft.sent = true;
    } else {
      draft.kept = true;
      draft.keptAt = new Date().toISOString();
    }

    await savePendingReplies(items);
    res.json({ success: true, draft });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Unable to process decision." });
  }
});

app.post("/api/pending-replies/:id/regenerate", async (req, res) => {
  try {
    const { id } = req.params;
    const { tone = "professional", replyType = "medium", language = "english", keywords = "" } = req.body;
    const items = await loadPendingReplies();
    const index = items.findIndex((item) => item.id === id);

    if (index === -1) {
      return res.status(404).json({ error: "Draft not found." });
    }

    const draft = items[index];

    // Tone descriptions
    const toneDescriptions = {
      professional: "professional and formal",
      casual: "casual and friendly",
      friendly: "warm and friendly",
      recruiter: "enthusiastic like an aggressive recruiter with urgency and excitement"
    };

    // Reply length instructions
    const replyLengthInstructions = {
      short: "Keep the reply very brief and concise (2-3 sentences max).",
      medium: "Write a moderate length reply (2-3 paragraphs).",
      formal: "Write a detailed, formal reply with proper structure (3-4 paragraphs)."
    };

    const languageInstruction = language === "hinglish"
      ? "Reply in Hinglish (mix of Hindi and English words). Use common Hinglish phrases and Hindi words mixed with English."
      : "Reply in English.";

    const keywordsInstruction = keywords.trim()
      ? `Incorporate the following keywords or phrases naturally into the reply: ${keywords.trim()}`
      : "";

    const toneDesc = toneDescriptions[tone] || "professional and formal";
    const lengthInstr = replyLengthInstructions[replyType] || "Write a moderate length reply (2-3 paragraphs).";

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });
    const prompt = `
      Generate a ${toneDesc} reply for the following ${draft.source} message:

      ${draft.body}

      ${lengthInstr}
      ${languageInstruction}
      ${keywordsInstruction}

      Reply directly without any preamble or explanation.
    `;

    const result = await model.generateContent(prompt);
    const responseText = typeof result.response.text === "function" ? result.response.text() : "";

    items[index].generatedReply = responseText;
    items[index].lastEditedAt = new Date().toISOString();
    await savePendingReplies(items);

    res.json({ success: true, generatedReply: responseText });
  } catch (error) {
    console.error("Regenerate error:", error);
    res.status(500).json({ error: "Unable to regenerate draft." });
  }
});

app.post("/api/trigger-morning-digest", async (req, res) => {
  try {
    await processNewMessages();
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Unable to generate drafts." });
  }
});

app.post("/api/reply", async (req, res) => {

  console.log("Request received");

  try {

    const { message, keywords = "", tone = "professional", replyType = "medium", language = "english" } = req.body;

    console.log("User message:", message, "Keywords:", keywords, "Tone:", tone, "Reply Type:", replyType, "Language:", language);

    // Tone descriptions
    const toneDescriptions = {
      professional: "professional and formal",
      casual: "casual and friendly",
      friendly: "warm and friendly",
      recruiter: "enthusiastic like an aggressive recruiter with urgency and excitement"
    };

    // Reply length instructions
    const replyLengthInstructions = {
      short: "Keep the reply very brief and concise (2-3 sentences max).",
      medium: "Write a moderate length reply (2-3 paragraphs).",
      formal: "Write a detailed, formal reply with proper structure (3-4 paragraphs)."
    };

    // Language instruction
    const languageInstruction = language === "hinglish"
      ? "Reply in Hinglish (mix of Hindi and English words). Use common Hinglish phrases and Hindi words mixed with English."
      : "Reply in English.";

    const keywordsInstruction = keywords.trim()
      ? `Incorporate the following keywords or phrases naturally into the reply: ${keywords.trim()}`
      : "";

    const toneDesc = toneDescriptions[tone] || "professional and formal";
    const lengthInstr = replyLengthInstructions[replyType] || "Write a moderate length reply (2-3 paragraphs).";

    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash-lite",
    });

    const prompt = `
      Generate a ${toneDesc} reply for the following message:

      ${message}

      ${lengthInstr}
      ${languageInstruction}
      ${keywordsInstruction}

      Reply directly without any preamble or explanation.
    `;

    // Set response headers for streaming
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const result = await model.generateContentStream(prompt);

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();

  } catch (error) {
    console.error("FULL ERROR:", error);

    if (error instanceof GoogleGenerativeAIFetchError && error.status) {
      return res.status(error.status).json({
        error: error.message,
        details: error.errorDetails,
      });
    }

    res.status(500).json({
      error: error.message || "Internal server error",
    });
  }
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});