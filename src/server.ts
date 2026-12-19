import "dotenv/config";

import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import { env } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import { createAuth } from "./config/auth.js";
import { stripeWebhookController } from "./modules/payment/payment.controller.js";
import cropRoutes from "./modules/crop/crop.route.js";
import batchRoutes from "./modules/batch/batch.route.js";
import userRoutes from "./modules/user/user.route.js";
import orderRoutes from "./modules/order/order.route.js";
import paymentRoutes from "./modules/payment/payment.route.js";
import aiRoutes from "./modules/ai/ai.route.js";
import analyticsRoutes from "./modules/analytics/analytics.route.js";

const app = express();

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);

const startServer = async (): Promise<void> => {
  try {
    await connectDatabase();

    const auth = createAuth();

    // Better Auth must run before express.json().
    app.all("/api/auth/*splat", toNodeHandler(auth));

    app.post(
      "/api/payments/webhook",
      express.raw({ type: "application/json" }),
      stripeWebhookController,
    );

    app.use(express.json());

    app.use("/api/crops", cropRoutes);

    app.use("/api/batches", batchRoutes);

    app.use("/api/users", userRoutes);

    app.use("/api/orders", orderRoutes);

    app.use("/api/payments", paymentRoutes);

    app.use("/api/ai", aiRoutes);

    app.use("/api/analytics", analyticsRoutes);

    app.get("/", (_req, res) => {
      res.status(200).json({
        success: true,
        message: "Welcome to KrishiHaat API",
      });
    });

    app.get("/api/health", (_req, res) => {
      res.status(200).json({
        success: true,
        message: "KrishiHaat server is healthy",
        timestamp: new Date().toISOString(),
      });
    });

    app.listen(env.PORT, () => {
      console.log(`KrishiHaat server running on port ${env.PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
