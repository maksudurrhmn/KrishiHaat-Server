import mongoose from "mongoose";
import OrderModel from "../../models/order.model.js";
import PaymentModel from "../../models/payment.model.js";
import { stripe } from "../../config/stripe.js";
import { env } from "../../config/env.js";

export const createCheckoutSession = async (
  orderId: string,
  buyerId: string,
) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new Error("Invalid order ID.");
  }

  // Find an order belonging to the authenticated buyer.
  const order = await OrderModel.findOne({
    _id: orderId,
    buyerId,
    status: "pending",
    paymentStatus: "unpaid",
  });

  if (!order) {
    throw new Error("Order not found or payment is not available.");
  }

  // Convert BDT to paisa (Stripe uses the smallest currency unit).
  const amountInPaisa = Math.round(order.totalAmount * 100);

  const session = await stripe.checkout.sessions.create({
    mode: "payment",

    customer_email: order.buyerEmail,

    line_items: [
      {
        price_data: {
          currency: "bdt",
          product_data: {
            name: `${order.cropName} - ${order.batchTitle}`,
            description: `${order.quantityKg} kg harvest pre-order including delivery.`,
          },
          unit_amount: amountInPaisa,
        },
        quantity: 1,
      },
    ],

    metadata: {
      orderId: order._id.toString(),
      tranId: order.tranId,
    },

    payment_intent_data: {
      metadata: {
        orderId: order._id.toString(),
        tranId: order.tranId,
      },
    },

    success_url: `${env.CLIENT_URL}/dashboard/user/payment-success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_URL}/dashboard/user/payment-failed`,
  });

  if (!session.url) {
    throw new Error("Unable to generate Stripe checkout URL.");
  }

  // Save the Stripe session for later webhook verification.
  await PaymentModel.findOneAndUpdate(
    { orderId: order._id, status: "pending" },
    {
      $set: {
        batchId: order.batchId,
        tranId: order.tranId,
        sessionId: session.id,
        amount: order.totalAmount,
        currency: "bdt",
        status: "pending",
        buyerEmail: order.buyerEmail,
        operatorEmail: order.operatorEmail,
        cropName: order.cropName,
      },
    },
    { upsert: true, new: true, runValidators: true },
  );

  return {
    checkoutUrl: session.url,
    sessionId: session.id,
  };
};

interface CheckoutSessionVerification {
  sessionId: string;
  sessionStatus: string | null;
  stripePaymentStatus: string;
  state: "paid" | "refund_pending" | "processing" | "unpaid";
  order: InstanceType<typeof OrderModel>;
}

export const verifyCheckoutSession = async (
  sessionId: string,
  buyerId: string,
): Promise<CheckoutSessionVerification> => {
  let session;

  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
  } catch {
    throw new Error("Payment session not found.");
  }

  const orderId = session.metadata?.orderId;
  const tranId = session.metadata?.tranId;

  if (!orderId || !tranId || !mongoose.isValidObjectId(orderId)) {
    throw new Error("Invalid checkout session.");
  }

  // Enforce buyer ownership before running or returning any payment details.
  const ownedOrder = await OrderModel.findOne({ _id: orderId, buyerId });

  if (!ownedOrder) {
    throw new Error("Payment session not found.");
  }

  if (session.payment_status === "paid" && session.amount_total !== null) {
    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : (session.payment_intent?.id ?? null);

    // Same idempotent confirmation path used by the Stripe webhook.
    await confirmStripePayment(
      session.id,
      orderId,
      tranId,
      session.amount_total,
      session.currency ?? "",
      paymentIntentId,
    );
  }

  const order = await OrderModel.findById(orderId);

  if (!order) {
    throw new Error("Order not found.");
  }

  const state =
    order.paymentStatus === "paid"
      ? "paid"
      : order.paymentStatus === "refund_pending"
        ? "refund_pending"
        : session.status === "complete" && session.payment_status !== "paid"
          ? "processing"
          : "unpaid";

  return {
    sessionId: session.id,
    sessionStatus: session.status,
    stripePaymentStatus: session.payment_status,
    state,
    order,
  };
};

export const confirmStripePayment = async (
  sessionId: string,
  orderId: string,
  tranId: string,
  amountTotal: number,
  currency: string,
  paymentIntentId: string | null,
) => {
  const dbSession = await mongoose.startSession();

  let result:
    | "confirmed"
    | "refund_pending"
    | "already_processed"
    | "superseded" = "already_processed";

  try {
    await dbSession.withTransaction(async () => {
      const payment = await PaymentModel.findOne({
        sessionId,
        orderId,
        tranId,
      }).session(dbSession);

      if (!payment) {
        // Retrying checkout overwrites the pending payment's sessionId. Acknowledge
        // events from older sessions without touching the order or inventory; a
        // missing payment record for the order is still a transient failure that
        // should keep Stripe's retries alive.
        const hasActivePayment = await PaymentModel.exists({
          orderId,
          tranId,
        }).session(dbSession);

        if (hasActivePayment) {
          result = "superseded";
          return;
        }

        throw new Error("Payment record not found for this Stripe session.");
      }

      const expectedAmount = Math.round(payment.amount * 100);

      if (
        amountTotal !== expectedAmount ||
        currency.toLowerCase() !== payment.currency.toLowerCase()
      ) {
        throw new Error("Stripe payment amount or currency mismatch.");
      }

      const order = await OrderModel.findById(orderId).session(dbSession);

      if (!order || order.tranId !== tranId) {
        throw new Error("Order does not match the Stripe payment.");
      }

      // Prevent duplicate stock deduction.
      if (payment.status === "paid" || order.paymentStatus === "paid") {
        result = "already_processed";
        return;
      }

      const paymentUpdate = {
        status: "paid",
        stripePaymentIntentId: paymentIntentId,
        paidAt: new Date(),
      } as const;

      // A cancelled order must not be revived by a late payment.
      if (order.status !== "pending" || order.paymentStatus !== "unpaid") {
        await OrderModel.updateOne(
          { _id: order._id },
          { $set: { status: "cancelled", paymentStatus: "refund_pending" } },
          { session: dbSession },
        );

        await PaymentModel.updateOne(
          { _id: payment._id },
          { $set: paymentUpdate },
          { session: dbSession },
        );

        result = "refund_pending";
        return;
      }

      // Deduct stock atomically.
      const updatedBatch = await mongoose.model("Batch").findOneAndUpdate(
        {
          _id: order.batchId,
          status: "open",
          availableKg: { $gte: order.quantityKg },
        },
        {
          $inc: { availableKg: -order.quantityKg },
        },
        {
          new: true,
          session: dbSession,
        },
      );

      // Payment succeeded, but stock is no longer available.
      if (!updatedBatch) {
        await OrderModel.updateOne(
          { _id: order._id },
          { $set: { status: "cancelled", paymentStatus: "refund_pending" } },
          { session: dbSession },
        );

        await PaymentModel.updateOne(
          { _id: payment._id },
          { $set: paymentUpdate },
          { session: dbSession },
        );

        result = "refund_pending";
        return;
      }

      await OrderModel.updateOne(
        { _id: order._id, status: "pending", paymentStatus: "unpaid" },
        {
          $set: {
            status: "confirmed",
            paymentStatus: "paid",
          },
        },
        { session: dbSession },
      );

      await PaymentModel.updateOne(
        { _id: payment._id },
        { $set: paymentUpdate },
        { session: dbSession },
      );

      result = "confirmed";
    });
  } finally {
    await dbSession.endSession();
  }

  return result;
};
