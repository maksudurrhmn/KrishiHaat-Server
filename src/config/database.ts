import mongoose from "mongoose";
import { MongoClient } from "mongodb";

import { env } from "./env.js";

export const mongoClient = new MongoClient(env.MONGODB_URI);

export const connectDatabase = async (): Promise<void> => {
  await Promise.all([mongoose.connect(env.MONGODB_URI), mongoClient.connect()]);

  console.log(`Mongoose connected: ${mongoose.connection.name}`);
  console.log(`MongoDB client connected: ${mongoClient.db().databaseName}`);
};
