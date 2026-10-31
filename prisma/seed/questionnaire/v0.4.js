import { definition as previous } from "./v0.3.js";

export const version = "0.4";
export const publishedAt = new Date("2026-10-31T07:45:00Z");

const PREFER_NOT = { value: "prefer_not_to_answer", label: "Prefer not to answer" };
const FEMALE_OR_INTERSEX = { questionId: "sexAtBirth", equals: ["female", "intersex"] };
const MALE_OR_INTERSEX = { questionId: "sexAtBirth", equals: ["male", "intersex"] };

const scale = (labels) => labels.map((label, index) => ({ value: String(index + 1), label }));

const symptomsPriorities = {
  id: "symptoms-priorities",
  title: "Symptoms & Priorities",
  description: "How you feel at the moment and what matters most to you.",
  questions: [
    {
      type: "multiChoice",
      id: "symptoms",
      label: "Which of these have you noticed recently?",
      hint: "Select all that apply.",
      why: "Symptoms help your professionals decide which results to look at most closely.",
      required: true,
      options: [
        { value: "fatigue", label: "Low energy or tiredness" },
        { value: "poor_sleep", label: "Poor sleep" },
        { value: "brain_fog", label: "Brain fog or poor focus" },
        { value: "low_mood", label: "Low mood" },
        { value: "anxiety", label: "Anxiety or stress" },
        { value: "weight_gain", label: "Weight gain" },
        { value: "joint_pain", label: "Joint or muscle pain" },
        { value: "digestive", label: "Digestive discomfort" },
        { value: "headaches", label: "Headaches" },
        { value: "low_libido", label: "Low libido" },
        { value: "hot_flushes", label: "Hot flushes or night sweats" },
        { value: "chest_pain", label: "Chest pain or tightness" },
        { value: "breathless_rest", label: "Shortness of breath at rest" },
        { value: "fainting", label: "Fainting or blackouts" },
        { value: "none", label: "No current symptoms", exclusive: true },
      ],
    },
    {
      type: "singleChoice",
      id: "symptomDuration",
      label: "How long have you had these symptoms?",
      required: true,
      showIf: { questionId: "symptoms", excludes: "none" },
      options: [
        { value: "under_1_month", label: "Less than a month" },
        { value: "1_to_6_months", label: "1–6 months" },
        { value: "6_to_12_months", label: "6–12 months" },
        { value: "over_1_year", label: "More than a year" },
      ],
    },
    {
      type: "singleChoice",
      id: "symptomImpact",
      layout: "scale",
      label: "How much do they affect your daily life?",
      required: true,
      showIf: { questionId: "symptoms", excludes: "none" },
      options: scale(["Not at all", "A little", "Moderately", "A lot", "Severely"]),
    },
    {
      type: "longText",
      id: "topConcern",
      label: "What would you most like HELIX to help with?",
      hint: "In your own words.",
      required: false,
      maxLength: 600,
    },
  ],
};

const energySleepStress = {
  id: "energy-sleep-stress",
  title: "Energy, Sleep & Stress",
  description: "Your usual energy, rest and pressures over the past four weeks.",
  questions: [
    {
      type: "singleChoice",
      id: "energyLevel",
      layout: "scale",
      label: "Over the past four weeks, how would you describe your usual energy levels?",
      why: "Energy patterns can point towards thyroid, iron, sleep or metabolic factors your tests will look at.",
      required: true,
      options: scale(["Very low", "Low", "Moderate", "Good", "Very good"]),
    },
    {
      type: "number",
      id: "sleepHours",
      label: "On average, how many hours do you sleep a night?",
      required: true,
      min: 2,
      max: 14,
      step: 0.5,
      unit: "hours",
    },
    {
      type: "singleChoice",
      id: "sleepQuality",
      layout: "scale",
      label: "How would you rate the quality of your sleep?",
      required: true,
      options: scale(["Very poor", "Poor", "Fair", "Good", "Very good"]),
    },
    {
      type: "singleChoice",
      id: "wakeRefreshed",
      label: "How often do you wake up feeling refreshed?",
      required: true,
      options: [
        { value: "rarely", label: "Rarely" },
        { value: "sometimes", label: "Sometimes" },
        { value: "usually", label: "Usually" },
        { value: "always", label: "Almost always" },
      ],
    },
    {
      type: "singleChoice",
      id: "stressLevel",
      layout: "scale",
      label: "How would you rate your stress over the past four weeks?",
      required: true,
      options: scale(["Very low", "Low", "Moderate", "High", "Very high"]),
    },
    {
      type: "multiChoice",
      id: "stressSources",
      label: "What contributes most to it?",
      required: false,
      options: [
        { value: "work", label: "Work" },
        { value: "family", label: "Family" },
        { value: "health", label: "Health" },
        { value: "finances", label: "Finances" },
        { value: "relationships", label: "Relationships" },
        { value: "travel", label: "Travel" },
        { value: "other", label: "Something else" },
        { value: "nothing", label: "Nothing in particular", exclusive: true },
      ],
    },
  ],
};

const nutritionActivity = {
  id: "nutrition-activity",
  title: "Nutrition & Activity",
  description: "How you eat, move, smoke and drink.",
  questions: [
    {
      type: "singleChoice",
      id: "dietPattern",
      label: "Which best describes how you usually eat?",
      required: true,
      options: [
        { value: "no_pattern", label: "No particular pattern" },
        { value: "mediterranean", label: "Mediterranean-style" },
        { value: "vegetarian", label: "Vegetarian" },
        { value: "vegan", label: "Vegan" },
        { value: "pescatarian", label: "Pescatarian" },
        { value: "low_carb", label: "Low-carbohydrate" },
        { value: "other", label: "Something else" },
      ],
    },
    {
      type: "number",
      id: "exerciseDays",
      label: "On how many days a week do you exercise for 30 minutes or more?",
      required: true,
      min: 0,
      max: 7,
      step: 1,
      unit: "days",
    },
    {
      type: "multiChoice",
      id: "exerciseTypes",
      label: "What kinds of exercise do you do?",
      required: false,
      options: [
        { value: "walking", label: "Walking" },
        { value: "running", label: "Running" },
        { value: "strength", label: "Strength training" },
        { value: "cycling", label: "Cycling" },
        { value: "swimming", label: "Swimming" },
        { value: "yoga_pilates", label: "Yoga or Pilates" },
        { value: "sports", label: "Racket or team sports" },
        { value: "other", label: "Something else" },
      ],
    },
    {
      type: "singleChoice",
      id: "smoking",
      label: "Do you smoke or vape?",
      required: true,
      options: [
        { value: "never", label: "Never" },
        { value: "former", label: "I used to" },
        { value: "smoke", label: "I smoke" },
        { value: "vape", label: "I vape" },
      ],
    },
    {
      type: "number",
      id: "alcoholUnits",
      label: "Roughly how many units of alcohol do you drink in a week?",
      hint: "A small glass of wine is about 1.5 units; a pint of beer about 2–3 units.",
      required: true,
      min: 0,
      max: 100,
      step: 1,
      unit: "units",
    },
    {
      type: "singleChoice",
      id: "caffeine",
      label: "How many caffeinated drinks do you have a day?",
      required: false,
      options: [
        { value: "none", label: "None" },
        { value: "1_2", label: "1–2" },
        { value: "3_4", label: "3–4" },
        { value: "5_plus", label: "5 or more" },
      ],
    },
  ],
};

const hormonalIntimate = {
  id: "hormonal-intimate",
  title: "Hormonal & Intimate Health",
  description:
    "These questions help us understand factors that may affect your energy, confidence, hormonal health and intimate wellbeing. Every question is optional.",
  sensitive: true,
  questions: [
    {
      type: "singleChoice",
      id: "menopauseChanges",
      label: "Have you noticed changes related to menopause or age-related hormonal shifts?",
      required: false,
      showIf: FEMALE_OR_INTERSEX,
      options: [
        { value: "yes", label: "Yes" },
        { value: "no", label: "No" },
        { value: "not_sure", label: "Not sure" },
        PREFER_NOT,
      ],
    },
    {
      type: "singleChoice",
      id: "menstrualPattern",
      label: "How would you describe your periods?",
      required: false,
      showIf: FEMALE_OR_INTERSEX,
      options: [
        { value: "regular", label: "Regular" },
        { value: "irregular", label: "Irregular" },
        { value: "stopped", label: "They have stopped" },
        { value: "not_applicable", label: "Not applicable" },
        PREFER_NOT,
      ],
    },
    {
      type: "singleChoice",
      id: "androgenChanges",
      label: "Have you noticed lower drive, reduced muscle strength or erectile difficulties?",
      required: false,
      showIf: MALE_OR_INTERSEX,
      options: [
        { value: "yes", label: "Yes" },
        { value: "no", label: "No" },
        { value: "not_sure", label: "Not sure" },
        PREFER_NOT,
      ],
    },
    {
      type: "singleChoice",
      id: "libido",
      label: "How would you describe your libido over the past three months?",
      required: false,
      options: [
        { value: "much_lower", label: "Much lower than usual" },
        { value: "lower", label: "Somewhat lower" },
        { value: "same", label: "About the same" },
        { value: "higher", label: "Higher" },
        PREFER_NOT,
      ],
    },
    {
      type: "singleChoice",
      id: "reproductiveConcerns",
      label: "Do you have any reproductive-health concerns you'd like to discuss?",
      required: false,
      options: [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }, PREFER_NOT],
    },
    {
      type: "longText",
      id: "reproductiveDetails",
      label: "Would you like to tell us more?",
      hint: "Optional. You can also discuss this in your consultation.",
      required: false,
      maxLength: 800,
      showIf: { questionId: "reproductiveConcerns", equals: "yes" },
    },
    {
      type: "singleChoice",
      id: "confidence",
      layout: "scale",
      label: "How would you rate your confidence and emotional wellbeing at the moment?",
      required: false,
      options: [...scale(["Very low", "Low", "Moderate", "Good", "Very good"]), PREFER_NOT],
    },
  ],
};

const digestionAyurveda = {
  id: "digestion-ayurveda",
  title: "Digestion & Ayurveda",
  description: "Your digestion, daily rhythm and constitution, for your Sacred Vitality™ practitioner.",
  questions: [
    {
      type: "singleChoice",
      id: "digestionComfort",
      label: "How comfortable is your digestion day to day?",
      required: true,
      options: [
        { value: "comfortable", label: "Comfortable" },
        { value: "sometimes", label: "Sometimes uncomfortable" },
        { value: "often", label: "Often uncomfortable" },
      ],
    },
    {
      type: "multiChoice",
      id: "digestiveIssues",
      label: "Do you experience any of these?",
      required: false,
      options: [
        { value: "bloating", label: "Bloating" },
        { value: "heartburn", label: "Heartburn or reflux" },
        { value: "constipation", label: "Constipation" },
        { value: "loose_stools", label: "Loose stools" },
        { value: "irregular_appetite", label: "Irregular appetite" },
        { value: "none", label: "None of these", exclusive: true },
      ],
    },
    {
      type: "singleChoice",
      id: "constitution",
      label: "Do you know your Ayurvedic constitution (dosha)?",
      why: "Your Ayurvedic practitioner uses this alongside their own assessment. It's fine not to know.",
      required: false,
      options: [
        { value: "vata", label: "Vata" },
        { value: "pitta", label: "Pitta" },
        { value: "kapha", label: "Kapha" },
        { value: "combination", label: "A combination" },
        { value: "unknown", label: "I don't know" },
      ],
    },
    {
      type: "singleChoice",
      id: "bodyTemperature",
      label: "Do you tend to feel…",
      required: false,
      options: [
        { value: "cold", label: "Cold easily" },
        { value: "warm", label: "Warm easily" },
        { value: "neither", label: "Neither" },
      ],
    },
    {
      type: "multiChoice",
      id: "dietaryRequirements",
      label: "Do you have any dietary requirements?",
      required: true,
      options: [
        { value: "vegetarian", label: "Vegetarian" },
        { value: "vegan", label: "Vegan" },
        { value: "gluten_free", label: "Gluten-free" },
        { value: "dairy_free", label: "Dairy-free" },
        { value: "halal", label: "Halal" },
        { value: "kosher", label: "Kosher" },
        { value: "none", label: "No requirements", exclusive: true },
      ],
    },
    {
      type: "longText",
      id: "dailyRoutine",
      label: "Describe a typical day",
      hint: "When you usually wake, eat your meals and go to sleep.",
      required: false,
      maxLength: 800,
    },
  ],
};

const goalsPreferences = {
  id: "goals-preferences",
  title: "Goals & Preferences",
  description: "What you would like to achieve, and anything that helps us look after you.",
  questions: [
    {
      type: "multiChoice",
      id: "goals",
      label: "Which areas would you like to improve?",
      hint: "Select all that apply.",
      required: true,
      options: [
        { value: "energy", label: "Energy" },
        { value: "weight", label: "Weight" },
        { value: "hormonal_health", label: "Hormonal health" },
        { value: "sexual_vitality", label: "Sexual vitality" },
        { value: "sleep_recovery", label: "Sleep and recovery" },
        { value: "performance", label: "Performance" },
        { value: "healthy_ageing", label: "Healthy ageing" },
        { value: "confidence_wellbeing", label: "Confidence and wellbeing" },
      ],
    },
    {
      type: "shortText",
      id: "successLooksLike",
      label: "In a sentence, what would success look like for you?",
      required: false,
      maxLength: 200,
    },
    {
      type: "longText",
      id: "accessibilityNeeds",
      label: "Do you have any accessibility needs or preferences?",
      hint: "For example mobility, hearing, vision or communication preferences.",
      required: false,
      maxLength: 600,
    },
    {
      type: "longText",
      id: "anythingElse",
      label: "Is there anything else we should know before your diagnostics or voyage?",
      required: false,
      maxLength: 800,
    },
  ],
};

const replacements = new Map(
  [symptomsPriorities, energySleepStress, nutritionActivity, hormonalIntimate, digestionAyurveda, goalsPreferences].map(
    (section) => [section.id, section],
  ),
);

export const definition = {
  sections: previous.sections.map((section) => replacements.get(section.id) ?? section),
  urgentSafetyRules: [
    {
      id: "acute_cardiorespiratory",
      when: { questionId: "symptoms", includesAny: ["chest_pain", "breathless_rest", "fainting"] },
      title: "Please get medical help now if this is happening",
      message:
        "If you have chest pain or tightness, shortness of breath at rest, or have fainted, call your local emergency number now (999 in the UK, 112 in the EU). HELIX does not provide emergency care.",
    },
  ],
};
