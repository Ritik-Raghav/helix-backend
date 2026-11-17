import { AppError } from "../lib/errors.js";

export function notFound(_req, res) {
  res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: err.message,
      code: err.code,
      ...(err.field && { field: err.field }),
      ...(err.retryAfter && { retryAfter: err.retryAfter }),
      ...(err.issues && { issues: err.issues }),
    });
  }

  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body is not valid JSON.", code: "INVALID_JSON" });
  }

  console.error(`[${req.method} ${req.originalUrl}]`, err);
  res.status(500).json({ error: "Something went wrong. Please try again.", code: "INTERNAL_ERROR" });
}
