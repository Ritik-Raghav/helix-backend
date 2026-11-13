import { getPublicPractitionerPhoto, listPublicPractitioners } from "../services/practitioner.service.js";
import { toPublicPractitioner } from "../utils/practitioner.mapper.js";

export async function getPractitioners(_req, res) {
  res.json({ practitioners: (await listPublicPractitioners()).map(toPublicPractitioner) });
}

export async function getPhoto(req, res) {
  const { bytes, mimeType } = await getPublicPractitionerPhoto(req.params.practitionerId);
  res.set({
    "Content-Type": mimeType,
    "Cache-Control": "public, max-age=86400",
    "Cross-Origin-Resource-Policy": "cross-origin",
  });
  res.send(bytes);
}
