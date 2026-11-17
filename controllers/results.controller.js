import {
  createReportDocumentLink,
  getReport,
  getReportDocument,
  getSharedReportDocument,
  listResults,
} from "../services/results.service.js";
import { toReportDetail, toResultsList } from "../utils/results.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getResults(req, res) {
  res.json(toResultsList(await listResults(req.guest)));
}

export async function getResult(req, res) {
  res.json(toReportDetail(await getReport(req.guest, req.params.reportId, requestContext(req))));
}

function sendDocument(res, { document, bytes }, download) {
  const fileName = document.fileName.replace(/["\r\n]/g, "");
  res.setHeader("Content-Type", document.mimeType);
  res.setHeader("Content-Length", bytes.length);
  res.setHeader("Content-Disposition", `${download ? "attachment" : "inline"}; filename="${fileName}"`);
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.send(bytes);
}

export async function getResultDocument(req, res) {
  const download = req.query.download === "1";
  sendDocument(res, await getReportDocument(req.guest, req.params.reportId, { download, ...requestContext(req) }), download);
}

export async function postDocumentLink(req, res) {
  res.status(201).json(await createReportDocumentLink(req.guest, req.params.reportId));
}

export async function getSharedDocument(req, res) {
  res.setHeader("Referrer-Policy", "no-referrer");
  sendDocument(res, await getSharedReportDocument(req.query.token, req.params.reportId, requestContext(req)), false);
}
