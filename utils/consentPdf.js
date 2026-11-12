import PDFDocument from "pdfkit";

const TEAL = "#1E4A48";
const GOLD = "#B89B6E";
const TEXT = "#2E2B28";
const MUTED = "#6E6862";

const formatDate = (date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(date);

export function writeConsentPdf(stream, documents, { guestName } = {}) {
  const { version, effectiveAt } = documents[0];
  const pdf = new PDFDocument({
    size: "A4",
    margins: { top: 64, bottom: 64, left: 64, right: 64 },
    info: { Title: `HELIXA consent, version ${version}`, Author: "HELIXA Longevity Ltd" },
  });
  pdf.pipe(stream);

  pdf.font("Times-Roman").fontSize(26).fillColor(TEAL).text("H E L I X A", { characterSpacing: 2 });
  pdf.moveDown(0.2).font("Helvetica").fontSize(8).fillColor(MUTED).text("PREVENTIVE MEDICINE & LONGEVITY", { characterSpacing: 1.5 });
  pdf.moveDown(1.2).moveTo(64, pdf.y).lineTo(140, pdf.y).lineWidth(1).strokeColor(GOLD).stroke();

  pdf.moveDown(1.2).font("Times-Roman").fontSize(20).fillColor(TEAL).text("Your consent");
  pdf.moveDown(0.3).font("Helvetica").fontSize(9).fillColor(MUTED)
    .text(`Version ${version} · Effective ${formatDate(effectiveAt)}${guestName ? ` · Prepared for ${guestName}` : ""}`);

  for (const section of [true, false]) {
    const items = documents.filter((d) => d.required === section);
    if (!items.length) continue;
    pdf.moveDown(1.4).font("Helvetica-Bold").fontSize(8).fillColor(GOLD)
      .text(section ? "REQUIRED" : "OPTIONAL", { characterSpacing: 1.5 });

    for (const doc of items) {
      pdf.moveDown(0.8).font("Helvetica-Bold").fontSize(10.5).fillColor(TEXT).text(doc.title);
      if (doc.summary) pdf.moveDown(0.2).font("Helvetica-Oblique").fontSize(9).fillColor(MUTED).text(doc.summary);
      pdf.moveDown(0.3).font("Helvetica").fontSize(9.5).fillColor(TEXT).text(doc.body, { lineGap: 2 });
    }
  }

  pdf.moveDown(2).font("Helvetica").fontSize(8.5).fillColor(MUTED).text(
    "You can withdraw optional consents at any time from your profile. Withdrawing consent never deletes the reports already in your record. " +
      "HELIXA does not provide emergency care. In an emergency, call your local emergency number.",
    { lineGap: 2 },
  );

  pdf.end();
}
