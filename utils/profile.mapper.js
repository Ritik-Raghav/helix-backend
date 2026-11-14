import { toAddress } from "./address.mapper.js";

const ROUTE = { VOYAGE: "voyage", NON_VOYAGE: "non-voyage" };
const PROVIDER_ROLE = {
  LABORATORY: "Laboratory",
  SCAN_CLINIC: "Scan clinic",
  PHARMACY: "Pharmacy",
  RING_VENDOR: "Ring maker",
  FORMULATION_MAKER: "Formulation maker",
};

const day = (date) => (date ? date.toISOString().slice(0, 10) : null);
const iso = (date) => (date ? date.toISOString() : null);
const lower = (value) => (value ? value.toLowerCase() : null);

const toRequest = (request) =>
  request && {
    id: request.id,
    status: lower(request.status),
    requestedAt: iso(request.requestedAt ?? request.createdAt),
    completedAt: iso(request.completedAt ?? request.decidedAt ?? null),
  };

export function toProfile({ guest, addresses, notifications, routeRequest, exportRequest, closureRequest, providers }) {
  return {
    details: {
      fullName: guest.fullName,
      email: guest.email,
      phone: guest.phoneE164,
      dateOfBirth: day(guest.dateOfBirth),
      countryCode: guest.countryCode,
      timezone: guest.timezone,
      memberSince: day(guest.createdAt),
    },
    addresses: {
      home: addresses.home && { ...toAddress(addresses.home), updatedAt: iso(addresses.home.updatedAt) },
      delivery: addresses.delivery && { ...toAddress(addresses.delivery), updatedAt: iso(addresses.delivery.updatedAt) },
    },
    route: {
      current: guest.route ? ROUTE[guest.route] : null,
      status: lower(guest.routeStatus),
      request: routeRequest && {
        ...toRequest(routeRequest),
        toRoute: ROUTE[routeRequest.toRoute],
        reason: routeRequest.reason,
      },
    },
    notifications,
    sharing: providers.map((provider) => ({
      id: provider.id,
      name: provider.name,
      role: PROVIDER_ROLE[provider.type] ?? "Provider",
      since: day(provider.orders[0]?.orderedAt ?? null),
    })),
    requests: {
      export: toRequest(exportRequest),
      closure: toRequest(closureRequest),
    },
  };
}

export function toConsentOverview({ documents, latestByKey, history }) {
  const currentVersion = documents[0].version;
  return {
    currentVersion,
    items: documents.map((document) => {
      const record = latestByKey.get(document.key);
      const given = Boolean(record?.accepted && !record.withdrawnAt);
      return {
        key: document.key,
        title: document.title,
        summary: document.summary,
        body: document.body,
        required: document.required,
        status: !record ? "not_given" : given ? "given" : record.withdrawnAt ? "withdrawn" : "declined",
        version: record?.consentDocument.version ?? null,
        at: iso(record ? (record.withdrawnAt ?? record.acceptedAt ?? record.createdAt) : null),
        outdated: Boolean(given && record.consentDocument.version !== currentVersion),
      };
    }),
    history: history.map((record) => ({
      id: record.id,
      key: record.consentDocument.key,
      title: record.consentDocument.title,
      version: record.consentDocument.version,
      action: record.accepted ? "given" : record.withdrawnAt ? "withdrawn" : "declined",
      at: iso(record.createdAt),
    })),
  };
}

const BROWSERS = [
  [/Edg\//, "Edge"],
  [/OPR\//, "Opera"],
  [/Firefox\//, "Firefox"],
  [/Chrome\//, "Chrome"],
  [/Safari\//, "Safari"],
];
const SYSTEMS = [
  [/iPhone|iPad/, "iOS"],
  [/Android/, "Android"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Windows/, "Windows"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

export function describeDevice(userAgent) {
  if (!userAgent) return { label: "Unknown device", kind: "unknown" };
  if (/okhttp|HELIXA|ReactNative|Dalvik|CFNetwork/i.test(userAgent)) return { label: "HELIXA app", kind: "app" };
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const mobile = /Mobile|iPhone|Android/.test(userAgent);
  if (!browser && !system) return { label: "Unknown device", kind: "unknown" };
  return {
    label: [browser, system].filter(Boolean).join(" on "),
    kind: mobile ? "phone" : "computer",
  };
}

export const toSessions = (sessions, currentSessionId) =>
  sessions.map((session) => ({
    id: session.id,
    device: describeDevice(session.userAgent),
    ipAddress: session.ipAddress,
    signedInAt: iso(session.createdAt),
    lastActiveAt: iso(session.lastSeenAt),
    current: session.id === currentSessionId,
  }));
