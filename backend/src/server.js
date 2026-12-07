import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./createApp.js";
import { createGeminiClient } from "./gemini.js";
import { loadKnowledgeBase } from "./rag.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const knowledgePath = path.resolve(__dirname, "../knowledge.json");

const kbIndex = loadKnowledgeBase(knowledgePath);
const geminiClient = createGeminiClient();

if (!geminiClient) {
  console.warn(
    "[chat-backend] Warning: GEMINI_API_KEY is missing or placeholder. Set it in backend/.env to enable live Gemini responses."
  );
}

const port = Number(process.env.PORT) || 3000;
const app = createApp({ kbIndex, geminiClient });

app.listen(port, () => {
  console.log(
    `[chat-backend] Listening on http://localhost:${port} (KB entries: ${kbIndex.size}, Gemini configured: ${Boolean(geminiClient)})`
  );
});
