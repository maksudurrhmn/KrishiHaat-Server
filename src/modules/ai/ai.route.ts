import { Router } from "express";
import { verifyToken } from "../../middleware/auth.middleware.js";
import { askAIController } from "./ai.controller.js";

const router = Router();

router.post("/ask", verifyToken, askAIController);

export default router;
