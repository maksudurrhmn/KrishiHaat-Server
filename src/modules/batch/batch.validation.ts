import { z } from "zod";

export const createBatchSchema = z
  .object({
    cropId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid crop ID."),

    title: z
      .string()
      .trim()
      .min(5, "Title must be at least 5 characters.")
      .max(150, "Title cannot exceed 150 characters."),

    description: z
      .string()
      .trim()
      .min(20, "Description must be at least 20 characters.")
      .max(1500, "Description cannot exceed 1500 characters."),

    imageUrl: z.string().trim().url("Please provide a valid image URL."),

    district: z.string().trim().min(2, "District is required.").max(100),

    harvestDate: z
      .string()
      .datetime({ message: "Provide a valid harvest date." })
      .refine(
        (date) => new Date(date).getTime() > Date.now(),
        "Harvest date must be in the future.",
      ),

    totalKg: z
      .number()
      .int("Total quantity must be a whole number.")
      .min(1, "Total quantity must be at least 1 kg."),

    pricePerKg: z.number().positive("Price per kg must be greater than zero."),

    minOrderKg: z
      .number()
      .int("Minimum order must be a whole number.")
      .min(1, "Minimum order must be at least 1 kg."),

    deliveryCharge: z.number().min(0, "Delivery charge cannot be negative."),
  })
  .refine((data) => data.minOrderKg <= data.totalKg, {
    message: "Minimum order cannot exceed total quantity.",
    path: ["minOrderKg"],
  });

export const updateBatchSchema = z
  .object({
    title: z.string().trim().min(5).max(150).optional(),
    description: z.string().trim().min(20).max(1500).optional(),
    imageUrl: z.string().trim().url().optional(),
    district: z.string().trim().min(2).max(100).optional(),
    harvestDate: z
      .string()
      .datetime()
      .refine(
        (date) => new Date(date).getTime() > Date.now(),
        "Harvest date must be in the future.",
      )
      .optional(),
    totalKg: z.number().int().min(1).optional(),
    pricePerKg: z.number().positive().optional(),
    minOrderKg: z.number().int().min(1).optional(),
    deliveryCharge: z.number().min(0).optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided for an update.",
  );

export const updateBatchStatusSchema = z.object({
  status: z.enum(["open", "closed"]),
});

export const batchIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid batch ID.");

export type CreateBatchInput = z.infer<typeof createBatchSchema>;
export type UpdateBatchInput = z.infer<typeof updateBatchSchema>;
