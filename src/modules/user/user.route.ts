import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middleware/auth.middleware.js";
import {
  getAllUsersController,
  getPendingOperatorsController,
  getRejectedOperatorsController,
  rejectOperatorController,
  verifyOperatorController,
} from "./user.controller.js";

const router = Router();

router.use(verifyToken, verifyAdmin);

router.get("/admin/all", getAllUsersController);
router.get("/admin/pending-operators", getPendingOperatorsController);
router.get("/admin/rejected-operators", getRejectedOperatorsController);
router.patch("/admin/operators/:id/verify", verifyOperatorController);
router.patch("/admin/operators/:id/reject", rejectOperatorController);

export default router;
