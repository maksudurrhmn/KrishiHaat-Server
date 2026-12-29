import { Router } from "express";
import {
  verifyAdmin,
  verifyOperator,
  verifyToken,
  verifyUser,
  verifyVerifiedOperator,
} from "../../middleware/auth.middleware.js";
import {
  cancelOrderController,
  createOrderController,
  getAdminOrderSummaryController,
  getAllOrdersAdminController,
  getBuyerOrderSummaryController,
  getBuyerOrdersController,
  getOperatorOrderSummaryController,
  getOperatorOrdersController,
  getOrderByIdController,
  updateOperatorOrderStatusController,
} from "./order.controller.js";

const router = Router();

// Buyer: Create an order
router.post("/", verifyToken, verifyUser, createOrderController);

// Buyer: Get own orders
router.get("/my", verifyToken, verifyUser, getBuyerOrdersController);

// Buyer: Get own paid-order summary
router.get(
  "/my/summary",
  verifyToken,
  verifyUser,
  getBuyerOrderSummaryController,
);

// Operator: Get orders for their harvest batches
router.get(
  "/operator/my",
  verifyToken,
  verifyOperator,
  getOperatorOrdersController,
);

// Operator: Get own paid-order revenue summary
router.get(
  "/operator/summary",
  verifyToken,
  verifyOperator,
  getOperatorOrderSummaryController,
);

// Admin: Get all orders
router.get("/admin/all", verifyToken, verifyAdmin, getAllOrdersAdminController);

// Admin: Get paid-order platform summary
router.get(
  "/admin/summary",
  verifyToken,
  verifyAdmin,
  getAdminOrderSummaryController,
);

// Buyer or Operator: Cancel own order (rules enforced in service)
router.patch("/:id/cancel", verifyToken, cancelOrderController);

// Operator: Update status of an order in their own batches (verified only)
router.patch(
  "/:id/status",
  verifyToken,
  verifyVerifiedOperator,
  updateOperatorOrderStatusController,
);

// Buyer / Operator / Admin: Get an authorized order
router.get("/:id", verifyToken, getOrderByIdController);

export default router;
