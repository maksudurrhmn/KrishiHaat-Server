import { gemini, GEMINI_MODEL } from "../../config/gemini.js";
import { groq, GROQ_MODEL } from "../../config/groq.js";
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

const GEMINI_TIMEOUT_MS = 45000;

const buildPrompt = (input: AIQuestionInput) => {
  const context = [
    input.district ? `District: ${input.district}` : "",
    input.season ? `Season: ${input.season}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `${context ? `${context}\n\n` : ""}Question: ${input.question}`;
};

type GeminiErrorLike = Error & { status?: number; code?: string; cause?: unknown };

const getStatus = (error: unknown) => {
  const e = error as GeminiErrorLike | undefined;
  if (typeof e?.status === "number") return e.status;
  const nested = (e?.cause as GeminiErrorLike | undefined)?.status;
  return typeof nested === "number" ? nested : undefined;
};

const getCode = (error: unknown) => {
  const e = error as GeminiErrorLike | undefined;
  const code = e?.code ?? (e?.cause as GeminiErrorLike | undefined)?.code;
  return typeof code === "string" ? code.toUpperCase() : "";
};

const isAbortError = (error: unknown) =>
  (error as Error)?.name === "AbortError" || getCode(error) === "ABORT_ERR";

const isTimeout = (error: unknown) => {
  const name = (error as Error)?.name;
  const code = getCode(error);
  const msg = String((error as Error)?.message ?? "").toLowerCase();
  return (
    name === "TimeoutError" ||
    ["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_BODY_TIMEOUT"].includes(code) ||
    msg.includes("timed out") ||
    msg.includes("timeout")
  );
};

const isConnectionFailure = (error: unknown) => {
  const code = getCode(error);
  const msg = String((error as Error)?.message ?? "").toLowerCase();
  return (
    ["ECONNRESET", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_SOCKET", "FETCH_FAILED"].includes(code) ||
    msg.includes("fetch failed") ||
    msg.includes("network") ||
    msg.includes("connection")
  );
};

const shouldFallback = (error: unknown, signal?: AbortSignal) => {
  if (signal?.aborted) return false; // genuine client cancellation only
  if (isAbortError(error)) return true; // provider timeout/abort before first content
  const status = getStatus(error);
  if (status === 429) return true; // quota/rate limit
  if (typeof status === "number" && status >= 500) return true; // 503 + temporary 5xx
  return isTimeout(error) || isConnectionFailure(error);
};

// Gemini is tried once; eligible temporary failures fall back to Groq immediately.

const logProvider = (provider: "gemini" | "groq", mode: "json" | "stream") => {
  console.log(`AI provider: ${provider} (${mode})`);
};

const logFallback = (from: "gemini", to: "groq", mode: "json" | "stream", error: unknown) => {
  const status = getStatus(error);
  const name = (error as Error)?.name ?? typeof error;
  console.warn(
    `AI fallback: ${from} -> ${to} (${mode}) status=${status ?? "n/a"} name=${name}`,
  );
};

async function askGroq(input: AIQuestionInput, signal?: AbortSignal) {
  const completion = await groq.chat.completions.create(
    {
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: SYSTEM_INSTRUCTION.trim() },
        { role: "user", content: buildPrompt(input) },
      ],
      max_tokens: 1024,
    },
    { signal, timeout: 45000 },
  );

  const answer = completion.choices[0]?.message?.content?.trim();
  if (!answer) throw new Error("Groq returned an empty response.");
  return answer;
}

async function* askGroqStream(input: AIQuestionInput, signal?: AbortSignal): AsyncGenerator<string> {
  const stream = await groq.chat.completions.create(
    {
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: SYSTEM_INSTRUCTION.trim() },
        { role: "user", content: buildPrompt(input) },
      ],
      max_tokens: 1024,
      stream: true,
    },
    { signal, timeout: 45000 },
  );

  for await (const chunk of stream) {
    if (signal?.aborted) return;
    const text = chunk.choices[0]?.delta?.content;
    if (text) yield text;
  }
}

export const askAI = async (input: AIQuestionInput, signal?: AbortSignal) => {
  const prompt = buildPrompt(input);

  try {
    logProvider("gemini", "json");
    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        maxOutputTokens: 1024,
        abortSignal: signal,
        httpOptions: { timeout: GEMINI_TIMEOUT_MS },
      },
    });
    const answer = response?.text?.trim();
    if (!answer) throw new Error("Gemini returned an empty response.");
    return answer;
  } catch (error) {
    if (signal?.aborted || !shouldFallback(error, signal)) throw error;
    logFallback("gemini", "groq", "json", error);
    logProvider("groq", "json");
    return askGroq(input, signal);
  }
};

export async function* askAIStream(
  input: AIQuestionInput,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const prompt = buildPrompt(input);
  let emitted = false;

  try {
    logProvider("gemini", "stream");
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
    // Never restart on a different provider after partial output.
    if (emitted || signal?.aborted || !shouldFallback(error, signal)) throw error;
    logFallback("gemini", "groq", "stream", error);
  }

  logProvider("groq", "stream");
  for await (const text of askGroqStream(input, signal)) {
    yield text;
  }
}
