import { z } from "zod";

import { CROP_CATEGORIES } from "../../models/crop.model.js";

export const createCropSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Crop name must be at least 2 characters.")
    .max(100, "Crop name cannot exceed 100 characters."),

  category: z.enum(CROP_CATEGORIES),

  imageUrl: z.string().trim().url("Please provide a valid image URL."),

  season: z.string().trim().min(2, "Season is required."),

  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters.")
    .max(1000, "Description cannot exceed 1000 characters."),
});

export const updateCropSchema = createCropSchema
  .partial()
  .extend({
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided for an update.",
  );

export const cropIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid crop ID.");

export type CreateCropInput = z.infer<typeof createCropSchema>;
export type UpdateCropInput = z.infer<typeof updateCropSchema>;
