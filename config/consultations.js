export const CONSULTATION_RULES = Object.freeze({
  durationMinutes: 45,
  slotMinutes: 60,
  minNoticeHours: 24,
  horizonDays: 30,
  changeCutoffHours: 24,
  maxReschedules: 2,
  joinOpensMinutesBefore: 10,
  missedAfterMinutes: 15,
  practitionerNoShowAfterMinutes: 15,
});

export const PRACTITIONER_CHOICES = Object.freeze({ auto: "auto", another: "another" });

export const ACTIVE_CONSULTATION_STATUSES = Object.freeze(["BOOKED", "WAITING_ROOM", "IN_PROGRESS", "PRACTITIONER_DELAYED"]);

export const PROGRAMMES = Object.freeze({
  CELLULAR_ADVANTAGE: {
    role: "CLINICIAN",
    title: "Cellular Advantage™",
    practitionerType: "Medical Doctor",
    appointmentTitle: "Cellular Advantage™ consultation",
    preparation: [
      "Have your recent blood test and scan reports to hand",
      "Note any symptoms, medicines and supplements you take",
      "Write down the questions you would like to ask",
      "Find a quiet, private room with good light",
    ],
  },
  SACRED_VITALITY: {
    role: "PRACTITIONER",
    title: "Sacred Vitality™",
    practitionerType: "Ayurvedic Practitioner",
    appointmentTitle: "Sacred Vitality™ consultation",
    preparation: [
      "Avoid a heavy meal in the hour before your consultation",
      "Think about your sleep, digestion and energy over recent weeks",
      "Write down the questions you would like to ask",
      "Find a quiet, private room with good light",
    ],
  },
});

export const PROGRAMME_TYPES = Object.freeze(Object.keys(PROGRAMMES));
