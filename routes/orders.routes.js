import { Router } from "express";
import { getBloodTest, postKitReceived } from "../controllers/orders.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { validateParams } from "../middleware/validate.js";
import { orderParamsSchema } from "../validators/orders.validator.js";

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

ordersRouter.get("/blood-test/:orderId", validateParams(orderParamsSchema), getBloodTest);
ordersRouter.post("/blood-test/:orderId/kit-received", validateParams(orderParamsSchema), postKitReceived);
