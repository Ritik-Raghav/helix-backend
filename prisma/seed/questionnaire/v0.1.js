export const version = "0.1";
export const publishedAt = new Date("2026-10-30T00:00:00Z");

export const definition = {
  sections: [
    {
      id: "about-you",
      title: "About You",
      description: "A few details about you, so your answers are read in the right context.",
      questions: [
        {
          type: "registrationSummary",
          id: "registration"
        },
        {
          type: "shortText",
          id: "preferredName",
          label: "What would you like us to call you?",
          hint: "Leave blank to use your first name.",
          required: false,
          maxLength: 60,
          autoComplete: "nickname"
        },
        {
          type: "singleChoice",
          id: "sexAtBirth",
          label: "What sex were you assigned at birth?",
          why: "Some test reference ranges, and which later questions are relevant to you, depend on sex assigned at birth.",
          required: true,
          options: [
            {
              value: "female",
              label: "Female"
            },
            {
              value: "male",
              label: "Male"
            },
            {
              value: "intersex",
              label: "Intersex"
            },
            {
              value: "prefer_not_to_say",
              label: "Prefer not to say"
            }
          ]
        },
        {
          type: "singleChoice",
          id: "genderIdentity",
          label: "How do you describe your gender?",
          hint: "Optional. This helps us speak with you the way you prefer.",
          required: false,
          options: [
            {
              value: "woman",
              label: "Woman"
            },
            {
              value: "man",
              label: "Man"
            },
            {
              value: "non_binary",
              label: "Non-binary"
            },
            {
              value: "self_describe",
              label: "I describe it another way"
            },
            {
              value: "prefer_not_to_say",
              label: "Prefer not to say"
            }
          ]
        },
        {
          type: "shortText",
          id: "genderSelfDescribe",
          label: "How would you describe it?",
          required: false,
          maxLength: 80,
          showIf: {
            questionId: "genderIdentity",
            equals: "self_describe"
          }
        },
        {
          type: "measurement",
          id: "heightCm",
          measure: "height",
          label: "What is your height?",
          why: "Height and weight help your professionals interpret body-composition results and plan safe doses.",
          required: true
        },
        {
          type: "measurement",
          id: "weightKg",
          measure: "weight",
          label: "What is your current weight?",
          hint: "An approximate figure is fine.",
          required: true
        },
        {
          type: "shortText",
          id: "occupation",
          label: "What do you do for work?",
          why: "Work patterns, such as shifts, travel or long hours, can affect sleep, stress and energy.",
          required: false,
          maxLength: 100,
          autoComplete: "organization-title"
        },
        {
          type: "yesNo",
          id: "hasGp",
          label: "Are you registered with a GP or family doctor?",
          why: "If a result needs follow-up outside HELIX, we may suggest you contact your own doctor.",
          required: true
        },
        {
          type: "shortText",
          id: "gpPractice",
          label: "GP practice or doctor’s name",
          required: false,
          maxLength: 120,
          showIf: {
            questionId: "hasGp",
            equals: true
          }
        },
        {
          type: "shortText",
          id: "gpPhone",
          label: "Practice phone number",
          required: false,
          maxLength: 30,
          autoComplete: "tel",
          showIf: {
            questionId: "hasGp",
            equals: true
          }
        }
      ]
    },
    {
      id: "medical-history",
      title: "Medical History",
      description: "",
      questions: []
    },
    {
      id: "medication-allergies",
      title: "Medication & Allergies",
      description: "",
      questions: []
    },
    {
      id: "symptoms-priorities",
      title: "Symptoms & Priorities",
      description: "",
      questions: []
    },
    {
      id: "energy-sleep-stress",
      title: "Energy, Sleep & Stress",
      description: "",
      questions: []
    },
    {
      id: "nutrition-activity",
      title: "Nutrition & Activity",
      description: "",
      questions: []
    },
    {
      id: "hormonal-intimate",
      title: "Hormonal & Intimate Health",
      description: "",
      sensitive: true,
      questions: []
    },
    {
      id: "digestion-ayurveda",
      title: "Digestion & Ayurveda",
      description: "",
      questions: []
    },
    {
      id: "goals-preferences",
      title: "Goals & Preferences",
      description: "",
      questions: []
    },
    {
      id: "review",
      title: "Review & Submit",
      description: "",
      questions: []
    }
  ]
};
