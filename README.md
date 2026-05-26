# 🤖 AI Reply Assistant

<div align="center">
  <img src="docs/social-preview.png" alt="AI Reply Assistant Banner" width="100%" />
</div>

<div align="center">
  
  [![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev)
  [![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
  [![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
  [![Gemini](https://img.shields.io/badge/Gemini_AI-8E75C2?style=for-the-badge&logo=google-gemini&logoColor=white)](https://ai.google.dev)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

</div>

---

An intelligent, self-hosted system that monitors incoming emails, generates high-quality context-aware replies using Google's Gemini AI, and offers a premium, developer-oriented web dashboard to review, edit, regenerate, and dispatch responses.

Built with a modern **Node.js/Express backend** and a beautiful glassmorphic **Vite + React frontend**, this tool streamlines email workflows with fine-grained control over tone, length, language, and custom keywords.

---

## ✨ Features

- **📬 Automated Email Monitoring**: Polls your Gmail inbox at configurable intervals to detect incoming messages requiring replies.
- **🧠 Gemini AI Powered Drafts**: Automatically generates response drafts based on email context.
- **🎛️ Dynamic Regeneration Options**: Tweak settings for individual emails to regenerate drafts:
  - **Tones**: Professional, Casual, Friendly, Recruiter, Technical (Engineer), Decline Recruiter, Bug Clarification, or PR Feedback.
  - **Lengths**: Short (2-3 sentences), Medium (2-3 paragraphs), or Formal (3-4 paragraphs).
  - **Languages**: English or Hinglish (Hindi-English mix).
  - **Keywords**: Seamlessly inject must-have phrases or details into the reply.
- **✍️ Inline Editing**: Edit draft text manually directly in the dashboard before sending.
- **✨ Premium UI Overhaul**: Features a sleek dark-themed, glassmorphic UI, responsive layouts, dynamic animations, mesh gradient backgrounds, and mobile-friendly tab navigation.
- **🔒 Secure OAuth2 Flow**: Simple CLI tool to authenticate with Gmail APIs and generate secure refresh tokens.

---

## 🏗️ Architecture & Data Flow

The diagram below outlines the communication between the user's React frontend, the Express API backend, the Gmail integration, and Google AI Studio:

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer (Vandita Arora)
    participant UI as Vite+React Frontend
    participant Server as Express Backend
    participant DB as local DB (pendingReplies.json)
    participant Gemini as Gemini API (2.5-flash-lite)
    participant Gmail as Gmail API

    loop Every 2 Minutes
        Server->>Gmail: Poll for unread messages
        Gmail-->>Server: Return raw unread emails
        Note over Server: Filters new email IDs
        Server->>Gemini: Generate initial draft response
        Gemini-->>Server: Return draft text
        Server->>DB: Save metadata & generated drafts
    end

    Dev->>UI: Open developer dashboard
    UI->>Server: Request pending replies list
    Server->>DB: Read drafts
    DB-->>Server: return list
    Server-->>UI: Send JSON list of drafts
    
    rect rgb(30, 30, 45)
        note right of UI: Developer Sandbox
        Dev->>UI: Select Developer Template (e.g. Decline Recruiter)
        Dev->>UI: Tweak settings (e.g. Technical tone, short length)
        UI->>Server: Trigger draft regeneration
        Server->>Gemini: Request context-aware generation with custom rules
        Gemini-->>Server: Return updated text
        Server->>DB: Save updated draft
        Server-->>UI: Send updated draft response
    end

    Dev->>UI: Click "Send" (Approve Draft)
    UI->>Server: POST /api/pending-replies/:id/decision (approve: true)
    Server->>Gmail: Dispatch email reply
    Server->>DB: Remove from pending drafts list
    Server-->>UI: Success Notification
```

---

## 📂 Project Structure

```
├── client/
│   ├── src/
│   │   ├── assets/
│   │   │   ├── dev_avatar.png  # Personalized software developer avatar
│   │   │   └── hero.png        # Logo / Dashboard graphic assets
│   │   ├── App.jsx             # Main Dashboard UI & settings toggles
│   │   ├── App.css             # Glassmorphic UI & sidebar responsive stylesheet
│   │   └── main.jsx
│   ├── index.html
│   └── package.json
├── server/
│   ├── index.js                # Express App, polling mechanism, and API endpoints
│   ├── emailConnector.js       # Gmail API service helper
│   ├── getAuthToken.js         # OAuth2 helper utility
│   ├── pendingReplies.json     # Local database of drafts awaiting review
│   └── package.json
├── docs/
│   └── social-preview.png      # GitHub Social preview card image
└── README.md                   # Project documentation
```

---

## 🚀 Getting Started

### 📋 Prerequisites
- **Node.js** (v18+)
- A **Google Cloud Project** with the Gmail API enabled
- A **Gemini API Key** (from Google AI Studio)

---

### 🔧 Configuration

#### 1. Setup Gmail API Credentials
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project, enable the **Gmail API**, and configure the **OAuth consent screen** (adds yourself as a test user).
3. Create **OAuth Client ID** credentials (Application type: *Web application*).
4. Add `http://localhost:3000/oauth2callback` as an **Authorized redirect URI**.
5. Download the credentials JSON and note the `Client ID` and `Client Secret`.

#### 2. Server Environment Variables (`server/.env`)
Create a `.env` file in the `server` directory:

```env
PORT=5001
GMAIL_CLIENT_ID=your_oauth_client_id
GMAIL_CLIENT_SECRET=your_oauth_client_secret
GMAIL_REFRESH_TOKEN=your_oauth_refresh_token (Generated in Step 3)
GEMINI_API_KEY=your_gemini_api_key
```

#### 3. Obtain your Gmail Refresh Token
Run the built-in helper utility inside the `/server` directory:
```bash
cd server
npm install
node getAuthToken.js
```
Follow the login link printed in the terminal, complete the OAuth flow, and it will output the `GMAIL_REFRESH_TOKEN` to paste directly into your `server/.env` file.

---

## 🏃 Running the Application

### 1. Start the Backend Server
```bash
cd server
node index.js
```
The server will run on `http://localhost:5001` (or `PORT`) and begin polling for emails automatically.

### 2. Start the Frontend Dev Server
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173` to access the dashboard.

---

## 📡 API Reference

### 1. Generate Streamed Reply
- **Endpoint**: `POST /api/reply`
- **Payload**:
  ```json
  {
    "message": "String",
    "keywords": "String (comma-separated, optional)",
    "tone": "professional | casual | friendly | recruiter | engineer | decline_recruiter | bug_clarification | pr_review",
    "replyType": "short | medium | formal",
    "language": "english | hinglish"
  }
  ```
- **Response**: `text/event-stream` returning JSON chunks like `{"chunk":"..."}`.

### 2. Get Pending Drafts
- **Endpoint**: `GET /api/pending-replies`
- **Response**: List of pending email drafts awaiting developer approval.

### 3. Submit Decision
- **Endpoint**: `POST /api/pending-replies/:id/decision`
- **Payload**:
  ```json
  {
    "approve": true,
    "editedReply": "String (optional)"
  }
  ```
- **Action**: Sends reply through Gmail API on approval or logs it as kept on dismissal.
