import { Router } from "express";
import { authRouter } from "./auth.routes.js";
import { dashboardRouter } from "./dashboard.routes.js";
import { leadsRouter } from "./leads.routes.js";
import { onboardingRouter } from "./onboarding.routes.js";
import { ordersRouter } from "./orders.routes.js";
import { resultsRouter } from "./results.routes.js";
import { webhooksRouter } from "./webhooks.routes.js";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/onboarding", onboardingRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/orders", ordersRouter);
apiRouter.use("/results", resultsRouter);
apiRouter.use("/leads", leadsRouter);
apiRouter.use("/webhooks", webhooksRouter);
