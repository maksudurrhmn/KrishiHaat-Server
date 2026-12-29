import { Router } from "express";
import { verifyToken, verifyUser } from "../../middleware/auth.middleware.js";
import {
  createCheckoutSessionController,
  verifyCheckoutSessionController,
} from "./payment.controller.js";

const router = Router();

router.get(
  "/verify-session",
  verifyToken,
  verifyUser,
  verifyCheckoutSessionController,
);

router.post(
  "/create-checkout-session",
  verifyToken,
  verifyUser,
  createCheckoutSessionController,
);

export default router;
