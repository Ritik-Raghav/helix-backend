import { Router } from "express";
import { getMe, postSignIn, postSignOut, signUp } from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { signInEmailLimiter, signInIpLimiter, signUpLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { signInSchema, signUpSchema } from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post("/sign-up", signUpLimiter, validateBody(signUpSchema), signUp);
authRouter.post("/sign-in", signInIpLimiter, validateBody(signInSchema), signInEmailLimiter, postSignIn);
authRouter.post("/sign-out", postSignOut);
authRouter.get("/me", requireAuth, getMe);
