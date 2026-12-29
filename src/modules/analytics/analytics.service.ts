import mongoose from "mongoose";
import BatchModel from "../../models/batch.model.js";
import CropModel from "../../models/crop.model.js";
import OrderModel from "../../models/order.model.js";
import PaymentModel from "../../models/payment.model.js";
import { PENDING_OPERATOR_FILTER } from "../user/user.service.js";

export const getAdminAnalytics = async () => {
  const db = mongoose.connection.db;

  if (!db) {
    throw new Error("Database connection is unavailable.");
  }

  const users = db.collection("users");
  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [
    totalUsers,
    totalBuyers,
    totalOperators,
    verifiedOperators,
    pendingOperators,
    totalAdmins,
    totalCrops,
    activeCrops,
    totalBatches,
    openBatches,
    dispatchedBatches,
    deliveredBatches,
    cancelledBatches,
    totalOrders,
    orderStatusBreakdown,
    totalPayments,
    paymentStatusBreakdown,
    revenueResult,
    monthlyRevenue,
    recentOrders,
  ] = await Promise.all([
    users.countDocuments({}),
    users.countDocuments({ role: "user" }),
    users.countDocuments({ role: "operator" }),
    users.countDocuments({ role: "operator", isVerified: true }),
    users.countDocuments(PENDING_OPERATOR_FILTER),
    users.countDocuments({ role: "admin" }),

    CropModel.countDocuments({}),
    CropModel.countDocuments({ isActive: true }),

    BatchModel.countDocuments({}),
    BatchModel.countDocuments({ status: "open" }),
    BatchModel.countDocuments({ status: "dispatched" }),
    BatchModel.countDocuments({ status: "delivered" }),
    BatchModel.countDocuments({ status: "cancelled" }),

    OrderModel.countDocuments({}),
    OrderModel.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]),

    PaymentModel.countDocuments({}),
    OrderModel.aggregate([
      {
        $group: {
          _id: "$paymentStatus",
          count: { $sum: 1 },
        },
      },
    ]),

    // Revenue counts successfully paid orders only (refund_pending excluded).
    OrderModel.aggregate([
      { $match: { paymentStatus: "paid" } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalAmount" },
        },
      },
    ]),

    PaymentModel.aggregate([
      { $match: { status: "paid", paidAt: { $gte: sixMonthsAgo, $lte: now } } },
      {
        $lookup: {
          from: "orders",
          localField: "orderId",
          foreignField: "_id",
          as: "order",
        },
      },
      { $unwind: "$order" },
      { $match: { "order.paymentStatus": "paid" } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m",
              date: "$paidAt",
            },
          },
          revenue: { $sum: "$amount" },
          payments: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    OrderModel.find(
      {},
      {
        tranId: 1,
        cropName: 1,
        buyerName: 1,
        buyerEmail: 1,
        operatorName: 1,
        quantityKg: 1,
        totalAmount: 1,
        status: 1,
        paymentStatus: 1,
        createdAt: 1,
      },
    )
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
  ]);

  const formatBreakdown = (items: { _id: string; count: number }[]) =>
    Object.fromEntries(items.map((item) => [item._id, item.count]));

  const rawPaymentStatusBreakdown = formatBreakdown(paymentStatusBreakdown);

  return {
    overview: {
      totalUsers,
      totalBuyers,
      totalOperators,
      verifiedOperators,
      pendingOperators,
      totalAdmins,
      totalCrops,
      activeCrops,
      totalBatches,
      openBatches,
      dispatchedBatches,
      deliveredBatches,
      cancelledBatches,
      totalOrders,
      totalPayments,
      totalRevenue: revenueResult[0]?.totalRevenue ?? 0,
    },
    orderStatusBreakdown: formatBreakdown(orderStatusBreakdown),
    paymentStatusBreakdown: {
      paid: rawPaymentStatusBreakdown.paid ?? 0,
      unpaid: rawPaymentStatusBreakdown.unpaid ?? 0,
      refund_pending: rawPaymentStatusBreakdown.refund_pending ?? 0,
    },
    monthlyRevenue,
    recentOrders,
  };
};
