import { GoogleGenAI } from "@google/genai";

export function createGeminiClient({
  apiKey = process.env.GEMINI_API_KEY,
  model = process.env.GEMINI_MODEL || "gemini-3.8-flash",
  fallbackModel = process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite",
  timeoutMs = Number(process.env.GEMINI_TIMEOUT_MS) || 25_000,
} = {}) {
  const trimmedKey = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!trimmedKey || trimmedKey === "your_gemini_api_key_here") {
    return null;
  }

  const ai = new GoogleGenAI({
    apiKey: trimmedKey,
    httpOptions: { timeout: timeoutMs },
  });

  async function callModel(targetModel, { prompt, systemInstruction, previousInteractionId }) {
    const params = {
      model: targetModel,
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: {
        max_output_tokens: 600,
      },
    };

    if (previousInteractionId) {
      params.previous_interaction_id = previousInteractionId;
    }

    const interaction = await ai.interactions.create(params);
    const reply =
      typeof interaction?.output_text === "string"
        ? interaction.output_text.trim()
        : "";

    return {
      reply,
      interactionId: interaction?.id ?? null,
    };
  }

  return {
    model,
    fallbackModel,
    async generateReply({ prompt, systemInstruction, previousInteractionId }) {
      try {
        return await callModel(model, {
          prompt,
          systemInstruction,
          previousInteractionId,
        });
      } catch (err) {
        const shouldFallback =
          fallbackModel &&
          fallbackModel !== model &&
          (err?.status === 503 || err?.status === 429);

        if (!shouldFallback) {
          throw err;
        }

        // Retry with fallback model (omit previousInteractionId if switching models)
        return await callModel(fallbackModel, {
          prompt,
          systemInstruction,
        });
      }
    },
  };
}
