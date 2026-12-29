import type { RequestHandler } from "express";
import mongoose from "mongoose";
import {
  getAllUsers,
  getPendingOperators,
  getRejectedOperators,
  rejectOperator,
  verifyOperator,
} from "./user.service.js";

const handleError = (res: Parameters<RequestHandler>[1], error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Something went wrong.";

  const statusCode =
    message === "Operator not found."
      ? 404
      : message === "Invalid operator ID."
        ? 400
        : 500;

  res.status(statusCode).json({
    success: false,
    message,
  });
};

export const getPendingOperatorsController: RequestHandler = async (
  _req,
  res,
) => {
  try {
    const operators = await getPendingOperators();

    res.status(200).json({
      success: true,
      message: "Pending operators retrieved successfully.",
      data: operators,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getRejectedOperatorsController: RequestHandler = async (
  _req,
  res,
) => {
  try {
    const operators = await getRejectedOperators();

    res.status(200).json({
      success: true,
      message: "Rejected operators retrieved successfully.",
      data: operators,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const verifyOperatorController: RequestHandler = async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
    res.status(400).json({
      success: false,
      message: "Invalid operator ID.",
    });
    return;
  }

  try {
    const operator = await verifyOperator(id);

    res.status(200).json({
      success: true,
      message: "Operator verified successfully.",
      data: operator,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const rejectOperatorController: RequestHandler = async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
    res.status(400).json({
      success: false,
      message: "Invalid operator ID.",
    });
    return;
  }

  try {
    const operator = await rejectOperator(id);

    res.status(200).json({
      success: true,
      message: "Operator application rejected.",
      data: operator,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getAllUsersController: RequestHandler = async (_req, res) => {
  try {
    const users = await getAllUsers();

    res.status(200).json({
      success: true,
      message: "Users retrieved successfully.",
      data: users,
    });
  } catch (error) {
    handleError(res, error);
  }
};
