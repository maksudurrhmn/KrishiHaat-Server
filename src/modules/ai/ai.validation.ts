import { z } from "zod";

export const aiQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Question must be at least 3 characters.")
    .max(1000, "Question cannot exceed 1000 characters."),

  district: z.string().trim().max(100).optional(),

  season: z.string().trim().max(50).optional(),
});

export type AIQuestionInput = z.infer<typeof aiQuestionSchema>;
