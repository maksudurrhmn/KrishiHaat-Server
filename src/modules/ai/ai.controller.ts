import type { Request, Response } from "express";
import { ZodError } from "zod";
import { aiQuestionSchema } from "./ai.validation.js";
import { askAI, askAIStream } from "./ai.service.js";

const AI_ERROR_MESSAGE = "Unable to generate an AI response. Please try again.";

const getUpstreamStatus = (error: unknown) => {
  const status = (error as { status?: unknown })?.status;
  return typeof status === "number" ? status : undefined;
};

const logAIError = (context: string, error: unknown) => {
  const status = getUpstreamStatus(error);
  const name = error instanceof Error ? error.name : typeof error;
  const rawMessage = error instanceof Error ? error.message : String(error);
  const safeMessage = rawMessage
    .replace(/AIza[A-Za-z0-9_-]{20,}/g, "[REDACTED_KEY]")
    .replace(/gsk_[A-Za-z0-9_-]{10,}/g, "[REDACTED_KEY]")
    .slice(0, 300);

  console.error(
    `${context}: status=${status ?? "n/a"} name=${name} message=${safeMessage}`,
  );
};

// Translate upstream AI failures without leaking internal details or keys.
const describeAIError = (error: unknown): { status: number; message: string } => {
  const upstreamStatus = getUpstreamStatus(error);
  const name = (error as { name?: string })?.name;

  if (upstreamStatus === 429) {
    return {
      status: 429,
      message:
        "The AI service rate limit or quota has been reached. Please try again later.",
    };
  }

  if (upstreamStatus === 503) {
    return {
      status: 503,
      message:
        "The AI model is currently experiencing high demand. Please try again in a moment.",
    };
  }

  if (name === "TimeoutError" || name === "AbortError") {
    return {
      status: 504,
      message: "The AI service took too long to respond. Please try again.",
    };
  }

  return { status: 500, message: AI_ERROR_MESSAGE };
};

const sendValidationError = (res: Response, error: ZodError) =>
  res.status(400).json({
    success: false,
    message: "Invalid question.",
    errors: error.flatten().fieldErrors,
  });

export const askAIController = async (req: Request, res: Response) => {
  const abortController = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) abortController.abort();
  };
  res.on("close", onClose);

  try {
    const input = aiQuestionSchema.parse(req.body);

    const answer = await askAI(input, abortController.signal);

    return res.status(200).json({
      success: true,
      message: "AI response generated successfully.",
      data: { answer },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return sendValidationError(res, error);
    }

    logAIError("AI controller error", error);

    if (res.writableEnded || abortController.signal.aborted) return;

    const { status, message } = describeAIError(error);
    return res.status(status).json({
      success: false,
      message,
    });
  } finally {
    res.off("close", onClose);
  }
};

type SSEEvent = "text" | "done" | "error";

const writeSSE = (res: Response, event: SSEEvent, data: unknown) => {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
  const flushable = res as Response & { flush?: () => void };
  flushable.flush?.();
};

export const askAIStreamController = async (req: Request, res: Response) => {
  let input;

  try {
    input = aiQuestionSchema.parse(req.body);
  } catch (error) {
    if (error instanceof ZodError) {
      sendValidationError(res, error);
      return;
    }

    res.status(500).json({
      success: false,
      message: AI_ERROR_MESSAGE,
    });
    return;
  }

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const abortController = new AbortController();
  let emittedText = false;

  const onClose = () => {
    if (!res.writableEnded) abortController.abort();
  };

  res.on("close", onClose);

  try {
    for await (const chunk of askAIStream(input, abortController.signal)) {
      if (abortController.signal.aborted) break;
      emittedText = true;
      writeSSE(res, "text", { text: chunk });
    }

    if (abortController.signal.aborted || res.writableEnded) return;

    if (!emittedText) {
      writeSSE(res, "error", {
        message: "The assistant returned an empty response.",
      });
      res.end();
      return;
    }

    writeSSE(res, "done", {});
    res.end();
  } catch (error) {
    if (abortController.signal.aborted || res.writableEnded) return;

    logAIError("AI stream controller error", error);

    const { message } = describeAIError(error);
    writeSSE(res, "error", {
      message: emittedText
        ? "The response was interrupted. Please try asking again."
        : message,
    });
    res.end();
  } finally {
    res.off("close", onClose);
  }
};
