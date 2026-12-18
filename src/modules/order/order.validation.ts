import { z } from "zod";

export const createOrderSchema = z.object({
  batchId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid batch ID."),
  quantityKg: z
    .number()
    .int("Order quantity must be a whole number.")
    .min(1, "Order quantity must be at least 1 kg."),
});

export const orderIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid order ID.");

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
