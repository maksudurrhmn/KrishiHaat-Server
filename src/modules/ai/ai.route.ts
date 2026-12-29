import { Router } from "express";
import { verifyToken } from "../../middleware/auth.middleware.js";
import {
  askAIController,
  askAIStreamController,
} from "./ai.controller.js";

const router = Router();

router.post("/ask", verifyToken, askAIController);
router.post("/ask/stream", verifyToken, askAIStreamController);

export default router;
