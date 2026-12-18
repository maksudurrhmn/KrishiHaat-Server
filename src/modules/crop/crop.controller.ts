import type { RequestHandler } from "express";

import {
  createCropSchema,
  updateCropSchema,
  cropIdSchema,
} from "./crop.validation.js";

import {
  createCrop,
  getAllCrops,
  getCropById,
  updateCrop,
  deleteCrop,
} from "./crop.service.js";

// Centralized error response.
const handleError = (res: Parameters<RequestHandler>[1], error: unknown) => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    res.status(409).json({
      success: false,
      message: "A crop with this name already exists.",
    });
    return;
  }

  const message =
    error instanceof Error ? error.message : "Something went wrong.";

  const statusCode =
    message === "Crop not found."
      ? 404
      : message.includes("already exists") || message.includes("already used")
        ? 409
        : message.includes("Invalid crop ID.")
          ? 400
          : 500;

  res.status(statusCode).json({
    success: false,
    message,
  });
};

// Create a crop (Admin only).
export const createCropController: RequestHandler = async (req, res) => {
  const validation = createCropSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed.",
      errors: validation.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const crop = await createCrop(validation.data);

    res.status(201).json({
      success: true,
      message: "Crop created successfully.",
      data: crop,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// Get active crops (Public).
export const getAllCropsController: RequestHandler = async (_req, res) => {
  try {
    const crops = await getAllCrops();

    res.status(200).json({
      success: true,
      message: "Crops retrieved successfully.",
      data: crops,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// Get all crops including inactive ones (Admin only).
export const getAllCropsAdminController: RequestHandler = async (_req, res) => {
  try {
    const crops = await getAllCrops(true);

    res.status(200).json({
      success: true,
      message: "All crops retrieved successfully.",
      data: crops,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// Get a single crop (Public).
export const getCropByIdController: RequestHandler = async (req, res) => {
  const validation = cropIdSchema.safeParse(req.params.id);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid crop ID.",
    });
    return;
  }

  try {
    const crop = await getCropById(validation.data);

    res.status(200).json({
      success: true,
      message: "Crop retrieved successfully.",
      data: crop,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// Update a crop (Admin only).
export const updateCropController: RequestHandler = async (req, res) => {
  const idValidation = cropIdSchema.safeParse(req.params.id);
  const bodyValidation = updateCropSchema.safeParse(req.body);

  if (!idValidation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid crop ID.",
    });
    return;
  }

  if (!bodyValidation.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed.",
      errors: bodyValidation.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const crop = await updateCrop(idValidation.data, bodyValidation.data);

    res.status(200).json({
      success: true,
      message: "Crop updated successfully.",
      data: crop,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// Delete a crop (Admin only).
export const deleteCropController: RequestHandler = async (req, res) => {
  const validation = cropIdSchema.safeParse(req.params.id);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid crop ID.",
    });
    return;
  }

  try {
    await deleteCrop(validation.data);

    res.status(200).json({
      success: true,
      message: "Crop deleted successfully.",
    });
  } catch (error) {
    handleError(res, error);
  }
};
