import type { RequestHandler } from "express";
import {
  createBatchSchema,
  updateBatchSchema,
  batchIdSchema,
} from "./batch.validation.js";
import {
  createBatch,
  getAllOpenBatches,
  getAllBatchesAdmin,
  getOperatorBatches,
  getBatchById,
  updateBatch,
  deleteBatch,
} from "./batch.service.js";

const handleError = (res: Parameters<RequestHandler>[1], error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Something went wrong.";

  const statusCode =
    message === "Batch not found."
      ? 404
      : message === "Active crop not found."
        ? 404
        : message === "Invalid batch ID."
          ? 400
          : message.includes("cannot") ||
              message.includes("Only open") ||
              message.includes("Minimum order") ||
              message.includes("incomplete")
            ? 409
            : 500;

  res.status(statusCode).json({
    success: false,
    message,
  });
};

export const createBatchController: RequestHandler = async (req, res) => {
  const validation = createBatchSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed.",
      errors: validation.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const operator = req.authUser!;

    const batch = await createBatch(validation.data, {
      id: operator.id,
      name: operator.name,
      email: operator.email,
      farmName: operator.farmName,
    });

    res.status(201).json({
      success: true,
      message: "Harvest batch created successfully.",
      data: batch,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getAllOpenBatchesController: RequestHandler = async (
  _req,
  res,
) => {
  try {
    const batches = await getAllOpenBatches();

    res.status(200).json({
      success: true,
      message: "Harvest batches retrieved successfully.",
      data: batches,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getAllBatchesAdminController: RequestHandler = async (
  _req,
  res,
) => {
  try {
    const batches = await getAllBatchesAdmin();

    res.status(200).json({
      success: true,
      message: "All harvest batches retrieved successfully.",
      data: batches,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getOperatorBatchesController: RequestHandler = async (
  req,
  res,
) => {
  try {
    const batches = await getOperatorBatches(req.authUser!.id);

    res.status(200).json({
      success: true,
      message: "Your harvest batches retrieved successfully.",
      data: batches,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getBatchByIdController: RequestHandler = async (req, res) => {
  const validation = batchIdSchema.safeParse(req.params.id);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid batch ID.",
    });
    return;
  }

  try {
    const batch = await getBatchById(validation.data);

    res.status(200).json({
      success: true,
      message: "Harvest batch retrieved successfully.",
      data: batch,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const updateBatchController: RequestHandler = async (req, res) => {
  const idValidation = batchIdSchema.safeParse(req.params.id);
  const bodyValidation = updateBatchSchema.safeParse(req.body);

  if (!idValidation.success || !bodyValidation.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed.",
      errors: bodyValidation.success
        ? undefined
        : bodyValidation.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const batch = await updateBatch(
      idValidation.data,
      req.authUser!.id,
      bodyValidation.data,
    );

    res.status(200).json({
      success: true,
      message: "Harvest batch updated successfully.",
      data: batch,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const deleteBatchController: RequestHandler = async (req, res) => {
  const validation = batchIdSchema.safeParse(req.params.id);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid batch ID.",
    });
    return;
  }

  try {
    await deleteBatch(validation.data, req.authUser!.id);

    res.status(200).json({
      success: true,
      message: "Harvest batch deleted successfully.",
    });
  } catch (error) {
    handleError(res, error);
  }
};
