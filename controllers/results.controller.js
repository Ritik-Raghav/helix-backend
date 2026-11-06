import { getReport, getReportDocument, listResults } from "../services/results.service.js";
import { toReportDetail, toResultsList } from "../utils/results.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getResults(req, res) {
  res.json(toResultsList(await listResults(req.guest)));
}

export async function getResult(req, res) {
  res.json(toReportDetail(await getReport(req.guest, req.params.reportId, requestContext(req))));
}

export async function getResultDocument(req, res) {
  const download = req.query.download === "1";
  const { document, bytes } = await getReportDocument(req.guest, req.params.reportId, {
    download,
    ...requestContext(req),
  });
  const fileName = document.fileName.replace(/"/g, "");
  res.setHeader("Content-Type", document.mimeType);
  res.setHeader("Content-Length", bytes.length);
  res.setHeader("Content-Disposition", `${download ? "attachment" : "inline"}; filename="${fileName}"`);
  res.setHeader("Cache-Control", "private, no-store");
  res.send(bytes);
}
