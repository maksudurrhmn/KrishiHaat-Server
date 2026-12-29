import { InferSchemaType, model, Schema } from "mongoose";

export const BATCH_STATUSES = [
  "open",
  "closed",
  "dispatched",
  "delivered",
  "cancelled",
] as const;

const batchSchema = new Schema(
  {
    cropId: {
      type: Schema.Types.ObjectId,
      ref: "Crop",
      required: [true, "Crop is required."],
    },
    cropName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, "Batch title is required."],
      trim: true,
      minlength: 5,
      maxlength: 150,
    },
    description: {
      type: String,
      required: [true, "Description is required."],
      trim: true,
      maxlength: 1500,
    },
    imageUrl: {
      type: String,
      required: [true, "Batch image is required."],
      trim: true,
    },
    district: {
      type: String,
      required: [true, "District is required."],
      trim: true,
    },
    harvestDate: {
      type: Date,
      required: [true, "Harvest date is required."],
    },
    totalKg: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "Total quantity must be a whole number.",
      },
    },
    availableKg: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Available quantity must be a whole number.",
      },
    },
    pricePerKg: {
      type: Number,
      required: [true, "Price per kg is required."],
      min: 1,
    },
    minOrderKg: {
      type: Number,
      required: [true, "Minimum order quantity is required."],
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "Minimum order must be a whole number.",
      },
    },
    deliveryCharge: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: BATCH_STATUSES,
      default: "open",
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
    farmName: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "batches",
  },
);

batchSchema.index({ status: 1, harvestDate: 1 });
batchSchema.index({ operatorId: 1, createdAt: -1 });

export type Batch = InferSchemaType<typeof batchSchema>;

const BatchModel = model("Batch", batchSchema);

export default BatchModel;
