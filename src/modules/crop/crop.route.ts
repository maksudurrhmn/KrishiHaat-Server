import { Router } from "express";

import { verifyToken, verifyAdmin } from "../../middleware/auth.middleware.js";

import {
  createCropController,
  getAllCropsController,
  getAllCropsAdminController,
  getCropByIdController,
  updateCropController,
  deleteCropController,
} from "./crop.controller.js";

const router = Router();

// Public routes
router.get("/", getAllCropsController);
router.get("/:id", getCropByIdController);

// Admin-only routes
router.get("/admin/all", verifyToken, verifyAdmin, getAllCropsAdminController);
router.post("/", verifyToken, verifyAdmin, createCropController);
router.patch("/:id", verifyToken, verifyAdmin, updateCropController);
router.delete("/:id", verifyToken, verifyAdmin, deleteCropController);

export default router;
