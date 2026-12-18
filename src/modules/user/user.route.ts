import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middleware/auth.middleware.js";
import {
  getPendingOperatorsController,
  verifyOperatorController,
  rejectOperatorController,
} from "./user.controller.js";

const router = Router();

router.use(verifyToken, verifyAdmin);

router.get("/admin/pending-operators", getPendingOperatorsController);
router.patch("/admin/operators/:id/verify", verifyOperatorController);
router.patch("/admin/operators/:id/reject", rejectOperatorController);

export default router;
