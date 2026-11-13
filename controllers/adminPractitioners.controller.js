import {
  addTimeOff,
  createPractitioner,
  getPractitioner,
  getPractitionerPhotoForStaff,
  listPractitioners,
  removePhoto,
  removeTimeOff,
  replaceHours,
  savePhoto,
  updatePractitioner,
} from "../services/practitioner.service.js";
import { toPractitionerDetail, toPractitionerList } from "../utils/practitioner.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });
const id = (req) => req.params.practitionerId;

export async function getList(req, res) {
  res.json(toPractitionerList(await listPractitioners(req.validatedQuery)));
}

export async function getOne(req, res) {
  res.json(toPractitionerDetail(await getPractitioner(id(req))));
}

export async function postPractitioner(req, res) {
  res.status(201).json(toPractitionerDetail(await createPractitioner(req.staff, req.body, requestContext(req))));
}

export async function patchPractitioner(req, res) {
  res.json(toPractitionerDetail(await updatePractitioner(req.staff, id(req), req.body, requestContext(req))));
}

export async function putHours(req, res) {
  res.json(toPractitionerDetail(await replaceHours(req.staff, id(req), req.body, requestContext(req))));
}

export async function postTimeOff(req, res) {
  const { practitioner, clashes } = await addTimeOff(req.staff, id(req), req.body, requestContext(req));
  res.status(201).json({ practitioner: toPractitionerDetail(practitioner), clashes });
}

export async function deleteTimeOff(req, res) {
  res.json(toPractitionerDetail(await removeTimeOff(req.staff, id(req), req.params.timeOffId, requestContext(req))));
}

export async function putPhoto(req, res) {
  res.json(toPractitionerDetail(await savePhoto(req.staff, id(req), req.file, requestContext(req))));
}

export async function deletePhoto(req, res) {
  res.json(toPractitionerDetail(await removePhoto(req.staff, id(req), requestContext(req))));
}

export async function getPhoto(req, res) {
  const { bytes, mimeType } = await getPractitionerPhotoForStaff(id(req));
  res.set({ "Content-Type": mimeType, "Cache-Control": "private, max-age=86400", "Cross-Origin-Resource-Policy": "cross-origin" });
  res.send(bytes);
}
