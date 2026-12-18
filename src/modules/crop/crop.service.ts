import mongoose from "mongoose";

import CropModel from "../../models/crop.model.js";
import type { CreateCropInput, UpdateCropInput } from "./crop.validation.js";

export const createCrop = async (data: CreateCropInput) => {
  const existingCrop = await CropModel.findOne({
    name: {
      $regex: `^${data.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      $options: "i",
    },
  });

  if (existingCrop) {
    throw new Error("A crop with this name already exists.");
  }

  return await CropModel.create(data);
};

export const getAllCrops = async (includeInactive = false) => {
  const filter = includeInactive ? {} : { isActive: true };

  return await CropModel.find(filter).sort({ createdAt: -1 });
};

export const getCropById = async (cropId: string) => {
  if (!mongoose.isValidObjectId(cropId)) {
    throw new Error("Invalid crop ID.");
  }

  const crop = await CropModel.findById(cropId);

  if (!crop) {
    throw new Error("Crop not found.");
  }

  return crop;
};

export const updateCrop = async (cropId: string, data: UpdateCropInput) => {
  if (!mongoose.isValidObjectId(cropId)) {
    throw new Error("Invalid crop ID.");
  }

  if (data.name) {
    const existingCrop = await CropModel.findOne({
      name: {
        $regex: `^${data.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        $options: "i",
      },
      _id: { $ne: cropId },
    });

    if (existingCrop) {
      throw new Error("A crop with this name already exists.");
    }
  }

  const crop = await CropModel.findByIdAndUpdate(cropId, data, {
    new: true,
    runValidators: true,
  });

  if (!crop) {
    throw new Error("Crop not found.");
  }

  return crop;
};

export const deleteCrop = async (cropId: string) => {
  if (!mongoose.isValidObjectId(cropId)) {
    throw new Error("Invalid crop ID.");
  }

  const db = mongoose.connection.db;

  if (!db) {
    throw new Error("Database connection is unavailable.");
  }

  const batchExists = await db.collection("batches").findOne({
    cropId: new mongoose.Types.ObjectId(cropId),
  });

  if (batchExists) {
    throw new Error(
      "This crop is already used by a harvest batch. Deactivate it instead.",
    );
  }

  const crop = await CropModel.findByIdAndDelete(cropId);

  if (!crop) {
    throw new Error("Crop not found.");
  }

  return crop;
};
