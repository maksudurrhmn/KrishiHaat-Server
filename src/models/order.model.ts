import { InferSchemaType, model, Schema } from "mongoose";

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
] as const;

export const PAYMENT_STATUSES = ["unpaid", "paid", "refund_pending"] as const;

const orderSchema = new Schema(
  {
    batchId: {
      type: Schema.Types.ObjectId,
      ref: "Batch",
      required: [true, "Harvest batch is required."],
      index: true,
    },
    cropName: {
      type: String,
      required: true,
      trim: true,
    },
    batchTitle: {
      type: String,
      required: true,
      trim: true,
    },
    buyerId: {
      type: String,
      required: true,
      index: true,
    },
    buyerName: {
      type: String,
      required: true,
      trim: true,
    },
    buyerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    buyerPhone: {
      type: String,
      required: true,
      trim: true,
    },
    deliveryAddress: {
      type: String,
      required: true,
      trim: true,
    },
    deliveryDistrict: {
      type: String,
      required: true,
      trim: true,
    },
    operatorId: {
      type: String,
      required: true,
      index: true,
    },
    operatorName: {
      type: String,
      required: true,
      trim: true,
    },
    operatorEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    quantityKg: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "Order quantity must be a whole number.",
      },
    },
    pricePerKg: {
      type: Number,
      required: true,
      min: 1,
    },
    deliveryCharge: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "pending",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "unpaid",
      index: true,
    },
    tranId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "orders",
  },
);

orderSchema.index({ buyerId: 1, createdAt: -1 });
orderSchema.index({ operatorId: 1, createdAt: -1 });

export type Order = InferSchemaType<typeof orderSchema>;

const OrderModel = model("Order", orderSchema);

export default OrderModel;
