import { Router } from "express";
import { getMe, postSignIn, postSignOut, postVerify } from "../controllers/adminAuth.controller.js";
import {
  deletePhoto,
  deleteTimeOff,
  getList,
  getOne,
  getPhoto,
  patchPractitioner,
  postPractitioner,
  postTimeOff,
  putHours,
  putPhoto,
} from "../controllers/adminPractitioners.controller.js";
import {
  getList as getConsultationList,
  getOne as getConsultation,
  postComplete,
  postDelay,
  postPublishNotes,
  postStart,
  putNotes,
} from "../controllers/staffConsultations.controller.js";
import {
  getAttachment as getMessageAttachment,
  getList as getMessageList,
  getOne as getMessageThread,
  postClose as postCloseThread,
  postReopen as postReopenThread,
  postReply,
  putAssignee,
} from "../controllers/staffMessages.controller.js";
import { getList as getLeadList, getOne as getLead, postStatus as postLeadStatus } from "../controllers/adminLeads.controller.js";
import {
  getOverview as getBillingOverview,
  getPayment,
  getPayments,
  getSubscription,
  getSubscriptions,
  postCancel as postCancelSubscription,
  postRefund,
  postSync as postSyncSubscription,
} from "../controllers/adminBilling.controller.js";
import {
  getBloodTest,
  getBloodTests,
  getRing,
  getRings,
  patchRing,
  postBloodTestSync,
  postRingStatus,
  postSizingKitSent,
} from "../controllers/adminOrders.controller.js";
import { ORDER_VIEW_ROLES, RING_MANAGE_ROLES } from "../config/adminOrders.js";
import { BILLING_MANAGE_ROLES, BILLING_STAFF_ROLES } from "../config/billing.js";
import { LEAD_STAFF_ROLES } from "../config/leads.js";
import { STAFF_MESSAGE_ROLES } from "../config/messages.js";
import { requireAdminOrigin } from "../middleware/requireAdminOrigin.js";
import { requireStaff } from "../middleware/requireStaff.js";
import { requireStaffRole } from "../middleware/requireStaffRole.js";
import { staffSignInLimiter } from "../middleware/rateLimit.js";
import { uploadSingleFile } from "../middleware/upload.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import { staffSignInSchema, staffVerifySchema } from "../validators/adminAuth.validator.js";
import {
  createPractitionerSchema,
  hoursSchema,
  practitionerListQuerySchema,
  practitionerParamsSchema,
  timeOffParamsSchema,
  timeOffSchema,
  updatePractitionerSchema,
} from "../validators/adminPractitioners.validator.js";
import {
  noteSchema,
  staffConsultationListQuerySchema,
  staffConsultationParamsSchema,
} from "../validators/staffConsultations.validator.js";
import {
  paymentListQuerySchema,
  paymentParamsSchema,
  reasonSchema,
  subscriptionListQuerySchema,
  subscriptionParamsSchema,
} from "../validators/adminBilling.validator.js";
import {
  bloodTestListQuerySchema,
  orderParamsSchema,
  ringListQuerySchema,
  ringSizeSchema,
  ringStatusSchema,
} from "../validators/adminOrders.validator.js";
import { leadParamsSchema, leadStatusSchema, staffLeadListQuerySchema } from "../validators/leads.validator.js";
import {
  attachmentParamsSchema,
  attachmentQuerySchema,
  staffAssignSchema,
  staffReplySchema,
  staffThreadListQuerySchema,
  threadParamsSchema,
} from "../validators/messages.validator.js";

export const adminRouter = Router();

adminRouter.use(requireAdminOrigin);

adminRouter.post("/auth/sign-in", staffSignInLimiter, validateBody(staffSignInSchema), postSignIn);
adminRouter.post("/auth/verify", staffSignInLimiter, validateBody(staffVerifySchema), postVerify);
adminRouter.get("/auth/me", requireStaff(), getMe);
adminRouter.post("/auth/sign-out", postSignOut);

const practitioners = Router();
const byId = validateParams(practitionerParamsSchema);

practitioners.use(requireStaff("ADMIN", "OPS"));
practitioners.get("/", validateQuery(practitionerListQuerySchema), getList);
practitioners.post("/", validateBody(createPractitionerSchema), postPractitioner);
practitioners.get("/:practitionerId", byId, getOne);
practitioners.patch("/:practitionerId", byId, validateBody(updatePractitionerSchema), patchPractitioner);
practitioners.put("/:practitionerId/hours", byId, validateBody(hoursSchema), putHours);
practitioners.post("/:practitionerId/time-off", byId, validateBody(timeOffSchema), postTimeOff);
practitioners.delete("/:practitionerId/time-off/:timeOffId", validateParams(timeOffParamsSchema), deleteTimeOff);
practitioners.get("/:practitionerId/photo", byId, getPhoto);
practitioners.put("/:practitionerId/photo", byId, uploadSingleFile, putPhoto);
practitioners.delete("/:practitionerId/photo", byId, deletePhoto);

adminRouter.use("/practitioners", practitioners);

const consultations = Router();
const consultationId = validateParams(staffConsultationParamsSchema);

consultations.use(requireStaff("CLINICIAN", "PRACTITIONER", "ADMIN", "OPS"));
consultations.get("/", validateQuery(staffConsultationListQuerySchema), getConsultationList);
consultations.get("/:consultationId", consultationId, getConsultation);
consultations.post("/:consultationId/start", consultationId, postStart);
consultations.post("/:consultationId/delay", consultationId, postDelay);
consultations.post("/:consultationId/complete", consultationId, postComplete);
consultations.put("/:consultationId/notes", consultationId, validateBody(noteSchema), putNotes);
consultations.post("/:consultationId/notes/publish", consultationId, postPublishNotes);

adminRouter.use("/consultations", consultations);

const messages = Router();
const threadId = validateParams(threadParamsSchema);

messages.use(requireStaff(...STAFF_MESSAGE_ROLES));
messages.get("/", validateQuery(staffThreadListQuerySchema), getMessageList);
messages.get("/attachments/:documentId", validateParams(attachmentParamsSchema), validateQuery(attachmentQuerySchema), getMessageAttachment);
messages.get("/:threadId", threadId, getMessageThread);
messages.post("/:threadId/reply", threadId, validateBody(staffReplySchema), postReply);
messages.put("/:threadId/assignee", threadId, validateBody(staffAssignSchema), putAssignee);
messages.post("/:threadId/close", threadId, postCloseThread);
messages.post("/:threadId/reopen", threadId, postReopenThread);

adminRouter.use("/messages", messages);

const leads = Router();
const leadId = validateParams(leadParamsSchema);

leads.use(requireStaff(...LEAD_STAFF_ROLES));
leads.get("/", validateQuery(staffLeadListQuerySchema), getLeadList);
leads.get("/:leadId", leadId, getLead);
leads.post("/:leadId/status", leadId, validateBody(leadStatusSchema), postLeadStatus);

adminRouter.use("/leads", leads);

const billing = Router();
const paymentId = validateParams(paymentParamsSchema);
const subscriptionId = validateParams(subscriptionParamsSchema);
const adminOnly = requireStaffRole(...BILLING_MANAGE_ROLES);

billing.use(requireStaff(...BILLING_STAFF_ROLES));
billing.get("/overview", getBillingOverview);
billing.get("/payments", validateQuery(paymentListQuerySchema), getPayments);
billing.get("/payments/:paymentId", paymentId, getPayment);
billing.post("/payments/:paymentId/refund", paymentId, adminOnly, validateBody(reasonSchema), postRefund);
billing.get("/subscriptions", validateQuery(subscriptionListQuerySchema), getSubscriptions);
billing.get("/subscriptions/:subscriptionId", subscriptionId, getSubscription);
billing.post("/subscriptions/:subscriptionId/cancel", subscriptionId, adminOnly, validateBody(reasonSchema), postCancelSubscription);
billing.post("/subscriptions/:subscriptionId/sync", subscriptionId, postSyncSubscription);

adminRouter.use("/billing", billing);

const orders = Router();
const orderId = validateParams(orderParamsSchema);
const ringManagers = requireStaffRole(...RING_MANAGE_ROLES);

orders.use(requireStaff(...ORDER_VIEW_ROLES));
orders.get("/blood-tests", validateQuery(bloodTestListQuerySchema), getBloodTests);
orders.get("/blood-tests/:orderId", orderId, getBloodTest);
orders.post("/blood-tests/:orderId/sync", orderId, postBloodTestSync);
orders.get("/rings", validateQuery(ringListQuerySchema), getRings);
orders.get("/rings/:orderId", orderId, getRing);
orders.patch("/rings/:orderId", orderId, ringManagers, validateBody(ringSizeSchema), patchRing);
orders.post("/rings/:orderId/status", orderId, ringManagers, validateBody(ringStatusSchema), postRingStatus);
orders.post("/rings/:orderId/sizing-kit-sent", orderId, ringManagers, postSizingKitSent);

adminRouter.use("/orders", orders);
