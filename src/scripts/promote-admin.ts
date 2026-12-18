import "dotenv/config";

import { MongoClient } from "mongodb";
import { env } from "../config/env.js";

const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error("Usage: npm run admin:promote -- <email>");
  process.exit(1);
}

const client = new MongoClient(env.MONGODB_URI);

const promoteAdmin = async () => {
  try {
    await client.connect();

    const users = client.db().collection("users");

    const result = await users.updateOne(
      { email, role: "user" },
      {
        $set: {
          role: "admin",
          updatedAt: new Date(),
        },
      },
    );

    if (result.matchedCount === 0) {
      const existingUser = await users.findOne(
        { email },
        { projection: { email: 1, role: 1 } },
      );

      if (!existingUser) {
        console.error("User not found.");
      } else {
        console.error(
          `User was not promoted. Current role: ${existingUser.role}`,
        );
      }

      process.exitCode = 1;
      return;
    }

    console.log(`Successfully promoted ${email} to admin.`);
  } catch (error) {
    console.error("Admin promotion failed:", error);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
};

await promoteAdmin();
