import Groq from "groq-sdk";
import { env } from "./env.js";

export const groq = new Groq({
  apiKey: env.GROQ_API_KEY,
  timeout: 45000,
  maxRetries: 0,
});

export const GROQ_MODEL = env.GROQ_MODEL;
