import {
  completeConsultation,
  getStaffConsultation,
  listStaffConsultations,
  markDelayed,
  publishNote,
  saveNoteDraft,
  startConsultation,
} from "../services/staffConsultation.service.js";
import { toStaffConsultationDetail, toStaffConsultationList } from "../utils/staffConsultation.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });
const id = (req) => req.params.consultationId;

const detail = async (req) => toStaffConsultationDetail(await getStaffConsultation(req.staff, id(req), requestContext(req)));

export async function getList(req, res) {
  res.json(toStaffConsultationList(await listStaffConsultations(req.staff, req.validatedQuery)));
}

export async function getOne(req, res) {
  res.set("Cache-Control", "no-store");
  res.json(await detail(req));
}

export async function postStart(req, res) {
  const { video } = await startConsultation(req.staff, id(req), requestContext(req));
  res.set("Cache-Control", "no-store");
  res.json({ consultation: await detail(req), video });
}

export async function postDelay(req, res) {
  await markDelayed(req.staff, id(req), requestContext(req));
  res.json(await detail(req));
}

export async function postComplete(req, res) {
  await completeConsultation(req.staff, id(req), requestContext(req));
  res.json(await detail(req));
}

export async function putNotes(req, res) {
  await saveNoteDraft(req.staff, id(req), req.body, requestContext(req));
  res.json(await detail(req));
}

export async function postPublishNotes(req, res) {
  await publishNote(req.staff, id(req), requestContext(req));
  res.json(await detail(req));
}
