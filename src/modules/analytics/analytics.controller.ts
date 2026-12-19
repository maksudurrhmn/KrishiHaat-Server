import type { Request, Response } from "express";
import { getAdminAnalytics } from "./analytics.service.js";

export const getAdminAnalyticsController = async (
  _req: Request,
  res: Response,
) => {
  try {
    const analytics = await getAdminAnalytics();

    return res.status(200).json({
      success: true,
      message: "Admin analytics retrieved successfully.",
      data: analytics,
    });
  } catch (error) {
    console.error("Admin analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve admin analytics.",
    });
  }
};
