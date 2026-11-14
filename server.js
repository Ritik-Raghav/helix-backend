import "dotenv/config";
import app from "./app.js";
import { env } from "./config/env.js";
import prisma from "./lib/prisma.js";
import { storageDescription } from "./lib/storage.js";

const server = app.listen(env.PORT, async () => {
  console.log(`Server running on http://localhost:${env.PORT}`);
  console.log(`File storage: ${storageDescription()}`);
  try {
    await prisma.$connect();
    console.log("Database connected");
  } catch (err) {
    console.error("Database connection failed:", err.message);
  }
});

const shutdown = async () => {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
