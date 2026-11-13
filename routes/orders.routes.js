import { Router } from "express";
import {
  getBloodTest,
  getOrders,
  getRing,
  patchRingAddress,
  patchRingSize,
  postKitReceived,
} from "../controllers/orders.controller.js";
import { requireRegistered } from "../middleware/requireRegistered.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import { orderParamsSchema, ringAddressSchema, ringSizeSchema } from "../validators/orders.validator.js";

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

const byId = validateParams(orderParamsSchema);

ordersRouter.get("/", requireRegistered, getOrders);
ordersRouter.get("/ring/:orderId", byId, getRing);
ordersRouter.patch("/ring/:orderId/size", byId, validateBody(ringSizeSchema), patchRingSize);
ordersRouter.patch("/ring/:orderId/address", byId, validateBody(ringAddressSchema), patchRingAddress);
ordersRouter.get("/blood-test/:orderId", validateParams(orderParamsSchema), getBloodTest);
ordersRouter.post("/blood-test/:orderId/kit-received", validateParams(orderParamsSchema), postKitReceived);
