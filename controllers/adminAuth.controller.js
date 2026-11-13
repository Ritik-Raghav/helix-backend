import { clearStaffSessionCookie, readStaffSessionToken, setStaffSessionCookie } from "../lib/staffSession.js";
import { completeStaffSignIn, endStaffSession, startStaffSignIn } from "../services/staffAuth.service.js";
import { toStaff } from "../utils/staff.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function postSignIn(req, res) {
  const result = await startStaffSignIn(req.body, requestContext(req));
  if (result.mfaToken) return res.json({ mfaToken: result.mfaToken });
  setStaffSessionCookie(res, result.session);
  res.json({ staff: toStaff(result.staff) });
}

export async function postVerify(req, res) {
  const { staff, session } = await completeStaffSignIn(req.body, requestContext(req));
  setStaffSessionCookie(res, session);
  res.json({ staff: toStaff(staff) });
}

export async function getMe(req, res) {
  res.json({ staff: toStaff(req.staff) });
}

export async function postSignOut(req, res) {
  await endStaffSession(readStaffSessionToken(req), requestContext(req));
  clearStaffSessionCookie(res);
  res.status(204).end();
}

