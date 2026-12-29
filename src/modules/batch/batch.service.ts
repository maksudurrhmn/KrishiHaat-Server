import mongoose from "mongoose";
import BatchModel from "../../models/batch.model.js";
import CropModel from "../../models/crop.model.js";
import type { CreateBatchInput, UpdateBatchInput } from "./batch.validation.js";

interface OperatorInfo {
  id: string;
  name: string;
  email: string;
  farmName?: string;
}

export const createBatch = async (
  data: CreateBatchInput,
  operator: OperatorInfo,
) => {
  const crop = await CropModel.findOne({
    _id: data.cropId,
    isActive: true,
  });

  if (!crop) {
    throw new Error("Active crop not found.");
  }

  if (!operator.farmName?.trim()) {
    throw new Error("Operator farm information is incomplete.");
  }

  return BatchModel.create({
    ...data,
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    harvestDate: new Date(data.harvestDate),
    availableKg: data.totalKg,
    status: "open",
    operatorId: operator.id,
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName,
  });
};

export const getAllOpenBatches = async () => {
  return BatchModel.find({
    status: "open",
    availableKg: { $gt: 0 },
    harvestDate: { $gt: new Date() },
  }).sort({ createdAt: -1 });
};

export const getAllBatchesAdmin = async (status?: "open" | "closed") => {
  const filter = status ? { status } : {};
  return BatchModel.find(filter).sort({ createdAt: -1 });
};

export const getOperatorBatches = async (operatorId: string) => {
  return BatchModel.find({ operatorId }).sort({ createdAt: -1 });
};

export const getBatchById = async (batchId: string) => {
  if (!mongoose.isValidObjectId(batchId)) {
    throw new Error("Invalid batch ID.");
  }

  const batch = await BatchModel.findById(batchId);

  if (!batch) {
    throw new Error("Batch not found.");
  }

  return batch;
};

export const updateBatchStatus = async (
  batchId: string,
  operatorId: string,
  status: "open" | "closed",
) => {
  if (!mongoose.isValidObjectId(batchId)) {
    throw new Error("Invalid batch ID.");
  }

  const batch = await BatchModel.findOne({ _id: batchId, operatorId });

  if (!batch) {
    throw new Error("Batch not found.");
  }

  if (batch.status !== "open" && batch.status !== "closed") {
    throw new Error("Only open or closed batches can change availability.");
  }

  if (batch.status === status) {
    return batch;
  }

  batch.status = status;
  return batch.save();
};

export const updateBatch = async (
  batchId: string,
  operatorId: string,
  data: UpdateBatchInput,
) => {
  if (!mongoose.isValidObjectId(batchId)) {
    throw new Error("Invalid batch ID.");
  }

  const batch = await BatchModel.findOne({
    _id: batchId,
    operatorId,
  });

  if (!batch) {
    throw new Error("Batch not found.");
  }

  if (batch.status !== "open") {
    throw new Error("Only open batches can be updated.");
  }

  const soldKg = batch.totalKg - batch.availableKg;
  const newTotalKg = data.totalKg ?? batch.totalKg;
  const newMinOrderKg = data.minOrderKg ?? batch.minOrderKg;
  const newAvailableKg = newTotalKg - soldKg;

  if (newTotalKg < soldKg) {
    throw new Error(
      "Total quantity cannot be less than the quantity already sold.",
    );
  }

  if (newMinOrderKg > newTotalKg) {
    throw new Error("Minimum order cannot exceed total quantity.");
  }

  if (data.title !== undefined) batch.title = data.title;
  if (data.description !== undefined) batch.description = data.description;
  if (data.imageUrl !== undefined) batch.imageUrl = data.imageUrl;
  if (data.district !== undefined) batch.district = data.district;

  if (data.harvestDate !== undefined) {
    batch.harvestDate = new Date(data.harvestDate);
  }

  if (data.pricePerKg !== undefined) {
    batch.pricePerKg = data.pricePerKg;
  }

  if (data.deliveryCharge !== undefined) {
    batch.deliveryCharge = data.deliveryCharge;
  }

  if (data.totalKg !== undefined) {
    batch.totalKg = newTotalKg;
    batch.availableKg = newAvailableKg;
  }

  if (data.minOrderKg !== undefined) {
    batch.minOrderKg = newMinOrderKg;
  }

  return batch.save();
};

export const deleteBatch = async (batchId: string, operatorId: string) => {
  if (!mongoose.isValidObjectId(batchId)) {
    throw new Error("Invalid batch ID.");
  }

  const batch = await BatchModel.findOne({
    _id: batchId,
    operatorId,
  });

  if (!batch) {
    throw new Error("Batch not found.");
  }

  if (batch.status !== "open") {
    throw new Error("Only open batches can be deleted.");
  }

  const db = mongoose.connection.db;

  if (!db) {
    throw new Error("Database connection is unavailable.");
  }

  const confirmedOrder = await db.collection("orders").findOne({
    batchId: batch._id,
    status: "confirmed",
  });

  if (confirmedOrder) {
    throw new Error("This batch has confirmed orders and cannot be deleted.");
  }

  await batch.deleteOne();

  return batch;
};
