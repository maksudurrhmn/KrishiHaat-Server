import mongoose from "mongoose";

export const OPERATOR_APPLICATION_STATUSES = [
  "pending",
  "verified",
  "rejected",
] as const;

export type OperatorApplicationStatus =
  (typeof OPERATOR_APPLICATION_STATUSES)[number];

// ponytail: legacy unverified operators predate applicationStatus and are
// treated as pending; verified operators are excluded by isVerified: false.
export const PENDING_OPERATOR_FILTER = {
  role: "operator",
  isVerified: false,
  $or: [
    { applicationStatus: { $exists: false } },
    { applicationStatus: null },
    { applicationStatus: "pending" },
  ],
};

export const REJECTED_OPERATOR_FILTER = {
  role: "operator",
  applicationStatus: "rejected",
};

const OPERATOR_APPLICATION_PROJECTION = {
  _id: 1,
  name: 1,
  email: 1,
  phone: 1,
  district: 1,
  address: 1,
  farmName: 1,
  isVerified: 1,
  applicationStatus: 1,
  createdAt: 1,
};

const USER_PROJECTION = {
  _id: 1,
  name: 1,
  email: 1,
  role: 1,
  phone: 1,
  district: 1,
  address: 1,
  farmName: 1,
  isVerified: 1,
  applicationStatus: 1,
  createdAt: 1,
  updatedAt: 1,
};

const getUsersCollection = () => {
  const db = mongoose.connection.db;

  if (!db) {
    throw new Error("Database connection is unavailable.");
  }

  return db.collection("users");
};

const getUserIdFilter = (userId: string) => {
  const ids: (string | mongoose.Types.ObjectId)[] = [userId];

  if (mongoose.isValidObjectId(userId)) {
    ids.push(new mongoose.Types.ObjectId(userId));
  }

  return { _id: { $in: ids } };
};

export const getPendingOperators = async () => {
  const users = getUsersCollection();

  return users
    .find(PENDING_OPERATOR_FILTER, {
      projection: OPERATOR_APPLICATION_PROJECTION,
    })
    .sort({ createdAt: -1 })
    .toArray();
};

export const getRejectedOperators = async () => {
  const users = getUsersCollection();

  return users
    .find(REJECTED_OPERATOR_FILTER, {
      projection: OPERATOR_APPLICATION_PROJECTION,
    })
    .sort({ createdAt: -1 })
    .toArray();
};

export const updateOperatorVerification = async (
  userId: string,
  isVerified: boolean,
  applicationStatus: OperatorApplicationStatus,
) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new Error("Invalid operator ID.");
  }

  const users = getUsersCollection();

  const filter = {
    ...getUserIdFilter(userId),
    role: "operator",
  } as Parameters<typeof users.updateOne>[0];

  const result = await users.updateOne(filter, {
    $set: {
      isVerified,
      applicationStatus,
      updatedAt: new Date(),
    },
  });

  if (result.matchedCount === 0) {
    throw new Error("Operator not found.");
  }

  const operator = await users.findOne(filter, {
    projection: {
      _id: 1,
      name: 1,
      email: 1,
      phone: 1,
      district: 1,
      farmName: 1,
      isVerified: 1,
      applicationStatus: 1,
    },
  });

  return operator;
};

export const verifyOperator = async (userId: string) => {
  return updateOperatorVerification(userId, true, "verified");
};

export const rejectOperator = async (userId: string) => {
  return updateOperatorVerification(userId, false, "rejected");
};

export const getAllUsers = async () => {
  const users = getUsersCollection();
  return users
    .find({}, { projection: USER_PROJECTION })
    .sort({ createdAt: -1 })
    .toArray();
};
