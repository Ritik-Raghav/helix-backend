import { definition as previous } from "./v0.4.js";

export const version = "0.5";
export const publishedAt = new Date("2026-11-12T00:00:00Z");

const BRAND = /(?<![\w/.-])HELIX(?![\w-])/g;

const rebrand = (value) => {
  if (typeof value === "string") return value.replace(BRAND, "HELIXA");
  if (Array.isArray(value)) return value.map(rebrand);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, rebrand(entry)]));
  }
  return value;
};

export const definition = rebrand(previous);
