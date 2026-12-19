import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middleware/auth.middleware.js";
import { getAdminAnalyticsController } from "./analytics.controller.js";

const router = Router();

router.get("/admin", verifyToken, verifyAdmin, getAdminAnalyticsController);

export default router;
