import { getPlan, getProgramme, getProgrammesHub, setTaskDone } from "../services/programmes.service.js";
import { toPlan, toProgrammeDetail, toProgrammesHub } from "../utils/programmes.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getHub(req, res) {
  res.json(toProgrammesHub(await getProgrammesHub(req.guest)));
}

export async function getOne(req, res) {
  res.json(toProgrammeDetail(await getProgramme(req.guest, req.params.slug)));
}

export async function getMyPlan(req, res) {
  res.json(toPlan(await getPlan(req.guest)));
}

export async function patchTask(req, res) {
  res.json(toPlan(await setTaskDone(req.guest, req.params.taskId, req.body.done, requestContext(req))));
}
