import { env } from "../config/env.js";
import { AppError } from "./errors.js";

const TIMEOUT_MS = 10_000;

async function request(path, { method = "GET", body, headers } = {}) {
  let response;
  try {
    response = await fetch(new URL(path, env.HURDLE_API_BASE_URL), {
      method,
      headers: { "X-API-Key": env.HURDLE_API_KEY, Accept: "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (cause) {
    console.error(`Hurdle ${method} ${path} failed:`, cause.message);
    throw new AppError(502, "LAB_UNAVAILABLE", "We couldn't reach the laboratory just now. Please try again shortly.");
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error(`Hurdle ${method} ${path} → ${response.status}: ${detail.slice(0, 300)}`);
    if (response.status === 404) {
      throw new AppError(503, "LAB_PRODUCT_UNAVAILABLE", "The blood test is not available right now.");
    }
    throw new AppError(502, "LAB_UNAVAILABLE", "We couldn't reach the laboratory just now. Please try again shortly.");
  }

  return response.json();
}

export function getProduct(productCode) {
  return request(`/products/v1/${encodeURIComponent(productCode)}?includeBiomarkerDescriptions=true`);
}
