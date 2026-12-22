import { Router } from "express";
import { verifyToken, verifyUser } from "../../middleware/auth.middleware.js";
import { createCheckoutSessionController } from "./payment.controller.js";

const router = Router();

router.post(
  "/create-checkout-session",
  verifyToken,
  verifyUser,
  createCheckoutSessionController,
);

export default router;
