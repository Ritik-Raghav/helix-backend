import { definition as previous } from "./v0.2.js";

export const version = "0.3";
export const publishedAt = new Date("2026-10-31T07:00:00Z");

const medicationAllergies = {
  id: "medication-allergies",
  title: "Medication & Allergies",
  description: "What you take today, anything you react to, and any reports you already have.",
  questions: [
    {
      type: "yesNo",
      id: "takesMedication",
      label: "Are you currently taking any medication or supplements?",
      hint: "Include prescriptions, over-the-counter medicines, vitamins and herbal supplements.",
      why: "Your professionals check every recommendation, prescription and formulation against what you already take.",
      required: true,
    },
    {
      type: "repeatGroup",
      id: "medications",
      label: "Your medication and supplements",
      hint: "Add each one separately.",
      required: true,
      itemLabel: "Medication",
      addLabel: "Add another medication or supplement",
      maxItems: 20,
      showIf: { questionId: "takesMedication", equals: true },
      fields: [
        { id: "name", type: "text", label: "Medicine or supplement name", required: true, maxLength: 120 },
        { id: "dose", type: "text", label: "Dose", placeholder: "e.g. 500 mg", required: false, maxLength: 60 },
        {
          id: "frequency",
          type: "select",
          label: "How often",
          required: true,
          options: [
            { value: "once_daily", label: "Once a day" },
            { value: "twice_daily", label: "Twice a day" },
            { value: "three_times_daily", label: "Three times a day" },
            { value: "weekly", label: "Once a week" },
            { value: "as_needed", label: "Only when needed" },
            { value: "other", label: "Another schedule" },
          ],
        },
        { id: "reason", type: "text", label: "Reason for taking it", required: false, maxLength: 160 },
        { id: "prescriber", type: "text", label: "Prescribed by", placeholder: "Optional", required: false, maxLength: 120 },
        { id: "startedOn", type: "month", label: "Started", required: false },
      ],
    },
    {
      type: "yesNo",
      id: "hasAllergies",
      label: "Do you have any allergies, or have you ever reacted badly to a medicine, food or anything else?",
      why: "Allergies and past reactions are checked before anything is prescribed, given or recommended to you.",
      required: true,
    },
    {
      type: "longText",
      id: "allergyDetails",
      label: "What are you allergic to, and what happened?",
      hint: "For example: penicillin, rash in 2018.",
      required: true,
      maxLength: 1000,
      showIf: { questionId: "hasAllergies", equals: true },
    },
    {
      type: "documentUpload",
      id: "existingReports",
      label: "Upload existing prescriptions or medical reports",
      hint: "Optional. Recent blood results, scan reports or prescriptions help your professionals see the full picture.",
    },
  ],
};

export const definition = {
  sections: previous.sections.map((section) => (section.id === medicationAllergies.id ? medicationAllergies : section)),
};
