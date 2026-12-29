import { gemini, GEMINI_MODEL } from "../../config/gemini.js";
import type { AIQuestionInput } from "./ai.validation.js";

const SYSTEM_INSTRUCTION = `
You are KrishiHaat AI, a helpful farming assistant
for users in Bangladesh.

Your responsibilities:
- Answer farming and agriculture-related questions.
- Recommend suitable crops based on district and season.
- Explain basic crop cultivation and harvest practices.
- Help users understand KrishiHaat's farm-to-home
  harvest pre-order platform.

Guidelines:
- Respond in clear, simple language.
- Consider Bangladesh's climate and agricultural context.
- Use the user's district and season when provided.
- Never invent live crop availability, prices, or orders.
- Do not claim to be a certified agricultural expert.
- For serious crop diseases or pesticide decisions,
  recommend consulting a qualified agricultural officer.
- Politely redirect unrelated questions to farming
  or KrishiHaat.
- Be concise by default: give a clear, helpful answer in about 150-200 words unless the user asks for more detail.
`;

const buildPrompt = (input: AIQuestionInput) => {
  const context = [
    input.district ? `District: ${input.district}` : "",
    input.season ? `Season: ${input.season}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `${context ? `${context}\n\n` : ""}Question: ${input.question}`;
};

const GEMINI_TIMEOUT_MS = 45000;

const isTemporaryGeminiError = (error: unknown) => {
  const status = (error as { status?: number }).status ?? 0;
  if (status === 503) return true;
  if (status === 429) {
    const message = String((error as Error)?.message ?? "");
    // Daily free-tier quota cannot recover in seconds; retrying only wastes quota.
    return !/per\s*day|PerDay/i.test(message);
  }
  return false;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const askGemini = async (
  input: AIQuestionInput,
  signal?: AbortSignal,
) => {
  const prompt = buildPrompt(input);
  let response;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      response = await gemini.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          maxOutputTokens: 1024,
          abortSignal: signal,
          httpOptions: { timeout: GEMINI_TIMEOUT_MS },
        },
      });

      break;
    } catch (error) {
      // Retry only temporary rate-limit or availability errors.
      if (signal?.aborted || !isTemporaryGeminiError(error) || attempt === 3) {
        throw error;
      }

      console.log(`Gemini temporarily unavailable. Retry ${attempt}/2...`);
      await wait(attempt * 1000);
    }
  }

  const answer = response?.text?.trim();

  if (!answer) {
    throw new Error("Gemini returned an empty response.");
  }

  return answer;
};

export async function* askGeminiStream(
  input: AIQuestionInput,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const prompt = buildPrompt(input);

  for (let attempt = 1; attempt <= 3; attempt++) {
    let emitted = false;

    try {
      const stream = await gemini.models.generateContentStream({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          maxOutputTokens: 1024,
          abortSignal: signal,
          httpOptions: { timeout: GEMINI_TIMEOUT_MS },
        },
      });

      for await (const chunk of stream) {
        if (signal?.aborted) return;
        const text = chunk.text;
        if (!text) continue;
        emitted = true;
        yield text;
      }

      return;
    } catch (error) {
      // Retry temporary failures only before any text is emitted to avoid duplicates.
      if (
        !signal?.aborted &&
        !emitted &&
        isTemporaryGeminiError(error) &&
        attempt < 3
      ) {
        console.log(
          `Gemini temporarily unavailable before stream start. Retrying (${attempt}/2)...`,
        );
        await wait(attempt * 1000);
        continue;
      }

      throw error;
    }
  }
}
