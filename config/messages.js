export const MESSAGE_RULES = {
  maxBodyLength: 4000,
  maxSubjectLength: 120,
  maxAttachmentsPerMessage: 5,
  replyTime: "Typical reply within 1 working day.",
  pageSize: 200,
};

export const TOPICS = {
  CARE_TEAM: {
    title: "HELIXA care team",
    description: "Questions about your care, results or plan.",
    staffRoles: ["CLINICIAN", "PRACTITIONER", "ADMIN"],
  },
  MEDICAL_DOCTOR: {
    title: "Your medical doctor",
    description: "Your Cellular Advantage™ programme and medication.",
    staffRoles: ["CLINICIAN", "ADMIN"],
  },
  AYURVEDIC_PRACTITIONER: {
    title: "Your Ayurvedic practitioner",
    description: "Your Sacred Vitality™ programme and formulations.",
    staffRoles: ["PRACTITIONER", "ADMIN"],
  },
  VOYAGE_SUPPORT: {
    title: "Voyage support",
    description: "Your voyage, onboard schedule and services.",
    staffRoles: ["VOYAGE_OPS", "OPS", "ADMIN"],
    routes: ["VOYAGE"],
  },
  BILLING: {
    title: "Billing",
    description: "Invoices, payments and your membership.",
    staffRoles: ["SUPPORT", "OPS", "ADMIN"],
  },
  GENERAL: {
    title: "Concierge Desk",
    description: "Orders, deliveries, your account or anything else.",
    staffRoles: ["SUPPORT", "OPS", "ADMIN"],
  },
};

export const TOPIC_KEYS = Object.keys(TOPICS);

export const topicsForGuest = (guest) =>
  TOPIC_KEYS.filter((key) => !TOPICS[key].routes || TOPICS[key].routes.includes(guest.route));

export const topicsForStaff = (staff) => TOPIC_KEYS.filter((key) => TOPICS[key].staffRoles.includes(staff.role));

export const STAFF_MESSAGE_ROLES = [...new Set(Object.values(TOPICS).flatMap((topic) => topic.staffRoles))];
