import { env } from "../config/env.js";
import { AppError } from "./errors.js";

const TIMEOUT_MS = 20_000;
const BASE_URL = env.PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

export const paypalEnabled = () => Boolean(env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET);

export class PayPalError extends Error {
  constructor(status, body) {
    super(`PayPal responded ${status}`);
    this.status = status;
    this.body = body;
    this.issue = body?.details?.[0]?.issue ?? body?.name ?? null;
  }
}

const unavailable = () =>
  new AppError(502, "PAYMENT_UNAVAILABLE", "We couldn't reach PayPal just now. Please try again shortly.");

let cachedToken = null;

async function accessToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const credentials = Buffer.from(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`).toString("base64");
  let response;
  try {
    response = await fetch(`${BASE_URL}/v1/oauth2/token`, {
      method: "POST",
      headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (cause) {
    console.error("PayPal token request failed:", cause.message);
    throw unavailable();
  }
  if (!response.ok) {
    console.error(`PayPal token request → ${response.status}`);
    throw unavailable();
  }
  const data = await response.json();
  cachedToken = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return cachedToken.value;
}

async function request(path, { method = "GET", body, requestId } = {}) {
  const token = await accessToken();
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        Prefer: "return=representation",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(requestId ? { "PayPal-Request-Id": requestId } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (cause) {
    console.error(`PayPal ${method} ${path} failed:`, cause.message);
    throw unavailable();
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    console.error(`PayPal ${method} ${path} → ${response.status}: ${JSON.stringify(data?.details ?? data?.name ?? "").slice(0, 400)}`);
    if (response.status >= 500 || response.status === 401) throw unavailable();
    throw new PayPalError(response.status, data);
  }
  return data;
}

const money = (amountMinor, currency) => ({ currency_code: currency, value: (amountMinor / 100).toFixed(2) });

export const toMinor = (value) => Math.round(Number(value) * 100);

const returnUrls = (returnTo) => (returnTo ? { return_url: returnTo.approved, cancel_url: returnTo.cancelled } : {});

export const approvalLink = (resource) =>
  resource?.links?.find((link) => link.rel === "approve" || link.rel === "payer-action")?.href ?? null;

export function createOrder({ referenceId, description, amountMinor, currency, requestId, returnTo }) {
  return request("/v2/checkout/orders", {
    method: "POST",
    requestId,
    body: {
      intent: "CAPTURE",
      purchase_units: [
        { reference_id: referenceId, custom_id: referenceId, description, amount: money(amountMinor, currency) },
      ],
      application_context: {
        brand_name: "HELIXA",
        shipping_preference: "NO_SHIPPING",
        user_action: "PAY_NOW",
        ...returnUrls(returnTo),
      },
    },
  });
}

export const getOrder = (orderId) => request(`/v2/checkout/orders/${encodeURIComponent(orderId)}`);

export const captureOrder = (orderId, requestId) =>
  request(`/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, { method: "POST", requestId, body: {} });

export const createCatalogProduct = ({ name, description, requestId }) =>
  request("/v1/catalogs/products", {
    method: "POST",
    requestId,
    body: { name, description: description.slice(0, 256), type: "SERVICE", category: "MEDICAL_SERVICES" },
  });

export const createMonthlyPlan = ({ productId, name, amountMinor, currency, requestId }) =>
  request("/v1/billing/plans", {
    method: "POST",
    requestId,
    body: {
      product_id: productId,
      name,
      status: "ACTIVE",
      billing_cycles: [
        {
          frequency: { interval_unit: "MONTH", interval_count: 1 },
          tenure_type: "REGULAR",
          sequence: 1,
          total_cycles: 0,
          pricing_scheme: { fixed_price: money(amountMinor, currency) },
        },
      ],
      payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 3 },
    },
  });

export const createSubscription = ({ planId, customId, requestId, returnTo }) =>
  request("/v1/billing/subscriptions", {
    method: "POST",
    requestId,
    body: {
      plan_id: planId,
      custom_id: customId,
      application_context: {
        brand_name: "HELIXA",
        shipping_preference: "NO_SHIPPING",
        user_action: "SUBSCRIBE_NOW",
        ...returnUrls(returnTo),
      },
    },
  });

export const getSubscription = (subscriptionId) =>
  request(`/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`);

export async function verifyWebhook(headers, event) {
  const result = await request("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: {
      auth_algo: headers["paypal-auth-algo"],
      cert_url: headers["paypal-cert-url"],
      transmission_id: headers["paypal-transmission-id"],
      transmission_sig: headers["paypal-transmission-sig"],
      transmission_time: headers["paypal-transmission-time"],
      webhook_id: env.PAYPAL_WEBHOOK_ID,
      webhook_event: event,
    },
  });
  return result?.verification_status === "SUCCESS";
}

export const refundCapture = (captureId, { note, requestId }) =>
  request(`/v2/payments/captures/${encodeURIComponent(captureId)}/refund`, {
    method: "POST",
    requestId,
    body: { note_to_payer: note.slice(0, 255) },
  });

export const refundSale = (saleId, { requestId }) =>
  request(`/v1/payments/sale/${encodeURIComponent(saleId)}/refund`, { method: "POST", requestId, body: {} });

export const cancelSubscription = (subscriptionId, reason) =>
  request(`/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, {
    method: "POST",
    body: { reason: reason.slice(0, 128) },
  });
