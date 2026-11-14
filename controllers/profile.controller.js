import {
  changePassword,
  listSessions,
  revokeOtherSessions,
  revokeSessionById,
} from "../services/accountSecurity.service.js";
import { acceptUpdatedConsents, getConsentOverview, setOptionalConsent } from "../services/consent.service.js";
import {
  cancelClosure,
  cancelRouteChange,
  getProfile,
  removeAddress,
  requestClosure,
  requestContext,
  requestDataExport,
  requestRouteChange,
  saveAddress,
  updateContact,
  updateNotifications,
} from "../services/profile.service.js";
import { toAuthUser } from "../utils/guest.mapper.js";
import { toConsentOverview, toProfile, toSessions } from "../utils/profile.mapper.js";

const sendProfile = async (req, res, guest = req.guest) => res.json(toProfile(await getProfile(guest)));

export const getProfileOverview = (req, res) => sendProfile(req, res);

export async function patchContact(req, res) {
  const guest = await updateContact(req.guest, req.body, requestContext(req));
  res.json({ profile: toProfile(await getProfile(guest)), user: toAuthUser(guest) });
}

export async function putAddress(req, res) {
  await saveAddress(req.guest, req.params.type, req.body, requestContext(req));
  await sendProfile(req, res);
}

export async function deleteAddress(req, res) {
  await removeAddress(req.guest, req.params.type, requestContext(req));
  await sendProfile(req, res);
}

export async function putNotifications(req, res) {
  await updateNotifications(req.guest, req.body, requestContext(req));
  await sendProfile(req, res);
}

const sendConsents = async (req, res) => res.json(toConsentOverview(await getConsentOverview(req.guest)));

export const getConsents = (req, res) => sendConsents(req, res);

export async function putConsent(req, res) {
  await setOptionalConsent(req.guest, req.params.key, req.body.accepted, requestContext(req));
  await sendConsents(req, res);
}

export async function postConsentReview(req, res) {
  await acceptUpdatedConsents(req.guest, req.body.version, requestContext(req));
  await sendConsents(req, res);
}

const sendSessions = async (req, res) => res.json({ sessions: toSessions(await listSessions(req.guest), req.session.id) });

export const getSessions = (req, res) => sendSessions(req, res);

export async function deleteSession(req, res) {
  await revokeSessionById(req.guest, req.session.id, req.params.sessionId, requestContext(req));
  await sendSessions(req, res);
}

export async function postRevokeOtherSessions(req, res) {
  await revokeOtherSessions(req.guest, req.session.id, requestContext(req));
  await sendSessions(req, res);
}

export async function postPassword(req, res) {
  await changePassword(req.guest, req.session.id, req.body, requestContext(req));
  await sendSessions(req, res);
}

export async function postRouteChange(req, res) {
  await requestRouteChange(req.guest, req.body, requestContext(req));
  await sendProfile(req, res);
}

export async function deleteRouteChange(req, res) {
  await cancelRouteChange(req.guest, requestContext(req));
  await sendProfile(req, res);
}

export async function postExport(req, res) {
  await requestDataExport(req.guest, requestContext(req));
  await sendProfile(req, res);
}

export async function postClosure(req, res) {
  await requestClosure(req.guest, req.body, requestContext(req));
  await sendProfile(req, res);
}

export async function deleteClosure(req, res) {
  await cancelClosure(req.guest, requestContext(req));
  await sendProfile(req, res);
}
