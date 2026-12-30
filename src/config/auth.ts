import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import { APIError, createAuthMiddleware } from "better-auth/api";

import { mongoClient } from "./database.js";
import { env } from "./env.js";

export const createAuth = () => {
  const db = mongoClient.db();

  return betterAuth({
    appName: "KrishiHaat",

    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,

    database: mongodbAdapter(db, {
      client: mongoClient,
    }),

    trustedOrigins: [env.CLIENT_URL],

    advanced: {
      defaultCookieAttributes: {
        sameSite: "none",
        secure: true,
        httpOnly: true,
      },
    },

    emailAndPassword: {
      enabled: true,
    },

    user: {
      modelName: "users",

      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "user",
          input: true,
        },

        phone: {
          type: "string",
          required: false,
        },

        district: {
          type: "string",
          required: false,
        },

        address: {
          type: "string",
          required: false,
        },

        farmName: {
          type: "string",
          required: false,
        },

        isVerified: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },

        applicationStatus: {
          type: "string",
          required: false,
          input: false,
        },
      },
    },

    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // Validate public registration.
        if (ctx.path === "/sign-up/email") {
          const body = ctx.body as Record<string, unknown>;

          const role = body.role ?? "user";

          if (role !== "user" && role !== "operator") {
            throw new APIError("BAD_REQUEST", {
              message: "Invalid account type.",
            });
          }

          if (typeof body.phone !== "string" || !body.phone.trim()) {
            throw new APIError("BAD_REQUEST", {
              message: "Phone number is required.",
            });
          }

          if (typeof body.district !== "string" || !body.district.trim()) {
            throw new APIError("BAD_REQUEST", {
              message: "District is required.",
            });
          }

          if (
            role === "operator" &&
            (typeof body.farmName !== "string" || !body.farmName.trim())
          ) {
            throw new APIError("BAD_REQUEST", {
              message: "Farm name is required for operators.",
            });
          }
        }

        // Prevent users from changing their own role or application state.
        if (ctx.path === "/update-user") {
          const body = ctx.body as Record<string, unknown>;

          if (
            "role" in body ||
            "isVerified" in body ||
            "applicationStatus" in body
          ) {
            throw new APIError("FORBIDDEN", {
              message: "You cannot modify your account permissions.",
            });
          }
        }
      }),
    },

    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: {
              ...user,
              isVerified: false,
              ...(user.role === "operator" && {
                applicationStatus: "pending",
              }),
            },
          }),
        },
      },
    },

    plugins: [jwt()],
  });
};
