import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { buildModelPrompt, validateChatRequest } from "./guardrails.js";
import { formatRagContext } from "./rag.js";
import { buildSystemInstruction } from "./systemPrompt.js";

const DEFAULT_DEV_ORIGINS = [
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

class CorsForbiddenError extends Error {
  constructor(origin) {
    super(`Origin not allowed by CORS: ${origin}`);
    this.name = "CorsForbiddenError";
    this.status = 403;
  }
}

export function parseAllowedOrigins(rawOrigins, nodeEnv = process.env.NODE_ENV) {
  const configured =
    typeof rawOrigins === "string" && rawOrigins.trim().length > 0
      ? rawOrigins
          .split(",")
          .map((origin) => origin.trim().replace(/\/+$/, ""))
          .filter(Boolean)
      : [];

  const vercelOrigins = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .filter((host) => typeof host === "string" && host.trim().length > 0)
    .map((host) => `https://${host.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "")}`);

  const combined = [...new Set([...configured, ...vercelOrigins])];
  if (combined.length > 0) {
    return combined;
  }
  return nodeEnv === "production" ? [] : DEFAULT_DEV_ORIGINS;
}

export function createApp({
  kbIndex,
  geminiClient,
  allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS),
  rateLimitWindowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
  rateLimitMax = Number(process.env.RATE_LIMIT_MAX) || 20,
  maxMessageLength = Number(process.env.MAX_MESSAGE_LENGTH) || 1000,
  trustProxy = Number(process.env.TRUST_PROXY) || (process.env.VERCEL ? 1 : 0),
  brandName = process.env.BRAND_NAME || "Aman Rangani's Portfolio",
  allowNoOrigin = true,
} = {}) {
  if (!kbIndex) {
    throw new Error("kbIndex is required to create the Express app.");
  }

  const app = express();
  app.disable("x-powered-by");

  if (trustProxy > 0) {
    app.set("trust proxy", trustProxy);
  }

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  // Strict CORS protection against an explicit origin allowlist
  const allowedOriginSet = new Set(
    allowedOrigins.map((origin) => origin.trim().replace(/\/+$/, ""))
  );

  const corsMiddleware = cors({
    origin(origin, callback) {
      if (!origin) {
        if (allowNoOrigin) {
          return callback(null, true);
        }
        return callback(new CorsForbiddenError("missing"));
      }
      const normalized = origin.trim().replace(/\/+$/, "");
      if (allowedOriginSet.has(normalized)) {
        return callback(null, true);
      }
      return callback(new CorsForbiddenError(origin));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
    maxAge: 600,
  });

  app.use(corsMiddleware);

  // Strict JSON body limit — no large payloads or binary uploads
  app.use(
    express.json({
      limit: "8kb",
      strict: true,
      type: "application/json",
    })
  );

  // General API rate limiter
  const apiLimiter = rateLimit({
    windowMs: rateLimitWindowMs,
    limit: Math.max(rateLimitMax * 3, 60),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: "Too many requests from this IP. Please try again shortly.",
    },
  });

  // Strict IP rate limiter on the chat endpoint
  const chatLimiter = rateLimit({
    windowMs: rateLimitWindowMs,
    limit: rateLimitMax,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: "Rate limit exceeded for this IP address. Please wait before sending more messages.",
    },
  });

  app.use("/api", apiLimiter);

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      configured: Boolean(geminiClient),
      knowledgeEntries: kbIndex.size,
    });
  });

  const systemInstruction = buildSystemInstruction(brandName);

  app.post("/api/chat", chatLimiter, async (req, res, next) => {
    try {
      const validation = validateChatRequest(req, { maxMessageLength });
      if (!validation.ok) {
        return res.status(validation.status).json({ error: validation.error });
      }

      if (!geminiClient) {
        return res.status(503).json({
          error: "Chatbot service is not configured. Set GEMINI_API_KEY in backend/.env.",
        });
      }

      const matches = kbIndex.search(validation.message, { topK: 3 });
      const ragContext = formatRagContext(matches);
      const prompt = buildModelPrompt({
        message: validation.message,
        ragContext,
      });

      const result = await geminiClient.generateReply({
        prompt,
        systemInstruction,
        previousInteractionId: validation.previousInteractionId,
      });

      return res.json({
        reply: result.reply || "I could not generate a response right now. Please try again.",
        interactionId: result.interactionId,
        sources: matches.map((m) => ({
          id: m.id,
          title: m.title,
          category: m.category,
        })),
      });
    } catch (err) {
      return next(err);
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  // Centralized error handler — never leaks stack traces or secrets
  app.use((err, _req, res, _next) => {
    if (err instanceof CorsForbiddenError) {
      return res.status(403).json({ error: "Origin not allowed by CORS." });
    }
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ error: "Request payload too large. Plain text under 8KB only." });
    }
    if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
    if (err?.status === 429) {
      return res.status(429).json({
        error: "Upstream AI rate limit reached. Please wait a moment and try again.",
      });
    }
    if (err?.status === 503) {
      return res.status(503).json({
        error: "The AI model is temporarily busy due to high demand. Please try again in a moment.",
      });
    }

    console.error("[chat-backend] Error:", err?.message || "Unknown error");
    return res.status(500).json({
      error: "An unexpected error occurred while processing your message.",
    });
  });

  return app;
}
