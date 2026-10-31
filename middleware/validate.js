import { AppError } from "../lib/errors.js";

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const error = new AppError(400, "VALIDATION_ERROR", "Some details are missing or invalid.");
      error.issues = result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }));
      return next(error);
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query ?? {});
    if (!result.success) {
      const error = new AppError(400, "VALIDATION_ERROR", "Some details are missing or invalid.");
      error.issues = result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }));
      return next(error);
    }
    req.validatedQuery = result.data;
    next();
  };
}

export function validateParams(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) return next(new AppError(404, "NOT_FOUND", "Not found"));
    next();
  };
}
