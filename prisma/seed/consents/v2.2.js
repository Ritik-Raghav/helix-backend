export const version = "2.2";
export const effectiveAt = new Date("2026-11-11T00:00:00Z");

export const consents = [
  {
    key: "health_data_processing",
    title: "I consent to HELIXA processing my health data.",
    summary: "Your questionnaire answers, test results, scans and ring data are used to provide your care.",
    body: "HELIXA processes the health information you provide or that is collected for you (including your health assessment, blood-test and scan results, consultation records and monitoring-ring data) so that authorised professionals can assess your health, provide your programmes and support your continuing care. It is stored securely and used only for these purposes.",
    required: true,
    sortOrder: 10
  },
  {
    key: "terms_and_conditions",
    title: "I confirm I have read the terms and conditions.",
    summary: "How your package or membership works, including billing, cancellation and your responsibilities.",
    body: "The HELIXA terms and conditions explain what is included in your package or membership, how payments and renewals work, how to cancel, and the responsibilities of both you and HELIXA. Please read them in full before continuing.",
    required: true,
    sortOrder: 20
  },
  {
    key: "provider_data_sharing",
    title: "I consent to share my data with authorised clinicians and providers.",
    summary: "Including the laboratory, scan clinic and pharmacy involved in your care.",
    body: "To arrange your blood test, scan and any prescribed medication, HELIXA shares the information each provider needs (for example your name, address, appointment details and relevant results) with authorised clinicians and partner providers: the laboratory, the scan clinic and the pharmacy. They may use it only to provide your care.",
    required: true,
    sortOrder: 30
  },
  {
    key: "medication_charges",
    title: "I understand medication is charged separately.",
    summary: "Any prescribed medication is not included in your package or membership.",
    body: "Your package or membership includes your diagnostics, consultations and programmes. If a HELIXA professional prescribes medication, it is charged separately, and you will see the price and confirm payment before it is dispensed.",
    required: true,
    sortOrder: 40
  },
  {
    key: "ring_data_processing",
    title: "I consent to HELIXA collecting and processing my ring data and sharing it with the authorised HELIXA team.",
    summary: "Sleep, activity, heart rate, heart-rate variability and recovery from your monitoring ring.",
    body: "Once your monitoring ring is connected, HELIXA collects the data you choose to share (such as sleep, activity, resting heart rate, heart-rate variability and recovery) and makes it available to the authorised HELIXA team to support your assessment and monitoring. You can change these permissions or disconnect the ring at any time.",
    required: true,
    sortOrder: 50
  },
  {
    key: "ring_not_emergency",
    title: "I understand the ring is not an emergency-monitoring device.",
    summary: "Nobody watches your ring data in real time, and it will not raise an alarm.",
    body: "The monitoring ring is not an emergency-monitoring device. Its data is not watched continuously and will not alert anyone if you become unwell. In an emergency, always call your local emergency number.",
    required: true,
    sortOrder: 60
  },
  {
    key: "ring_not_diagnostic",
    title: "I understand the ring supports assessment but does not automatically diagnose or change treatment.",
    summary: "Ring data helps your professionals. Any change to your care is made by a person.",
    body: "Ring information supports personal monitoring and professional assessment. It does not automatically diagnose a condition, change treatment or provide emergency monitoring. Any decision about your care is made by a HELIXA professional.",
    required: true,
    sortOrder: 70
  },
  {
    key: "marketing",
    title: "Marketing communications.",
    summary: "Occasional news, articles and voyage updates from HELIXA. You can unsubscribe at any time.",
    body: "If you agree, HELIXA may send you occasional news, articles and updates about voyages and services. This is separate from messages about your care, and you can unsubscribe at any time.",
    required: false,
    sortOrder: 80
  },
  {
    key: "research_anonymised",
    title: "Share anonymised data for research.",
    summary: "Help improve preventive health care. You cannot be identified from this data.",
    body: "If you agree, HELIXA may include your data in research to improve preventive health care, after removing anything that could identify you. Saying no does not affect your care, and you can change your mind at any time.",
    required: false,
    sortOrder: 90
  }
];
