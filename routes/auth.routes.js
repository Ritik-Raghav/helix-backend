import { Router } from "express";
import { signUpLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { signUp } from "../controllers/auth.controller.js";
import { signUpSchema } from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post("/sign-up", signUpLimiter, validateBody(signUpSchema), signUp);
