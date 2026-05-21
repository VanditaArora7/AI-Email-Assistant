const { google } = require("googleapis");

function decodeBase64Url(encoded) {
  const data = encoded.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(data, "base64").toString("utf-8");
}

function extractHeader(headers, name) {
  const header = headers.find((h) => h.name.toLowerCase() === name.toLowerCase());
  return header ? header.value : "";
}

function extractBody(payload) {
  if (!payload) return "";

  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  if (payload.parts && Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      const body = extractBody(part);
      if (body) return body;
    }
  }

  return "";
}

function createGmailClient() {
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    console.warn("Gmail connector is not configured. Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, and GMAIL_REFRESH_TOKEN.");
    return null;
  }

  const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oAuth2Client.setCredentials({ refresh_token: refreshToken });
  return google.gmail({ version: "v1", auth: oAuth2Client });
}

function shouldSkipEmail(from, subject) {
  const fromLower = from.toLowerCase();
  const subjectLower = subject.toLowerCase();

  // Skip no-reply / do-not-reply senders
  const noReplyPatterns = [
    "noreply", "no-reply", "no_reply",
    "donotreply", "do-not-reply", "do_not_reply",
    "mailer-daemon", "postmaster",
    "notifications@", "notification@",
    "alert@", "alerts@",
    "news@", "newsletter@",
  ];

  if (noReplyPatterns.some((pattern) => fromLower.includes(pattern))) {
    console.log(`Skipping no-reply email from: ${from}`);
    return true;
  }

  // Skip order/shipping/tracking/delivery related emails
  const skipSubjectPatterns = [
    "order confirm", "order update", "order deliver", "order ship",
    "order placed", "order cancel", "order return",
    "your order", "your shipment", "your delivery", "your package",
    "tracking number", "tracking update", "track your",
    "shipped", "dispatched", "out for delivery", "delivered",
    "shipment update", "shipment confirm",
    "delivery update", "delivery confirm", "delivery attempt",
    "package arrived", "package delivered",
    "otp", "verification code", "verify your",
    "password reset", "reset your password",
    "login alert", "sign-in",
    "invoice", "receipt", "payment confirm", "payment received",
    "subscription", "unsubscribe",
  ];

  if (skipSubjectPatterns.some((pattern) => subjectLower.includes(pattern))) {
    console.log(`Skipping automated email: "${subject}"`);
    return true;
  }

  return false;
}

async function fetchUnreadEmails() {
  const gmail = createGmailClient();
  if (!gmail) {
    return [];
  }

  const listResponse = await gmail.users.messages.list({
    userId: "me",
    q: "is:unread newer_than:1d",
    maxResults: 20,
  });

  const messages = listResponse.data.messages || [];
  const emailItems = [];

  for (const message of messages) {
    try {
      const msgResponse = await gmail.users.messages.get({
        userId: "me",
        id: message.id,
        format: "full",
      });

      const msg = msgResponse.data;
      const headers = msg.payload?.headers || [];
      const from = extractHeader(headers, "From");
      const subject = extractHeader(headers, "Subject") || "(No subject)";
      const body = extractBody(msg.payload) || msg.snippet || "";

      // Skip no-reply senders and automated/transactional emails
      if (shouldSkipEmail(from, subject)) {
        continue;
      }

      const messageIdHeader = extractHeader(headers, "Message-ID");
      const referencesHeader = extractHeader(headers, "References");

      emailItems.push({
        id: `email-${msg.id}`,
        originalMessageId: msg.id,
        threadId: msg.threadId,
        messageIdHeader,
        referencesHeader,
        source: "Email",
        sender: from,
        subject,
        preview: body.slice(0, 120),
        body,
        internalDate: parseInt(msg.internalDate, 10) || 0,
      });
    } catch (error) {
      console.error("Failed to fetch Gmail message", message.id, error);
    }
  }

  // Sort by newest first (highest internalDate = most recent)
  emailItems.sort((a, b) => b.internalDate - a.internalDate);

  return emailItems;
}

async function sendEmailReply(draft) {
  const gmail = createGmailClient();
  if (!gmail) throw new Error("Gmail client not configured");

  const to = draft.sender;
  const subject = draft.subject.startsWith("Re:") ? draft.subject : `Re: ${draft.subject}`;

  const lines = [];
  lines.push(`To: ${to}`);
  lines.push(`Subject: ${subject}`);
  
  if (draft.messageIdHeader) {
    lines.push(`In-Reply-To: ${draft.messageIdHeader}`);
    const refs = draft.referencesHeader ? `${draft.referencesHeader} ${draft.messageIdHeader}` : draft.messageIdHeader;
    lines.push(`References: ${refs}`);
  }
  
  lines.push("Content-Type: text/plain; charset=utf-8");
  lines.push("");
  lines.push(draft.generatedReply);

  const rawMessage = lines.join("\r\n");
  const encodedMessage = Buffer.from(rawMessage)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const requestBody = {
    raw: encodedMessage,
  };
  
  if (draft.threadId) {
    requestBody.threadId = draft.threadId;
  }

  const res = await gmail.users.messages.send({
    userId: "me",
    requestBody,
  });

  return res.data;
}

module.exports = { fetchUnreadEmails, sendEmailReply };
