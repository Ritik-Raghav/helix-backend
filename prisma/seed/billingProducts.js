// TEST PRICES ONLY, until the client confirms them (PRD Q-04 / Q-05). Set the real prices below and
// TEST_PRICES = false before seeding a production database (the seed refuses otherwise). Seeding never
// overwrites an existing product, so prices changed in the database stay. Changing a membership price
// later: also clear its paypalPlanId so the next checkout creates a PayPal plan at the new price.
export const TEST_PRICES = true;

export const billingProducts = [
  {
    code: "VOYAGE_PACKAGE",
    kind: "VOYAGE_PACKAGE",
    name: "HELIXA Voyage Package",
    description:
      "Includes pre-voyage diagnostics (blood test, scan, ring), onboard diagnostics, consultations, therapies, Personal Health Blueprint™, 12 months post-voyage monitoring.",
    priceMinor: 495000,
    currency: "GBP",
    interval: "ONE_OFF",
    inclusions: ["Blood test", "Scan", "Monitoring ring"],
  },
  {
    code: "MEMBERSHIP_MONTHLY",
    kind: "MEMBERSHIP",
    name: "HELIXA Membership",
    description: "Monthly membership: diagnostics (blood test, scan, ring), video consultations and both programmes.",
    priceMinor: 29500,
    currency: "GBP",
    interval: "MONTH",
    inclusions: ["Blood test", "Scan", "Monitoring ring"],
  },
];
