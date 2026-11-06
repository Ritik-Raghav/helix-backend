const EVENT_TYPES = [
  "ORDER.CREATED",
  "ORDER.DISPATCHED",
  "ORDER.OUT_FOR_DELIVERY",
  "ORDER.RECEIVED",
  "ORDER.RETURN_OUT_FOR_DELIVERY",
  "ORDER.RETURN_RECEIVED",
  "PHLEBOTOMY.NURSE_ASSIGNED",
  "PHLEBOTOMY.APPOINTMENT_SCHEDULED",
  "PHLEBOTOMY.APPOINTMENT_RESCHEDULED",
  "PHLEBOTOMY.APPOINTMENT_CANCELLED",
  "PHLEBOTOMY.APPOINTMENT_COMPLETED",
  "TEST.REGISTERED",
  "TEST.LAB_ACCESSIONED",
  "TEST.PROCESSED",
  "TEST.CLINICAL_COMMENTARY_UPLOADED",
];

const { HURDLE_API_BASE_URL = "https://api.sandbox.hurdle.bio", HURDLE_API_KEY, HURDLE_WEBHOOK_SECRET } = process.env;
const [command, baseUrl] = process.argv.slice(2);

async function hurdle(method, body) {
  const response = await fetch(new URL("/notifications/v1/webhooks", HURDLE_API_BASE_URL), {
    method,
    headers: { "X-API-Key": HURDLE_API_KEY, Accept: "application/json", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Hurdle ${method} → ${response.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const redact = (configs) =>
  configs.map(({ headers, ...config }) => ({ ...config, headers: Object.keys(headers ?? {}).map((name) => `${name}: ••••`) }));

if (command === "register") {
  if (!/^https:\/\//.test(baseUrl ?? "")) throw new Error("Pass your public https base URL, e.g. https://abc123.ngrok-free.app");
  if (!HURDLE_WEBHOOK_SECRET) throw new Error("Set HURDLE_WEBHOOK_SECRET in .env first");
  const url = new URL("/api/webhooks/hurdle", baseUrl).toString();
  await hurdle(
    "PUT",
    EVENT_TYPES.map((eventType) => ({ eventType, active: true, url, headers: { "X-Helix-Webhook-Secret": HURDLE_WEBHOOK_SECRET } })),
  );
  console.log(`Registered ${EVENT_TYPES.length} event types → ${url}`);
} else if (command === "clear") {
  await hurdle("PUT", []);
  console.log("Removed all Hurdle webhook configurations");
} else if (command === "list") {
  console.log(JSON.stringify(redact((await hurdle("GET")) ?? []), null, 2));
} else {
  console.log("Usage: npm run hurdle:webhooks -- register <https-base-url> | list | clear");
}
