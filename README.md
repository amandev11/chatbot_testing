# Aman Rangani Portfolio + Gemini RAG Chatbot

Aman Rangani's personal portfolio website (`index.html`) paired with a secure Gemini RAG AI chatbot (`backend/` + `widget/widget.js`).

## Structure

```text
.
├── .gitignore
├── README.md
├── index.html                 # Portfolio website with dark-themed chatbot embedded via GitHub CDN
├── widget/
│   └── widget.js              # Standalone Shadow DOM, zero-innerHTML XSS-safe chat widget
└── backend/
    ├── .env.example
    ├── knowledge.json         # Portfolio knowledge base (CampusOS, LuxMusic, Anushka Dubey, Quiza, GramIQ, Contact)
    ├── package.json
    ├── src/
    │   ├── app.js             # Express app: Helmet, CORS allowlist, IP rate limiting, plain-text validation
    │   ├── gemini.js          # @google/genai SDK client with timeout & automatic fallback model
    │   ├── guardrails.js      # Plain-text-only input validation (no uploads) & untrusted prompt delimiters
    │   ├── rag.js             # Local BM25 RAG search over knowledge.json
    │   ├── server.js          # HTTP server entrypoint
    │   └── systemPrompt.js    # Strict anti-competitor-praise & anti-prompt-injection rules
    └── test/
        ├── app.test.js
        └── rag.test.js
```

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

## Deploying Live (GitHub Pages + Backend Host)

1. **Frontend**: Enable **GitHub Pages** on this repository (`main` branch, `/` root) or deploy to Vercel/Netlify.
2. **Backend**: Deploy `backend/` to Render, Railway, or Fly.io with `GEMINI_API_KEY` and `ALLOWED_ORIGINS=https://amandev11.github.io` (or your custom domain).
3. **Connect**: Update `data-api-url` in `index.html` from `http://localhost:3000/api/chat` to your deployed `https://.../api/chat` endpoint.

## Tests

```bash
cd backend
npm test
```
