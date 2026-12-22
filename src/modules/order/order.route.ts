import { Router } from "express";
import {
  verifyToken,
  verifyUser,
  verifyOperator,
  verifyVerifiedOperator,
} from "../../middleware/auth.middleware.js";
import {
  createOrderController,
  getBuyerOrdersController,
  getOperatorOrdersController,
  getOrderByIdController,
  updateOperatorOrderStatusController,
} from "./order.controller.js";

const router = Router();

// Buyer: Create an order
router.post("/", verifyToken, verifyUser, createOrderController);

// Buyer: Get own orders
router.get("/my", verifyToken, verifyUser, getBuyerOrdersController);

// Operator: Get orders for their harvest batches
router.get(
  "/operator/my",
  verifyToken,
  verifyOperator,
  getOperatorOrdersController,
);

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
