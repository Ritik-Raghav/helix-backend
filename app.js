import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import helmet from "helmet";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { apiRouter } from "./routes/index.js";

const app = express();

app.set("trust proxy", "loopback");

app.use(helmet());
const allowedOrigins = new Set([env.FRONTEND_ORIGIN, env.ADMIN_ORIGIN, ...env.CORS_EXTRA_ORIGINS].map((origin) => origin.replace(/\/+$/, "")));
const isLocalDevelopment = (origin) => !env.isProduction && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

app.use(
  cors({
    origin: (origin, done) => done(null, !origin || allowedOrigins.has(origin) || isLocalDevelopment(origin)),
    credentials: true,
  }),
);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api", apiRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
