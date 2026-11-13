import { Router } from "express";
import { adminRouter } from "./admin.routes.js";
import { authRouter } from "./auth.routes.js";
import { consultationsRouter } from "./consultations.routes.js";
import { dashboardRouter } from "./dashboard.routes.js";
import { leadsRouter } from "./leads.routes.js";
import { onboardingRouter } from "./onboarding.routes.js";
import { ordersRouter } from "./orders.routes.js";
import { practitionersRouter } from "./practitioners.routes.js";
import { programmesRouter } from "./programmes.routes.js";
import { resultsRouter } from "./results.routes.js";
import { scheduleRouter } from "./schedule.routes.js";
import { webhooksRouter } from "./webhooks.routes.js";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/onboarding", onboardingRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/orders", ordersRouter);
apiRouter.use("/results", resultsRouter);
apiRouter.use("/consultations", consultationsRouter);
apiRouter.use("/practitioners", practitionersRouter);
apiRouter.use("/schedule", scheduleRouter);
apiRouter.use("/programmes", programmesRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/leads", leadsRouter);
apiRouter.use("/webhooks", webhooksRouter);
