import { Router } from "express";
import { appSignUp, getMe, postAppSignIn, postSignIn, postSignOut, signUp } from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { signInEmailLimiter, signInIpLimiter, signUpLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { signInSchema, signUpSchema } from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post("/sign-up", signUpLimiter, validateBody(signUpSchema), signUp);
authRouter.post("/sign-in", signInIpLimiter, validateBody(signInSchema), signInEmailLimiter, postSignIn);
authRouter.post("/app/sign-up", signUpLimiter, validateBody(signUpSchema), appSignUp);
authRouter.post("/app/sign-in", signInIpLimiter, validateBody(signInSchema), signInEmailLimiter, postAppSignIn);
authRouter.post("/sign-out", postSignOut);
authRouter.get("/me", requireAuth, getMe);
