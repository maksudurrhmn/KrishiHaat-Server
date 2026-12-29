import type { Request, Response } from "express";
import {
  confirmStripePayment,
  createCheckoutSession,
  verifyCheckoutSession,
} from "./payment.service.js";
import { stripe } from "../../config/stripe.js";
import { env } from "../../config/env.js";

export const verifyCheckoutSessionController = async (
  req: Request,
  res: Response,
) => {
  const sessionId =
    typeof req.query.session_id === "string" ? req.query.session_id : "";

  if (!sessionId || sessionId.length > 255 || !sessionId.startsWith("cs_")) {
    return res.status(400).json({
      success: false,
      message: "A valid checkout session ID is required.",
    });
  }

  try {
    const result = await verifyCheckoutSession(sessionId, req.authUser!.id);

    return res.status(200).json({
      success: true,
      message: "Payment session verified.",
      data: result,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to verify payment.";

    const status =
      message === "Payment session not found."
        ? 404
        : message === "Invalid checkout session."
          ? 400
          : 500;

    return res.status(status).json({
      success: false,
      message,
    });
  }
};

export const createCheckoutSessionController = async (
  req: Request,
  res: Response,
) => {
  try {
    const { orderId } = req.body;

    if (typeof orderId !== "string" || !/^[a-f\d]{24}$/i.test(orderId)) {
      return res.status(400).json({
        success: false,
        message: "A valid order ID is required.",
      });
    }

    const result = await createCheckoutSession(orderId, req.authUser!.id);

    return res.status(200).json({
      success: true,
      message: "Stripe checkout session created successfully.",
      data: result,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to create checkout session.";

    const status =
      message === "Invalid order ID."
        ? 400
        : message === "Order not found or payment is not available."
          ? 404
          : 500;

    return res.status(status).json({
      success: false,
      message,
    });
  }
};

export const stripeWebhookController = async (req: Request, res: Response) => {
  const signature = req.headers["stripe-signature"];

  if (!signature || typeof signature !== "string") {
    return res.status(400).json({
      success: false,
      message: "Missing Stripe signature.",
    });
  }

  let event;

  try {
    if (!env.STRIPE_WEBHOOK_SECRET) {
      console.error("Stripe webhook secret is not configured.");

      return res.status(503).json({
        success: false,
        message: "Stripe webhook is not configured.",
      });
    }

    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (error) {
    console.error("Stripe signature verification failed:", error);

    return res.status(400).json({
      success: false,
      message: "Invalid Stripe webhook signature.",
    });
  }

  if (
    event.type !== "checkout.session.completed" &&
    event.type !== "checkout.session.async_payment_succeeded"
  ) {
    return res.status(200).json({ received: true });
  }

  const checkoutSession = event.data.object;

  if (checkoutSession.payment_status !== "paid") {
    return res.status(200).json({ received: true });
  }

  const { orderId, tranId } = checkoutSession.metadata ?? {};

  if (!orderId || !tranId || checkoutSession.amount_total === null) {
    return res.status(400).json({
      success: false,
      message: "Invalid Stripe Checkout Session metadata.",
    });
  }

  try {
    const paymentIntentId =
      typeof checkoutSession.payment_intent === "string"
        ? checkoutSession.payment_intent
        : (checkoutSession.payment_intent?.id ?? null);

    const result = await confirmStripePayment(
      checkoutSession.id,
      orderId,
      tranId,
      checkoutSession.amount_total,
      checkoutSession.currency ?? "",
      paymentIntentId,
    );

    console.log(`Stripe payment processed: ${result}`);

    return res.status(200).json({
      received: true,
      result,
    });
  } catch (error) {
    console.error("Stripe payment processing failed:", error);

    return res.status(500).json({
      success: false,
      message: "Payment processing failed.",
    });
  }
};
