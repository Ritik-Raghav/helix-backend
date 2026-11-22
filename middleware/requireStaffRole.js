import { AppError } from "../lib/errors.js";

export function requireStaffRole(...roles) {
  return (req, _res, next) => {
    if (!req.staff || !roles.includes(req.staff.role)) {
      throw new AppError(403, "FORBIDDEN", "Only an administrator can do this.");
    }
    next();
  };
}
