import fs from "node:fs";

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "can", "could",
  "do", "does", "for", "from", "had", "has", "have", "he", "her", "here",
  "him", "his", "how", "i", "if", "in", "into", "is", "it", "its", "just",
  "me", "more", "my", "no", "not", "of", "on", "or", "our", "out", "she",
  "should", "so", "some", "such", "than", "that", "the", "their", "them",
  "then", "there", "these", "they", "this", "to", "up", "us", "was", "we",
  "were", "what", "when", "where", "which", "who", "why", "will", "with",
  "would", "you", "your"
]);

/**
 * Lightweight suffix normalization so inflected forms (e.g. "refunds", "pricing")
 * match root concepts reliably without heavy NLP dependencies.
 */
function normalizeToken(token) {
  if (token.length <= 3) return token;
  if (token.endsWith("ies") && token.length > 4) {
    return token.slice(0, -3) + "y";
  }
  if (token.endsWith("ing") && token.length > 5) {
    return token.slice(0, -3);
  }
  if (token.endsWith("ed") && token.length > 4) {
    return token.slice(0, -2);
  }
  if (token.endsWith("es") && token.length > 4) {
    return token.slice(0, -2);
  }
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 3) {
    return token.slice(0, -1);
  }
  return token;
}

export function tokenize(text) {
  if (typeof text !== "string" || !text.trim()) return [];
  const rawTokens = text
    .normalize("NFKC")
    .toLowerCase()
    .match(/[a-z0-9]+/g);

  if (!rawTokens) return [];

  const tokens = [];
  for (const raw of rawTokens) {
    if (raw.length < 2 || STOP_WORDS.has(raw)) continue;
    tokens.push(normalizeToken(raw));
  }
  return tokens;
}

function buildTermFrequencies(tokens) {
  const tf = new Map();
  for (const token of tokens) {
    tf.set(token, (tf.get(token) || 0) + 1);
  }
  return tf;
}

export class KnowledgeBaseIndex {
  constructor(entries = []) {
    if (!Array.isArray(entries)) {
      throw new TypeError("Knowledge base must be an array of entries.");
    }

    this.docs = entries.map((entry, idx) => {
      if (!entry || typeof entry !== "object") {
        throw new TypeError(`Invalid knowledge entry at index ${idx}.`);
      }
      const id = String(entry.id ?? `doc-${idx + 1}`);
      const title = String(entry.title ?? "");
      const category = String(entry.category ?? "");
      const tags = Array.isArray(entry.tags) ? entry.tags.map(String) : [];
      const content = String(entry.content ?? "");

      const titleTokens = tokenize(title);
      const tagTokens = tokenize(tags.join(" "));
      const categoryTokens = tokenize(category);
      const contentTokens = tokenize(content);

      const combinedTokens = [
        ...titleTokens,
        ...tagTokens,
        ...categoryTokens,
        ...contentTokens,
      ];

      return {
        id,
        title,
        category,
        tags,
        content,
        lowerSearchText: `${title} ${tags.join(" ")} ${category} ${content}`.toLowerCase(),
        titleTf: buildTermFrequencies(titleTokens),
        tagTf: buildTermFrequencies(tagTokens),
        categoryTf: buildTermFrequencies(categoryTokens),
        contentTf: buildTermFrequencies(contentTokens),
        contentLength: contentTokens.length || 1,
        uniqueTerms: new Set(combinedTokens),
      };
    });

    const totalDocs = this.docs.length || 1;
    const totalContentLen = this.docs.reduce((sum, d) => sum + d.contentLength, 0);
    this.avgDocLength = totalContentLen / totalDocs;

    this.df = new Map();
    for (const doc of this.docs) {
      for (const term of doc.uniqueTerms) {
        this.df.set(term, (this.df.get(term) || 0) + 1);
      }
    }
  }

  get size() {
    return this.docs.length;
  }

  idf(term) {
    const n = this.docs.length;
    const docFreq = this.df.get(term) || 0;
    return Math.log(1 + (n - docFreq + 0.5) / (docFreq + 0.5));
  }

  /**
   * BM25 + weighted metadata (title/tags/category) retrieval over knowledge.json.
   */
  search(query, { topK = 3, minScore = 0.25 } = {}) {
    const queryTokens = tokenize(query);
    if (queryTokens.length === 0 || this.docs.length === 0) {
      return [];
    }

    const uniqueQueryTerms = [...new Set(queryTokens)];
    const k1 = 1.5;
    const b = 0.75;
    const normalizedQuery = query.trim().toLowerCase();

    const scored = [];
    for (const doc of this.docs) {
      let score = 0;

      for (const term of uniqueQueryTerms) {
        const termIdf = this.idf(term);

        // BM25 score on main content body
        const tf = doc.contentTf.get(term) || 0;
        if (tf > 0) {
          const denom = tf + k1 * (1 - b + b * (doc.contentLength / this.avgDocLength));
          score += termIdf * ((tf * (k1 + 1)) / denom);
        }

        // Field boosts for structured metadata
        if (doc.titleTf.has(term)) {
          score += termIdf * 2.2;
        }
        if (doc.tagTf.has(term)) {
          score += termIdf * 1.8;
        }
        if (doc.categoryTf.has(term)) {
          score += termIdf * 1.1;
        }
      }

      // Bonus for multi-word phrase substring match
      if (normalizedQuery.length >= 4 && doc.lowerSearchText.includes(normalizedQuery)) {
        score += 1.5;
      }

      if (score >= minScore) {
        scored.push({
          id: doc.id,
          title: doc.title,
          category: doc.category,
          tags: doc.tags,
          content: doc.content,
          score: Number(score.toFixed(4)),
        });
      }
    }

    scored.sort((a, bScore) => bScore.score - a.score);
    return scored.slice(0, topK);
  }
}

export function loadKnowledgeBase(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = JSON.parse(raw);
  return new KnowledgeBaseIndex(parsed);
}

function sanitizeDelimiterTags(text) {
  return String(text).replace(/<\/?knowledge_base_context>/gi, "[redacted-tag]");
}

export function formatRagContext(matches) {
  if (!Array.isArray(matches) || matches.length === 0) {
    return "No matching entries were found in the local knowledge base.";
  }

  return matches
    .map(
      (entry, i) =>
        `[${i + 1}] Title: ${sanitizeDelimiterTags(entry.title)} (Category: ${sanitizeDelimiterTags(entry.category || "General")}, ID: ${sanitizeDelimiterTags(entry.id)})\n${sanitizeDelimiterTags(entry.content)}`
    )
    .join("\n\n");
}
