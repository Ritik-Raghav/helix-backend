import { Router } from "express";
import { authRouter } from "./auth.routes.js";
import { onboardingRouter } from "./onboarding.routes.js";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/onboarding", onboardingRouter);
