import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),

    PORT: z.coerce.number().default(5000),

    CLIENT_URL: z.string().url().default("http://localhost:3000"),

    MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),

    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.string().url().default("http://localhost:5000"),

    STRIPE_SECRET_KEY: z
      .string()
      .startsWith("sk_test_", "Use a Stripe test secret key."),

    STRIPE_WEBHOOK_SECRET: z
      .string()
      .startsWith("whsec_", "Invalid Stripe webhook secret.")
      .optional()
      .or(z.literal("")),

    GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required."),

    GROQ_API_KEY: z.string().min(1, "GROQ_API_KEY is required."),
    GROQ_MODEL: z.string().trim().min(1).default("openai/gpt-oss-20b"),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === "production" && !data.STRIPE_WEBHOOK_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["STRIPE_WEBHOOK_SECRET"],
        message: "STRIPE_WEBHOOK_SECRET is required in production.",
      });
    }
  });

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid environment variables:");
  console.error(result.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = result.data;
