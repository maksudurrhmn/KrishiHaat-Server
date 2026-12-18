import mongoose from "mongoose";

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
    .find(
      {
        role: "operator",
        isVerified: false,
      },
      {
        projection: {
          _id: 1,
          name: 1,
          email: 1,
          phone: 1,
          district: 1,
          address: 1,
          farmName: 1,
          isVerified: 1,
          createdAt: 1,
        },
      },
    )
    .sort({ createdAt: -1 })
    .toArray();
};

export const updateOperatorVerification = async (
  userId: string,
  isVerified: boolean,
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
    },
  });

  return operator;
};

export const verifyOperator = async (userId: string) => {
  return updateOperatorVerification(userId, true);
};

export const rejectOperator = async (userId: string) => {
  return updateOperatorVerification(userId, false);
};
