import {
  bookConsultation,
  cancelConsultation,
  getConsultation,
  getConsultationsHub,
  joinConsultation,
  listAvailableSlots,
  requestPhoneFallback,
  rescheduleConsultation,
} from "../services/consultation.service.js";
import {
  toConsultationDetail,
  toConsultationsHub,
  toJoinResponse,
  toPhoneFallbackResponse,
} from "../utils/consultation.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getHub(req, res) {
  res.json(toConsultationsHub(await getConsultationsHub(req.guest)));
}

export async function getSlots(req, res) {
  res.json(await listAvailableSlots(req.guest, req.validatedQuery));
}

export async function postConsultation(req, res) {
  res.status(201).json(toConsultationDetail(await bookConsultation(req.guest, req.body, requestContext(req))));
}

export async function getOne(req, res) {
  res.json(toConsultationDetail(await getConsultation(req.guest, req.params.consultationId)));
}

export async function postReschedule(req, res) {
  const consultation = await rescheduleConsultation(req.guest, req.params.consultationId, req.body, requestContext(req));
  res.json(toConsultationDetail(consultation));
}

export async function postCancel(req, res) {
  res.json(toConsultationDetail(await cancelConsultation(req.guest, req.params.consultationId, requestContext(req))));
}

export async function postJoin(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.json(toJoinResponse(await joinConsultation(req.guest, req.params.consultationId, requestContext(req))));
}

export async function postPhoneFallback(req, res) {
  const consultation = await requestPhoneFallback(req.guest, req.params.consultationId, requestContext(req));
  res.json(toPhoneFallbackResponse(consultation, req.guest));
}
