import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function requireAdminOrigin(req, _res, next) {
  const origin = req.get("origin");
  if (SAFE_METHODS.has(req.method) || !origin || origin === env.ADMIN_ORIGIN) return next();
  next(new AppError(403, "FORBIDDEN_ORIGIN", "This request isn't allowed from here."));
}
