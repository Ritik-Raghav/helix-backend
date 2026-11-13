import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { findLiveStaffSession, readStaffSessionToken } from "../lib/staffSession.js";

export function requireStaff(...roles) {
  return async (req, _res, next) => {
    const session = await findLiveStaffSession(prisma, readStaffSessionToken(req));
    if (!session) throw new AppError(401, "UNAUTHENTICATED", "Please sign in to continue.");
    if (!session.staff.active) throw new AppError(403, "STAFF_INACTIVE", "This staff account is no longer active.");
    if (roles.length && !roles.includes(session.staff.role)) {
      throw new AppError(403, "FORBIDDEN", "You don't have access to this area.");
    }
    req.staffSession = session;
    req.staff = session.staff;
    next();
  };
}
