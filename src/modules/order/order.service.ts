import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import BatchModel from "../../models/batch.model.js";
import OrderModel from "../../models/order.model.js";
import type {
  CreateOrderInput,
  UpdateOrderStatusInput,
} from "./order.validation.js";

interface BuyerInfo {
  id: string;
  name: string;
  email: string;
  phone?: string;
  district?: string;
  address?: string;
}

export const createOrder = async (data: CreateOrderInput, buyer: BuyerInfo) => {
  if (!mongoose.isValidObjectId(data.batchId)) {
    throw new Error("Invalid batch ID.");
  }

  if (
    !buyer.phone?.trim() ||
    !buyer.address?.trim() ||
    !buyer.district?.trim()
  ) {
    throw new Error(
      "Please complete your phone number and delivery address before ordering.",
    );
  }

  const batch = await BatchModel.findOne({
    _id: data.batchId,
    status: "open",
    harvestDate: { $gt: new Date() },
    availableKg: { $gt: 0 },
  });

  if (!batch) {
    throw new Error("This harvest batch is unavailable or has expired.");
  }

  if (data.quantityKg < batch.minOrderKg) {
    throw new Error(`Minimum order quantity is ${batch.minOrderKg} kg.`);
  }

  if (data.quantityKg > batch.availableKg) {
    throw new Error(`Only ${batch.availableKg} kg is currently available.`);
  }

  const totalAmount = data.quantityKg * batch.pricePerKg + batch.deliveryCharge;

  const tranId = `KH-${randomUUID()}`;

  const order = await OrderModel.create({
    batchId: batch._id,
    cropName: batch.cropName,
    batchTitle: batch.title,

    buyerId: buyer.id,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    buyerPhone: buyer.phone,
    deliveryAddress: buyer.address,
    deliveryDistrict: buyer.district,

    operatorId: batch.operatorId,
    operatorName: batch.operatorName,
    operatorEmail: batch.operatorEmail,

    quantityKg: data.quantityKg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,

    status: "pending",
    paymentStatus: "unpaid",
    tranId,
  });

  return order;
};

export const getBuyerOrders = async (buyerId: string) => {
  return OrderModel.find({ buyerId }).sort({ createdAt: -1 });
};

export const getOperatorOrders = async (operatorId: string) => {
  return OrderModel.find({ operatorId }).sort({ createdAt: -1 });
};

export const updateOperatorOrderStatus = async (
  orderId: string,
  operatorId: string,
  data: UpdateOrderStatusInput,
) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new Error("Invalid order ID.");
  }

  // Cancellation has a dedicated endpoint so stock/refund rules stay in one place.
  if (data.status === "cancelled") {
    throw new Error("Use the cancel order endpoint to cancel an order.");
  }

  const ownedOrder = await OrderModel.findOne({
    _id: orderId,
    operatorId,
  });

  if (!ownedOrder) {
    throw new Error("Order not found.");
  }

  const requiresStatus =
    data.status === "dispatched" ? "confirmed" : "dispatched";

  // Guarded update enforces ownership and transition atomically, so concurrent
  // requests cannot advance the same order twice.
  const order = await OrderModel.findOneAndUpdate(
    {
      _id: orderId,
      operatorId,
      status: requiresStatus,
      paymentStatus: "paid",
    },
    { $set: { status: data.status } },
    { new: true, runValidators: true },
  );

  if (!order) {
    throw new Error("This order status transition is not allowed.");
  }

  return order;
};

interface CancelActor {
  id: string;
  role: "user" | "operator";
}

export const cancelOrder = async (orderId: string, actor: CancelActor) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new Error("Invalid order ID.");
  }

  const ownership =
    actor.role === "operator"
      ? { _id: orderId, operatorId: actor.id }
      : { _id: orderId, buyerId: actor.id };

  const session = await mongoose.startSession();

  try {
    let cancelledOrder = null as Awaited<ReturnType<typeof OrderModel.findById>>;

    await session.withTransaction(async () => {
      const order = await OrderModel.findOne(ownership).session(session);

      if (!order) {
        throw new Error("Order not found.");
      }

      if (order.status === "cancelled") {
        throw new Error("Order is already cancelled.");
      }

      if (order.status === "delivered") {
        throw new Error("Delivered orders cannot be cancelled.");
      }

      const buyerAllowed = order.status === "pending" || order.status === "confirmed";
      const operatorAllowed =
        order.status === "pending" ||
        order.status === "confirmed" ||
        order.status === "dispatched";

      const allowed = actor.role === "operator" ? operatorAllowed : buyerAllowed;
      if (!allowed) {
        throw new Error("This order cannot be cancelled at its current stage.");
      }

      const paid = order.paymentStatus === "paid";
      const nextPaymentStatus = paid ? "refund_pending" : "unpaid";
      // Stock is deducted only at payment confirmation (confirmed/dispatched paid orders).
      const shouldRestoreStock =
        paid && (order.status === "confirmed" || order.status === "dispatched");
      const nextStatus =
        actor.role === "operator" && order.status === "dispatched"
          ? "failed"
          : "cancelled";

      // Conditional guard: only one concurrent request can transition this order.
      cancelledOrder = await OrderModel.findOneAndUpdate(
        {
          _id: order._id,
          status: order.status,
          paymentStatus: order.paymentStatus,
        },
        { $set: { status: nextStatus, paymentStatus: nextPaymentStatus } },
        { new: true, runValidators: true, session },
      );

      if (!cancelledOrder) {
        throw new Error("Order could not be cancelled. Please try again.");
      }

      // Restore once: guarded by the status transition above, so concurrent cancels cannot double-restore.
      if (shouldRestoreStock) {
        await BatchModel.updateOne(
          { _id: order.batchId },
          { $inc: { availableKg: order.quantityKg } },
          { session },
        );
      }
    });

    return cancelledOrder;
  } finally {
    await session.endSession();
  }
};

export const getOrderById = async (orderId: string) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new Error("Invalid order ID.");
  }

  const order = await OrderModel.findById(orderId);

  if (!order) {
    throw new Error("Order not found.");
  }

  return order;
};

export const getBuyerOrderSummary = async (buyerId: string) => {
  const [summary] = await OrderModel.aggregate([
    { $match: { buyerId, paymentStatus: "paid" } },
    {
      $group: {
        _id: null,
        totalSpent: { $sum: "$totalAmount" },
        paidOrders: { $sum: 1 },
      },
    },
  ]);

  return {
    totalSpent: summary?.totalSpent ?? 0,
    paidOrders: summary?.paidOrders ?? 0,
  };
};

export const getOperatorOrderSummary = async (operatorId: string) => {
  const [summary] = await OrderModel.aggregate([
    { $match: { operatorId, paymentStatus: "paid" } },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: "$totalAmount" },
        paidOrders: { $sum: 1 },
      },
    },
  ]);

  return {
    totalRevenue: summary?.totalRevenue ?? 0,
    paidOrders: summary?.paidOrders ?? 0,
  };
};

export const getAllOrdersAdmin = async () => {
  return OrderModel.find(
    {},
    {
      tranId: 1,
      cropName: 1,
      batchTitle: 1,
      batchId: 1,
      buyerId: 1,
      buyerName: 1,
      buyerEmail: 1,
      buyerPhone: 1,
      operatorId: 1,
      operatorName: 1,
      operatorEmail: 1,
      quantityKg: 1,
      pricePerKg: 1,
      deliveryCharge: 1,
      totalAmount: 1,
      status: 1,
      paymentStatus: 1,
      createdAt: 1,
      updatedAt: 1,
    },
  ).sort({ createdAt: -1 });
};

export const getAdminOrderSummary = async () => {
  const [summary] = await OrderModel.aggregate([
    { $match: { paymentStatus: "paid" } },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: "$totalAmount" },
        paidOrders: { $sum: 1 },
      },
    },
  ]);

  return {
    totalRevenue: summary?.totalRevenue ?? 0,
    paidOrders: summary?.paidOrders ?? 0,
  };
};
