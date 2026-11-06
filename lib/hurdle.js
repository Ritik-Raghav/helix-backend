import { env } from "../config/env.js";
import { AppError } from "./errors.js";

const TIMEOUT_MS = 15_000;

class HurdleError extends Error {
  constructor(status, detail) {
    super(`Hurdle responded ${status}`);
    this.status = status;
    this.detail = detail;
  }
}

async function request(path, { method = "GET", body, headers } = {}) {
  let response;
  try {
    response = await fetch(new URL(path, env.HURDLE_API_BASE_URL), {
      method,
      headers: {
        "X-API-Key": env.HURDLE_API_KEY,
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (cause) {
    console.error(`Hurdle ${method} ${path} failed:`, cause.message);
    throw new AppError(502, "LAB_UNAVAILABLE", "We couldn't reach the laboratory just now. Please try again shortly.");
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error(`Hurdle ${method} ${path} → ${response.status}: ${detail.slice(0, 500)}`);
    throw new HurdleError(response.status, detail);
  }

  return response.json();
}

const unavailable = () =>
  new AppError(502, "LAB_UNAVAILABLE", "We couldn't reach the laboratory just now. Please try again shortly.");

export async function getProduct(productCode) {
  try {
    return await request(`/products/v1/${encodeURIComponent(productCode)}?includeBiomarkerDescriptions=true`);
  } catch (error) {
    if (!(error instanceof HurdleError)) throw error;
    if (error.status === 404) {
      throw new AppError(503, "LAB_PRODUCT_UNAVAILABLE", "The blood test is not available right now.");
    }
    throw unavailable();
  }
}

export async function createOrder(body, requestId) {
  try {
    return await request("/orders/v3", { method: "POST", body, headers: { "X-Request-Id": requestId } });
  } catch (error) {
    if (!(error instanceof HurdleError)) throw error;
    if (error.status === 400 || error.status === 422) {
      throw new AppError(422, "LAB_ORDER_REJECTED", rejectionMessage(error.detail));
    }
    throw unavailable();
  }
}

function rejectionMessage(detail) {
  let paths = [];
  try {
    paths = (JSON.parse(detail).details ?? []).map((issue) => (issue.path ?? []).join("."));
  } catch {
    paths = [];
  }
  if (paths.some((path) => path.startsWith("delivery.address"))) {
    return "The laboratory couldn't accept your delivery address. Please check it and try again.";
  }
  if (paths.some((path) => path === "delivery.email" || path === "delivery.mobileNumber")) {
    return "The laboratory couldn't accept the email or phone number on your account. Please contact the Concierge Desk.";
  }
  return "The laboratory couldn't accept your blood test order. Please contact the Concierge Desk.";
}

async function read(path) {
  try {
    return await request(path);
  } catch (error) {
    if (error instanceof HurdleError) throw unavailable();
    throw error;
  }
}

export function getOrder(orderNumber) {
  return read(`/orders/v3/${encodeURIComponent(orderNumber)}`);
}

export function getOrderTracking(orderNumber) {
  return read(`/orders/v3/${encodeURIComponent(orderNumber)}/tracking`);
}

export async function findTestByKit(kitId) {
  const { data } = await read(`/tests/v2?kitId=${encodeURIComponent(kitId)}&limit=1`);
  return data?.[0] ?? null;
}

export function getTest(testId) {
  return read(`/tests/v2/${encodeURIComponent(testId)}`);
}

const MAX_REPORT_BYTES = 25 * 1024 * 1024;

export async function downloadReport(reportUrlPath) {
  const { downloadLink } = await read(reportUrlPath);
  if (!downloadLink) throw unavailable();
  let response;
  try {
    response = await fetch(downloadLink, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (cause) {
    console.error("Hurdle report download failed:", cause.message);
    throw unavailable();
  }
  if (!response.ok) {
    console.error(`Hurdle report download → ${response.status}`);
    throw unavailable();
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_REPORT_BYTES) throw unavailable();
  return bytes;
}
