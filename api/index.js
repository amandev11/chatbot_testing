import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../backend/src/createApp.js";
import { createGeminiClient } from "../backend/src/gemini.js";
import { loadKnowledgeBase } from "../backend/src/rag.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  path.resolve(__dirname, "../backend/knowledge.json"),
  path.resolve(process.cwd(), "backend/knowledge.json"),
];
const knowledgePath = candidates.find((p) => fs.existsSync(p));

if (!knowledgePath) {
  throw new Error("Could not locate backend/knowledge.json");
}

const kbIndex = loadKnowledgeBase(knowledgePath);
const geminiClient = createGeminiClient();
const app = createApp({ kbIndex, geminiClient });

export default app;
