import { Router } from "express";
import {
  appSignUp,
  getMe,
  getSignUpOptions,
  postPasswordForgot,
  postPasswordResend,
  postPasswordReset,
  postEmailCode,
  postEmailVerify,
  postPhoneCode,
  postPhoneVerify,
  getVerifyContact,
  postAppSignIn,
  postSignIn,
  postSignOut,
  postVerifyContact,
  postVerifyContactPhone,
  postVerifyContactResend,
  signUp,
} from "../controllers/auth.controller.js";
import { requirePendingSession } from "../middleware/requirePendingSession.js";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  codeCheckLimiter,
  emailCodeSendLimiter,
  phoneCodeSendLimiter,   signInEmailLimiter,
  signInIpLimiter,
  signUpLimiter,
} from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import {
  changePhoneSchema,
  emailCodeSendSchema,
  emailCodeVerifySchema,
  passwordForgotSchema,
  passwordResendSchema,
  passwordResetSchema,
  phoneCodeSendSchema,
  phoneCodeVerifySchema,
  resendCodeSchema,
  signInSchema,
  signUpSchema,
  verifyContactSchema,
} from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post("/sign-up", signUpLimiter, validateBody(signUpSchema), signUp);
authRouter.post("/sign-in", signInIpLimiter, validateBody(signInSchema), signInEmailLimiter, postSignIn);
authRouter.post("/app/sign-up", signUpLimiter, validateBody(signUpSchema), appSignUp);
authRouter.post("/app/sign-in", signInIpLimiter, validateBody(signInSchema), signInEmailLimiter, postAppSignIn);
authRouter.post("/sign-out", postSignOut);
authRouter.get("/me", requireAuth, getMe);

authRouter.get("/verify-contact", requirePendingSession, getVerifyContact);
authRouter.post("/verify-contact", codeCheckLimiter, requirePendingSession, validateBody(verifyContactSchema), postVerifyContact);
authRouter.post("/verify-contact/resend", codeCheckLimiter, requirePendingSession, validateBody(resendCodeSchema), postVerifyContactResend);
authRouter.post("/verify-contact/phone", codeCheckLimiter, requirePendingSession, validateBody(changePhoneSchema), postVerifyContactPhone);

authRouter.get("/sign-up-options", getSignUpOptions);
authRouter.post("/phone/send", phoneCodeSendLimiter, validateBody(phoneCodeSendSchema), postPhoneCode);
authRouter.post("/phone/verify", codeCheckLimiter, validateBody(phoneCodeVerifySchema), postPhoneVerify);
authRouter.post("/email/send", emailCodeSendLimiter, validateBody(emailCodeSendSchema), postEmailCode);
authRouter.post("/email/verify", codeCheckLimiter, validateBody(emailCodeVerifySchema), postEmailVerify);

authRouter.post("/password/forgot", phoneCodeSendLimiter, validateBody(passwordForgotSchema), postPasswordForgot);
authRouter.post("/password/resend", phoneCodeSendLimiter, validateBody(passwordResendSchema), postPasswordResend);
authRouter.post("/password/reset", codeCheckLimiter, validateBody(passwordResetSchema), postPasswordReset);
