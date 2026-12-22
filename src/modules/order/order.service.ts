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

  // ponytail: cancellation is blocked until safe Stripe refund tracking
  // (refund ID/status, refund webhooks, refunded order state) exists.
  if (data.status === "cancelled") {
    throw new Error("Operator order cancellation is currently unavailable.");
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
