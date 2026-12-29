import type { RequestHandler } from "express";
import {
  createOrderSchema,
  orderIdSchema,
  updateOrderStatusSchema,
} from "./order.validation.js";
import {
  cancelOrder,
  createOrder,
  getAdminOrderSummary,
  getAllOrdersAdmin,
  getBuyerOrderSummary,
  getBuyerOrders,
  getOperatorOrderSummary,
  getOperatorOrders,
  getOrderById,
  updateOperatorOrderStatus,
} from "./order.service.js";

const handleError = (res: Parameters<RequestHandler>[1], error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Something went wrong.";

  const statusCode =
    message === "Order not found."
      ? 404
      : message === "Invalid order ID." || message === "Invalid batch ID."
        ? 400
        : message.includes("unavailable") ||
            message.includes("transition") ||
            message.includes("expired") ||
            message.includes("Minimum order") ||
            message.includes("Only") ||
            message.includes("Please complete") ||
            message.includes("already cancelled") ||
            message.includes("cannot be cancelled") ||
            message.includes("cancel order endpoint")
          ? 409
          : 500;

  res.status(statusCode).json({
    success: false,
    message,
  });
};

export const createOrderController: RequestHandler = async (req, res) => {
  const validation = createOrderSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed.",
      errors: validation.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const buyer = req.authUser!;

    const order = await createOrder(validation.data, {
      id: buyer.id,
      name: buyer.name,
      email: buyer.email,
      phone: buyer.phone,
      district: buyer.district,
      address: buyer.address,
    });

    res.status(201).json({
      success: true,
      message: "Order created successfully. Please complete payment.",
      data: order,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getBuyerOrdersController: RequestHandler = async (req, res) => {
  try {
    const orders = await getBuyerOrders(req.authUser!.id);

    res.status(200).json({
      success: true,
      message: "Your orders retrieved successfully.",
      data: orders,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getOperatorOrdersController: RequestHandler = async (req, res) => {
  try {
    const orders = await getOperatorOrders(req.authUser!.id);

    res.status(200).json({
      success: true,
      message: "Operator orders retrieved successfully.",
      data: orders,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const updateOperatorOrderStatusController: RequestHandler = async (
  req,
  res,
) => {
  const idValidation = orderIdSchema.safeParse(req.params.id);
  const bodyValidation = updateOrderStatusSchema.safeParse(req.body);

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
    const order = await updateOperatorOrderStatus(
      idValidation.data,
      req.authUser!.id,
      bodyValidation.data,
    );

    res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      data: order,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getOrderByIdController: RequestHandler = async (req, res) => {
  const validation = orderIdSchema.safeParse(req.params.id);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid order ID.",
    });
    return;
  }

  try {
    const order = await getOrderById(validation.data);

    // Users may only access their own orders.
    // Operators may only access orders belonging to them.
    const currentUser = req.authUser!;

    const isBuyer = order.buyerId === currentUser.id;
    const isOperator =
      currentUser.role === "operator" && order.operatorId === currentUser.id;
    const isAdmin = currentUser.role === "admin";

    if (!isBuyer && !isOperator && !isAdmin) {
      res.status(403).json({
        success: false,
        message: "You are not allowed to access this order.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Order retrieved successfully.",
      data: order,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const cancelOrderController: RequestHandler = async (req, res) => {
  const validation = orderIdSchema.safeParse(req.params.id);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid order ID.",
    });
    return;
  }

  const actor = req.authUser!;

  if (actor.role === "operator" && !actor.isVerified) {
    res.status(403).json({
      success: false,
      message: "Your operator account is not verified yet.",
    });
    return;
  }

  if (actor.role !== "user" && actor.role !== "operator") {
    res.status(403).json({
      success: false,
      message: "Only buyers and operators can cancel orders.",
    });
    return;
  }

  try {
    const order = await cancelOrder(validation.data, {
      id: actor.id,
      role: actor.role,
    });

    res.status(200).json({
      success: true,
      message: "Order cancelled successfully.",
      data: order,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getBuyerOrderSummaryController: RequestHandler = async (
  req,
  res,
) => {
  try {
    const summary = await getBuyerOrderSummary(req.authUser!.id);

    res.status(200).json({
      success: true,
      message: "Buyer order summary retrieved successfully.",
      data: summary,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getOperatorOrderSummaryController: RequestHandler = async (
  req,
  res,
) => {
  try {
    const summary = await getOperatorOrderSummary(req.authUser!.id);

    res.status(200).json({
      success: true,
      message: "Operator order summary retrieved successfully.",
      data: summary,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getAllOrdersAdminController: RequestHandler = async (_req, res) => {
  try {
    const orders = await getAllOrdersAdmin();

    res.status(200).json({
      success: true,
      message: "All orders retrieved successfully.",
      data: orders,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const getAdminOrderSummaryController: RequestHandler = async (
  _req,
  res,
) => {
  try {
    const summary = await getAdminOrderSummary();

    res.status(200).json({
      success: true,
      message: "Admin order summary retrieved successfully.",
      data: summary,
    });
  } catch (error) {
    handleError(res, error);
  }
};
