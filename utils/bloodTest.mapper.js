import { groupBiomarkers } from "./biomarkerGroups.js";

const COLLECTION = { NONE: "self", MOBILE: "home_visit" };
const COUNTRY_ALPHA2 = { GBR: "GB", IRL: "IE", USA: "US" };
const TIME_SLOT = { MORNING: "morning", MIDDAY: "midday", AFTERNOON: "afternoon" };
const TIME_SLOT_FROM_API = { morning: "MORNING", midday: "MIDDAY", afternoon: "AFTERNOON" };

const isoDate = (date) => (date ? date.toISOString().slice(0, 10) : null);

export function toDbTimeSlot(apiSlot) {
  return apiSlot ? TIME_SLOT_FROM_API[apiSlot] : null;
}

export function collectionFor(product) {
  return COLLECTION[product.phlebotomyType] ?? null;
}

function productText(product, id) {
  return product.additionalInformation?.find((item) => item.id === id)?.content?.explanation?.trim() || null;
}

const isPretestCounselling = (item) => /pre-?test counselling/i.test(item.id ?? item.content?.title ?? "");

function preparationNotes(biomarkers) {
  const notes = new Set();
  for (const biomarker of biomarkers) {
    for (const item of (biomarker.additionalInformation ?? []).filter(isPretestCounselling)) {
      const text = item.content?.explanation?.trim();
      if (text) notes.add(text);
    }
  }
  return [...notes];
}

export function toBloodTestPanel(product) {
  const biomarkers = product.biomarkers ?? [];
  return {
    productCode: product.productCode,
    name: product.name,
    summary: productText(product, "patient_description") ?? productText(product, "description"),
    collection: collectionFor(product),
    biomarkerCount: biomarkers.length,
    biomarkerGroups: groupBiomarkers(biomarkers),
    preparation: preparationNotes(biomarkers),
    medicalGuidance: product.medicalGuidance?.trim() || null,
    countries: [
      ...new Set((product.availableRegions ?? []).map((region) => COUNTRY_ALPHA2[region.countryCode]).filter(Boolean)),
    ],
  };
}

export function toBloodTestRequest(order) {
  if (!order) return null;
  const { address, bloodTestDetails: details } = order;
  return {
    reference: order.referenceCode,
    status: order.status.toLowerCase(),
    address: address && {
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      region: address.region,
      postcode: address.postcode,
      countryCode: address.countryCode,
      accessNotes: address.accessNotes,
    },
    preferredWindow:
      details?.preferredFrom && details?.preferredTo
        ? { from: isoDate(details.preferredFrom), to: isoDate(details.preferredTo) }
        : null,
    preferredTimeSlot: details?.preferredTimeSlot ? TIME_SLOT[details.preferredTimeSlot] : null,
    savedAt: order.updatedAt.toISOString(),
  };
}
