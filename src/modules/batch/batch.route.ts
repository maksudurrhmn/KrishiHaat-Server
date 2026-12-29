import { Router } from "express";
import {
  verifyToken,
  verifyOperator,
  verifyVerifiedOperator,
  verifyAdmin,
} from "../../middleware/auth.middleware.js";

import {
  createBatchController,
  deleteBatchController,
  getAllBatchesAdminController,
  getAllOpenBatchesController,
  getBatchByIdController,
  getOperatorBatchesController,
  updateBatchController,
  updateBatchStatusController,
} from "./batch.controller.js";

const router = Router();

// Admin: Get all batches
router.get(
  "/admin/all",
  verifyToken,
  verifyAdmin,
  getAllBatchesAdminController,
);

// Operator: Get own batches
router.get(
  "/operator/my",
  verifyToken,
  verifyOperator,
  getOperatorBatchesController,
);

// Public: Get all open batches
router.get("/", getAllOpenBatchesController);

// Operator: Create batch (verified operators only)
router.post("/", verifyToken, verifyVerifiedOperator, createBatchController);

// Operator: Activate/deactivate own batch (verified operators only)
router.patch(
  "/:id/status",
  verifyToken,
  verifyVerifiedOperator,
  updateBatchStatusController,
);

// Operator: Update own batch (verified operators only)
router.patch(
  "/:id",
  verifyToken,
  verifyVerifiedOperator,
  updateBatchController,
);

// Operator: Delete own batch (verified operators only)
router.delete(
  "/:id",
  verifyToken,
  verifyVerifiedOperator,
  deleteBatchController,
);

// Public: Get batch details
router.get("/:id", getBatchByIdController);

export default router;
