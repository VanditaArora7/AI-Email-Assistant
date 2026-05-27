# 🤖 AI Email & Reply Assistant

An intelligent, self-hosted system that monitors incoming emails, generates high-quality context-aware replies using Google's Gemini AI, and offers a premium web-based dashboard to review, edit, regenerate, and send responses.

Built with a modern **Node.js/Express backend** and a glassmorphic **Vite + React frontend**, this tool streamlines your email workflow with fine-grained control over tone, length, language, and custom keywords.

---

## ✨ Key Features

- **📬 Automated Email Monitoring**: Polls your Gmail inbox at configurable intervals to detect incoming messages requiring replies.
- **🧠 Gemini AI Powered Drafts**: Automatically generates response drafts based on email context.
- **🎛️ Dynamic Regeneration Options**: Tweak settings for individual emails to regenerate drafts:
  - **Tones**: Professional, Casual, Friendly, or Recruiter
  - **Lengths**: Short (2-3 sentences), Medium (2-3 paragraphs), or Formal (3-4 paragraphs)
  - **Languages**: English or Hinglish (Hindi-English mix)
  - **Keywords**: Seamlessly inject must-have phrases or details into the reply
- **✍️ Inline Editing**: Edit draft text manually directly in the dashboard before sending.
- **✨ Premium UI Overhaul**: Features a sleek dark-themed, glassmorphic UI, responsive layouts, dynamic animations, mesh gradient backgrounds, and mobile-friendly tab navigation.
- **🔒 Secure OAuth2 Flow**: Simple CLI tool to authenticate with Gmail APIs and generate secure refresh tokens.

---

## 🏗️ Architecture & Stack

### Backend (`/server`)
- **Runtime**: Node.js & Express
- **API Integrations**: 
  - `googleapis` (Gmail API client)
  - `@google/generative-ai` (Gemini SDK for `gemini-2.5-flash-lite` inference)
- **Database**: Local JSON storage (`pendingReplies.json`) to track current drafts

### Frontend (`/client`)
- **Framework**: Vite + React
- **Icons**: Lucide React
- **Design System**: Customized vanilla CSS variables, animations, glassmorphism filters, and flex/grid responsive components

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
PORT=5000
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
The server will run on `http://localhost:5000` (or `PORT`) and begin polling for emails automatically.

### 2. Start the Frontend Dev Server
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173` to access the dashboard.

---

## 📂 Project Structure

```
├── client/
│   ├── src/
│   │   ├── App.jsx        # Main Dashboard logic, filter UI, and state management
│   │   ├── App.css        # Premium Glassmorphic / Mesh Gradient stylesheet
│   │   └── main.jsx
│   ├── index.html
│   └── package.json
├── server/
│   ├── index.js           # Express App, polling mechanism, and API endpoints
│   ├── emailConnector.js  # Gmail API service helper
│   ├── getAuthToken.js    # OAuth2 helper utility
│   └── package.json
└── README.md              # Project documentation
```
