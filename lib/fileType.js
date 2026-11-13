const SIGNATURES = [
  { mimeType: "application/pdf", matches: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  { mimeType: "image/jpeg", matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mimeType: "image/png", matches: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  {
    mimeType: "image/webp",
    matches: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
  },
  {
    mimeType: "image/heic",
    matches: (b) =>
      b.subarray(4, 8).toString("latin1") === "ftyp" &&
      ["heic", "heix", "hevc", "heif", "mif1", "msf1"].includes(b.subarray(8, 12).toString("latin1")),
  },
];

export function detectMimeType(bytes) {
  return SIGNATURES.find((signature) => signature.matches(bytes))?.mimeType ?? null;
}
