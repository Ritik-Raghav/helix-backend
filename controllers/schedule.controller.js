import { acknowledgeChanges, getScheduleItem, listSchedule } from "../services/schedule.service.js";
import { toIcs, toSchedule, toScheduleDetail } from "../utils/schedule.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getSchedule(req, res) {
  res.json(toSchedule(await listSchedule(req.guest, req.validatedQuery)));
}

export async function getItem(req, res) {
  res.json(toScheduleDetail(await getScheduleItem(req.guest, req.params.appointmentId)));
}

export async function postAcknowledge(req, res) {
  res.json(toScheduleDetail(await acknowledgeChanges(req.guest, req.params.appointmentId, requestContext(req))));
}

export async function getCalendarFile(req, res) {
  const item = await getScheduleItem(req.guest, req.params.appointmentId);
  res.set({
    "Content-Type": "text/calendar; charset=utf-8",
    "Content-Disposition": 'attachment; filename="helixa-appointment.ics"',
    "Cache-Control": "private, no-store",
  });
  res.send(toIcs(item));
}
