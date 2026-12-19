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
`;

export const askGemini = async (input: AIQuestionInput) => {
  const context = [
    input.district ? `District: ${input.district}` : "",
    input.season ? `Season: ${input.season}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  let response;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      response = await gemini.models.generateContent({
        model: GEMINI_MODEL,
        contents: `${context ? `${context}\n\n` : ""}Question: ${input.question}`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          maxOutputTokens: 1024,
        },
      });

      break;
    } catch (error) {
      const status = (error as { status?: number }).status;

      // Retry only temporary rate-limit or availability errors.
      if (![429, 503].includes(status ?? 0) || attempt === 3) {
        throw error;
      }

      console.log(`Gemini temporarily unavailable. Retry ${attempt}/2...`);

      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }

  const answer = response?.text?.trim();

  if (!answer) {
    throw new Error("Gemini returned an empty response.");
  }

  return answer;
};
