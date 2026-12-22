import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middleware/auth.middleware.js";
import {
  getPendingOperatorsController,
  getRejectedOperatorsController,
  verifyOperatorController,
  rejectOperatorController,
} from "./user.controller.js";

const router = Router();

router.use(verifyToken, verifyAdmin);

router.get("/admin/pending-operators", getPendingOperatorsController);
router.get("/admin/rejected-operators", getRejectedOperatorsController);
router.patch("/admin/operators/:id/verify", verifyOperatorController);
router.patch("/admin/operators/:id/reject", rejectOperatorController);

export default router;
