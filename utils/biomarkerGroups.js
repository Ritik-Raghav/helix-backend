const GROUPS = [
  { id: "heart", label: "Heart and cholesterol", codes: ["CHO", "HDL", "LDL", "NHDF", "CHDD", "TRI", "APOB", "LPA"] },
  { id: "kidney", label: "Kidney function", codes: ["UREA", "CREA", "EGFR", "UA", "NA", "K"] },
  { id: "liver", label: "Liver and protein", codes: ["ALB", "PROT", "ALT", "AST", "GGT", "ALP", "BILI", "GLOB"] },
  { id: "thyroid", label: "Thyroid", codes: ["TSH", "FT4", "FT3", "TPOAB", "TGAB"] },
  { id: "hormones", label: "Hormones", codes: ["CORT", "TEST", "FTES", "SHBG", "DHEAS", "OEST", "FSH", "LH", "PROL"] },
  { id: "inflammation", label: "Inflammation", codes: ["CRP", "HSCRP", "HCY"] },
  { id: "nutrients", label: "Vitamins and minerals", codes: ["B12", "VIDC", "FOL", "FER", "FERR", "IRON", "MG", "ZN"] },
  { id: "glucose", label: "Blood sugar", codes: ["HBA1C", "GLU"] },
];

const OTHER = { id: "other", label: "Other markers" };

const groupByCode = new Map(GROUPS.flatMap((group) => group.codes.map((code) => [code, group])));

export function groupBiomarkers(biomarkers) {
  const groups = new Map();
  for (const { code, name } of biomarkers) {
    const group = groupByCode.get(code) ?? OTHER;
    if (!groups.has(group.id)) groups.set(group.id, { id: group.id, label: group.label, biomarkers: [] });
    groups.get(group.id).biomarkers.push({ code, name });
  }
  const order = [...GROUPS.map((group) => group.id), OTHER.id];
  return [...groups.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

export function groupFor(code) {
  return groupByCode.get(code) ?? OTHER;
}

export const GROUP_ORDER = [...GROUPS.map((group) => group.id), OTHER.id];
