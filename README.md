# Aman Rangani Portfolio + Gemini RAG Chatbot

Aman Rangani's personal portfolio website (`index.html`) paired with a secure Gemini RAG AI chatbot (`backend/` + `api/index.js` + `widget/widget.js`), ready to deploy on **Vercel** or **GitHub Pages**.

## Structure

```text
.
├── .gitignore
├── README.md
├── index.html                 # Portfolio website (auto-uses /api/chat on Vercel, localhost:3000 locally)
├── package.json               # Root dependencies & scripts for Vercel / Node
├── vercel.json                # Routes /api/* to Vercel serverless Express entrypoint
├── api/
│   └── index.js               # Vercel serverless adapter wrapping backend/src/createApp.js
├── widget/
│   └── widget.js              # Standalone Shadow DOM, zero-innerHTML XSS-safe chat widget
└── backend/
    ├── .env.example
    ├── knowledge.json         # Portfolio knowledge base (CampusOS, LuxMusic, Anushka Dubey, Quiza, GramIQ, Contact)
    ├── package.json
    ├── src/
    │   ├── createApp.js       # Express app: Helmet, CORS allowlist, IP rate limiting, plain-text validation
    │   ├── gemini.js          # @google/genai SDK client with timeout & automatic fallback model
    │   ├── guardrails.js      # Plain-text-only input validation (no uploads) & untrusted prompt delimiters
    │   ├── rag.js             # Local BM25 RAG search over knowledge.json
    │   ├── server.js          # Local HTTP server entrypoint
    │   └── systemPrompt.js    # Strict anti-competitor-praise & anti-prompt-injection rules
    └── test/
        ├── app.test.js
        └── rag.test.js
```

---

## Option 1: Deploy Full Stack in One Click on Vercel (Recommended)

Vercel hosts **both** `index.html` and the `/api/chat` Express serverless backend from this single repository:

1. Go to [vercel.com/new](https://vercel.com/new) and import `amandev11/chatbot_testing`.
2. In **Environment Variables**, add:
   - `GEMINI_API_KEY` = your Gemini API key (never commit it to Git)
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite`
   - `GEMINI_FALLBACK_MODEL` = `gemini-3.1-flash-lite`
3. Click **Deploy**. Your portfolio and `/api/chat` backend go live on the same origin automatically.

---

## Option 2: Host Frontend on GitHub Pages + Backend on Vercel

GitHub Pages only serves static HTML/JS and cannot store secret environment variables. To use GitHub Pages:

1. Deploy this repository to **Vercel** first (Option 1) so your `/api/chat` endpoint is live (e.g. `https://chatbot-testing.vercel.app/api/chat`).
2. In Vercel **Environment Variables**, set:
   - `ALLOWED_ORIGINS=https://amandev11.github.io`
3. In `index.html`, update `apiUrl` to your Vercel URL (`"https://chatbot-testing.vercel.app/api/chat"`).
4. In GitHub **Settings -> Pages**, deploy from `main` branch (`/` root).

---

## Run Locally

### 1. Start the Secure Backend

```bash
cd backend
npm install
cp .env.example .env
```

Set `GEMINI_API_KEY` in `backend/.env` (from [Google AI Studio](https://aistudio.google.com/apikey)), then start:

```bash
npm start
```

### 2. Serve the Portfolio Website

In a second terminal from the repository root:

```bash
npx serve . -l 4173
```

Open `http://localhost:4173` and click the chat bubble in the bottom-right corner.

## Tests

```bash
npm test
```
