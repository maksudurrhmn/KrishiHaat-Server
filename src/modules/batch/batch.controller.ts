import type { RequestHandler } from "express";
import {
  batchIdSchema,
  createBatchSchema,
  updateBatchSchema,
  updateBatchStatusSchema,
} from "./batch.validation.js";
import {
  createBatch,
  deleteBatch,
  getAllBatchesAdmin,
  getAllOpenBatches,
  getBatchById,
  getOperatorBatches,
  updateBatch,
  updateBatchStatus,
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
  req,
  res,
) => {
  try {
    const status = req.query.status;
    if (status !== undefined && status !== "open" && status !== "closed") {
      res.status(400).json({
        success: false,
        message: "Status filter must be 'open' or 'closed'.",
      });
      return;
    }

    const batches = await getAllBatchesAdmin(status);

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

export const updateBatchStatusController: RequestHandler = async (req, res) => {
  const idValidation = batchIdSchema.safeParse(req.params.id);
  const bodyValidation = updateBatchStatusSchema.safeParse(req.body);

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
    const batch = await updateBatchStatus(
      idValidation.data,
      req.authUser!.id,
      bodyValidation.data.status,
    );

    res.status(200).json({
      success: true,
      message: "Batch status updated successfully.",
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
