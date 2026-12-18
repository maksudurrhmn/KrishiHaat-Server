import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";

import { mongoClient } from "../config/database.js";
import { verifyJwt } from "../config/jwt.js";

interface AuthUserDocument {
  _id: ObjectId | string;
  name?: string;
  email?: string;
  role?: string;
  isVerified?: boolean;
  phone?: string;
  district?: string;
  address?: string;
  farmName?: string;
}

const usersCollection = mongoClient.db().collection<AuthUserDocument>("users");

// Verify JWT and load the current user from MongoDB.
export const verifyToken: RequestHandler = async (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      message: "Authentication token is required.",
    });
    return;
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    res.status(401).json({
      success: false,
      message: "Authentication token is required.",
    });
    return;
  }

  let subject: string;

  try {
    const { payload } = await verifyJwt(token);

    if (!payload.sub) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
      return;
    }

    subject = payload.sub;
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token.",
    });
    return;
  }

  try {
    const idFilter = /^[a-f\d]{24}$/i.test(subject)
      ? { $in: [new ObjectId(subject), subject] }
      : { $in: [subject] };

    const user = await usersCollection.findOne({
      _id: idFilter,
    });

    if (!user) {
      res.status(401).json({
        success: false,
        message: "User account not found.",
      });
      return;
    }

    const role = user.role;

    if (role !== "user" && role !== "operator" && role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Invalid account permissions.",
      });
      return;
    }

    req.authUser = {
      id: subject,
      name: String(user.name ?? ""),
      email: String(user.email ?? ""),
      role,
      isVerified: user.isVerified === true,
      ...(typeof user.phone === "string" && { phone: user.phone }),
      ...(typeof user.district === "string" && { district: user.district }),
      ...(typeof user.address === "string" && { address: user.address }),
      ...(typeof user.farmName === "string" && { farmName: user.farmName }),
    };

    next();
  } catch (error) {
    next(error);
  }
};

// Buyer-only authorization.
export const verifyUser: RequestHandler = (req, res, next) => {
  if (req.authUser?.role !== "user") {
    res.status(403).json({
      success: false,
      message: "Access denied. Buyer permission required.",
    });
    return;
  }

  next();
};

// Operator-only authorization.
export const verifyOperator: RequestHandler = (req, res, next) => {
  if (req.authUser?.role !== "operator") {
    res.status(403).json({
      success: false,
      message: "Access denied. Operator permission required.",
    });
    return;
  }

  next();
};

// Verified operator authorization for restricted operations.
export const verifyVerifiedOperator: RequestHandler = (req, res, next) => {
  if (req.authUser?.role !== "operator") {
    res.status(403).json({
      success: false,
      message: "Access denied. Operator permission required.",
    });
    return;
  }

  if (!req.authUser.isVerified) {
    res.status(403).json({
      success: false,
      message: "Your operator account is not verified yet.",
    });
    return;
  }

  next();
};

// Admin-only authorization.
export const verifyAdmin: RequestHandler = (req, res, next) => {
  if (req.authUser?.role !== "admin") {
    res.status(403).json({
      success: false,
      message: "Access denied. Admin permission required.",
    });
    return;
  }

  next();
};
