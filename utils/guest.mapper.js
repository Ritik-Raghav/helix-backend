const ROUTE = { VOYAGE: "voyage", NON_VOYAGE: "non-voyage" };
const ROUTE_FROM_API = { voyage: "VOYAGE", "non-voyage": "NON_VOYAGE" };

export function toDbRoute(apiRoute) {
  return ROUTE_FROM_API[apiRoute];
}

export function toAuthUser(guest) {
  return {
    id: guest.id,
    fullName: guest.fullName,
    email: guest.email,
    route: guest.route ? ROUTE[guest.route] : null,
  };
}

export function toOnboarding(guest) {
  return {
    currentStep: guest.onboardingStep.toLowerCase(),
    completedSteps: guest.onboardingCompleted.map((step) => step.toLowerCase()),
  };
}
