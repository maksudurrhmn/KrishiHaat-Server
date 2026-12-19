import type { Request, Response } from "express";
import { ZodError } from "zod";
import { aiQuestionSchema } from "./ai.validation.js";
import { askGemini } from "./ai.service.js";

export const askAIController = async (req: Request, res: Response) => {
  try {
    const input = aiQuestionSchema.parse(req.body);

    const answer = await askGemini(input);

    return res.status(200).json({
      success: true,
      message: "AI response generated successfully.",
      data: { answer },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid question.",
        errors: error.flatten().fieldErrors,
      });
    }

    console.error("AI controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate an AI response. Please try again.",
    });
  }
};
