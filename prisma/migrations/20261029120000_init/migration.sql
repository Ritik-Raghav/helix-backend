-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "audit";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "billing";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "care";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "clinical_drafts";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "comms";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "identity";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "ring";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "voyage";

-- CreateEnum
CREATE TYPE "audit"."ActorType" AS ENUM ('GUEST', 'STAFF', 'SYSTEM', 'PROVIDER');

-- CreateEnum
CREATE TYPE "care"."AppointmentCategory" AS ENUM ('PHLEBOTOMY', 'SCAN', 'CONSULTATION', 'THERAPY', 'ONBOARD_DIAGNOSTIC', 'VOYAGE_ACTIVITY', 'EXCURSION', 'REMINDER');

-- CreateEnum
CREATE TYPE "care"."AppointmentStatus" AS ENUM ('REQUESTED', 'PENDING', 'CONFIRMED', 'EN_ROUTE', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'RESCHEDULE_REQUESTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "audit"."OutboxStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "billing"."ProductKind" AS ENUM ('VOYAGE_PACKAGE', 'MEMBERSHIP');

-- CreateEnum
CREATE TYPE "billing"."BillingInterval" AS ENUM ('ONE_OFF', 'MONTH', 'YEAR');

-- CreateEnum
CREATE TYPE "billing"."SubscriptionStatus" AS ENUM ('PENDING_PAYMENT', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "billing"."PaymentPurpose" AS ENUM ('PACKAGE', 'MEMBERSHIP', 'MEDICATION', 'FORMULATION', 'OTHER');

-- CreateEnum
CREATE TYPE "billing"."PaymentStatus" AS ENUM ('PENDING', 'REQUIRES_ACTION', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "billing"."InvoiceStatus" AS ENUM ('DRAFT', 'OPEN', 'PAID', 'VOID', 'UNCOLLECTIBLE');

-- CreateEnum
CREATE TYPE "care"."ProgrammeType" AS ENUM ('CELLULAR_ADVANTAGE', 'SACRED_VITALITY');

-- CreateEnum
CREATE TYPE "care"."ProgrammeStatus" AS ENUM ('AWAITING_REVIEW', 'ACTIVE_PLAN', 'MONITORING', 'REFERRED_EXTERNALLY');

-- CreateEnum
CREATE TYPE "care"."ConsultationStatus" AS ENUM ('PENDING', 'BOOKED', 'WAITING_ROOM', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'DECLINED', 'CANCELLED', 'PRACTITIONER_DELAYED');

-- CreateEnum
CREATE TYPE "care"."PlanStatus" AS ENUM ('PROVISIONAL', 'APPROVED', 'FINAL', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "care"."InteractionReviewStatus" AS ENUM ('PENDING', 'COMPLETED', 'CONCERNS_RAISED');

-- CreateEnum
CREATE TYPE "clinical_drafts"."DraftStatus" AS ENUM ('DRAFT', 'SUBMITTED_FOR_APPROVAL', 'PUBLISHED', 'DISCARDED');

-- CreateEnum
CREATE TYPE "comms"."ThreadTopic" AS ENUM ('CARE_TEAM', 'MEDICAL_DOCTOR', 'AYURVEDIC_PRACTITIONER', 'VOYAGE_SUPPORT', 'BILLING', 'GENERAL');

-- CreateEnum
CREATE TYPE "comms"."NotificationCategory" AS ENUM ('ACCOUNT', 'APPOINTMENTS', 'ORDERS', 'RESULTS', 'FINDINGS', 'MESSAGES', 'MEDICATION', 'SCHEDULE_CHANGES', 'RING', 'BILLING', 'CONSENT', 'MARKETING');

-- CreateEnum
CREATE TYPE "comms"."NotificationChannel" AS ENUM ('IN_APP', 'EMAIL', 'SMS', 'PUSH');

-- CreateEnum
CREATE TYPE "comms"."DeliveryStatus" AS ENUM ('QUEUED', 'SENT', 'DELIVERED', 'FAILED');

-- CreateEnum
CREATE TYPE "care"."DocumentKind" AS ENUM ('QUESTIONNAIRE_UPLOAD', 'LAB_REPORT', 'SCAN_REPORT', 'ONBOARD_REPORT', 'APPROVED_SUMMARY', 'BLUEPRINT', 'INVOICE', 'RECEIPT', 'CONSENT_COPY', 'MESSAGE_ATTACHMENT', 'DATA_EXPORT', 'OTHER');

-- CreateEnum
CREATE TYPE "care"."VirusScanStatus" AS ENUM ('PENDING', 'CLEAN', 'INFECTED', 'FAILED');

-- CreateEnum
CREATE TYPE "care"."ProviderType" AS ENUM ('LABORATORY', 'SCAN_CLINIC', 'PHARMACY', 'RING_VENDOR', 'FORMULATION_MAKER', 'COURIER', 'HELIX_BACK_OFFICE', 'HELIX_ONBOARD_TEAM');

-- CreateEnum
CREATE TYPE "identity"."GuestRoute" AS ENUM ('VOYAGE', 'NON_VOYAGE');

-- CreateEnum
CREATE TYPE "identity"."RouteStatus" AS ENUM ('SELECTED', 'CONFIRMED', 'CHANGE_REQUESTED', 'CHANGE_PENDING_APPROVAL', 'CHANGED', 'CHANGE_DECLINED');

-- CreateEnum
CREATE TYPE "identity"."OnboardingStep" AS ENUM ('ACCOUNT', 'ROUTE', 'CONSENT', 'ASSESSMENT', 'DIAGNOSTICS', 'PAYMENT', 'COMPLETE');

-- CreateEnum
CREATE TYPE "identity"."GuestStatus" AS ENUM ('PENDING_VERIFICATION', 'ACTIVE', 'LOCKED', 'CLOSURE_PENDING', 'CLOSED');

-- CreateEnum
CREATE TYPE "identity"."AddressType" AS ENUM ('HOME', 'DELIVERY', 'COLLECTION', 'BILLING');

-- CreateEnum
CREATE TYPE "identity"."ContactChannel" AS ENUM ('EMAIL', 'PHONE');

-- CreateEnum
CREATE TYPE "identity"."OtpPurpose" AS ENUM ('SIGN_UP_VERIFICATION', 'SIGN_IN', 'CONTACT_CHANGE');

-- CreateEnum
CREATE TYPE "identity"."StaffRole" AS ENUM ('ADMIN', 'CLINICIAN', 'PRACTITIONER', 'OPS', 'SUPPORT', 'VOYAGE_OPS');

-- CreateEnum
CREATE TYPE "identity"."RequestStatus" AS ENUM ('REQUESTED', 'PENDING_APPROVAL', 'APPROVED', 'DECLINED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "identity"."AccountRequestType" AS ENUM ('DATA_EXPORT', 'ACCOUNT_CLOSURE');

-- CreateEnum
CREATE TYPE "care"."OrderType" AS ENUM ('BLOOD_TEST', 'SCAN', 'RING', 'RING_SIZING_KIT', 'REPEAT_BLOOD_TEST', 'REPEAT_SCAN', 'MEDICATION', 'FORMULATION');

-- CreateEnum
CREATE TYPE "care"."OrderStatus" AS ENUM ('DRAFT', 'ORDERED', 'KIT_DISPATCHED', 'KIT_DELIVERED', 'COLLECTION_BOOKED', 'SAMPLE_COLLECTED', 'LAB_RECEIVED', 'ANALYSING', 'RESULT_RECEIVED', 'REQUESTED', 'APPOINTMENT_BOOKED', 'CONFIRMED', 'SCAN_COMPLETED', 'REPORT_RECEIVED', 'DETAILS_REQUIRED', 'PROCESSING', 'DISPATCHED', 'DELIVERED', 'CONNECTED', 'RETURNED', 'REPLACEMENT', 'PRESCRIPTION_READY', 'APPROVED', 'PAYMENT_DUE', 'PREPARING', 'ON_HOLD', 'REVIEW_DUE', 'DECLINED', 'ACTION_REQUIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "care"."TimeSlot" AS ENUM ('MORNING', 'MIDDAY', 'AFTERNOON');

-- CreateEnum
CREATE TYPE "care"."ShipmentStatus" AS ENUM ('PENDING', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RETURNED');

-- CreateEnum
CREATE TYPE "care"."QuestionnaireStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'AMENDMENT_IN_PROGRESS');

-- CreateEnum
CREATE TYPE "care"."ReportType" AS ENUM ('BLOOD', 'SCAN', 'ONBOARD', 'RING_SUMMARY', 'OTHER');

-- CreateEnum
CREATE TYPE "care"."ReportPhase" AS ENUM ('PRE_VOYAGE', 'ONBOARD', 'FOLLOW_UP');

-- CreateEnum
CREATE TYPE "care"."ReportReviewStatus" AS ENUM ('UPLOADED', 'REVIEW_IN_PROGRESS', 'REVIEWED');

-- CreateEnum
CREATE TYPE "care"."ValueVerification" AS ENUM ('UNVERIFIED', 'VERIFIED', 'CORRECTED');

-- CreateEnum
CREATE TYPE "care"."ValueFlag" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "care"."ReviewOutcome" AS ENUM ('NO_ACTION', 'CONSULTATION_REQUIRED', 'MONITORING', 'EXTERNAL_REFERRAL');

-- CreateEnum
CREATE TYPE "care"."FindingUrgency" AS ENUM ('ROUTINE', 'PROMPT', 'URGENT');

-- CreateEnum
CREATE TYPE "care"."OutcomeType" AS ENUM ('MONITORING_ONLY', 'GP_REFERRAL', 'SPECIALIST_REFERRAL', 'URGENT_CARE');

-- CreateEnum
CREATE TYPE "ring"."RingVendor" AS ENUM ('OURA', 'ULTRAHUMAN', 'RINGCONN', 'OTHER');

-- CreateEnum
CREATE TYPE "ring"."RingDeviceStatus" AS ENUM ('ORDERED', 'DELIVERED', 'ACTIVE', 'RETURNED', 'REPLACED', 'LOST');

-- CreateEnum
CREATE TYPE "ring"."RingConnectionStatus" AS ENUM ('NOT_CONNECTED', 'AUTHORISING', 'SYNCING', 'CONNECTED', 'PERMISSION_DENIED', 'DISCONNECTED', 'ERROR');

-- CreateEnum
CREATE TYPE "ring"."SyncRunStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'PARTIAL', 'FAILED');

-- CreateEnum
CREATE TYPE "ring"."RingMetric" AS ENUM ('SLEEP_DURATION', 'SLEEP_SCORE', 'STEPS', 'ACTIVE_MINUTES', 'RESTING_HEART_RATE', 'HRV', 'READINESS', 'TEMPERATURE_DEVIATION', 'RESPIRATORY_RATE', 'SPO2');

-- CreateEnum
CREATE TYPE "voyage"."VoyageStatus" AS ENUM ('SCHEDULED', 'BOARDING', 'AT_SEA', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "voyage"."BoardingStatus" AS ENUM ('NOT_BOARDED', 'BOARDED', 'DISEMBARKED');

-- CreateEnum
CREATE TYPE "voyage"."TaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE');

-- CreateEnum
CREATE TYPE "voyage"."BlueprintStatus" AS ENUM ('GATHERING_INFORMATION', 'REVIEWS_IN_PROGRESS', 'AWAITING_APPROVALS', 'READY');

-- CreateTable
CREATE TABLE "care"."Appointment" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "category" "care"."AppointmentCategory" NOT NULL,
    "status" "care"."AppointmentStatus" NOT NULL DEFAULT 'PENDING',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "timezone" TEXT NOT NULL,
    "locationName" TEXT,
    "locationDetails" JSONB,
    "responsibleTeam" TEXT,
    "assigneeName" TEXT,
    "assigneePhone" TEXT,
    "preparation" JSONB,
    "included" BOOLEAN NOT NULL DEFAULT true,
    "priceMinor" INTEGER,
    "currency" CHAR(3),
    "referenceCode" TEXT,
    "changePendingAck" BOOLEAN NOT NULL DEFAULT false,
    "orderId" UUID,
    "providerId" UUID,
    "voyageId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."AppointmentChange" (
    "id" UUID NOT NULL,
    "appointmentId" UUID NOT NULL,
    "previousStartsAt" TIMESTAMP(3) NOT NULL,
    "newStartsAt" TIMESTAMP(3) NOT NULL,
    "previousLocation" TEXT,
    "newLocation" TEXT,
    "reason" TEXT,
    "changedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedAt" TIMESTAMP(3),

    CONSTRAINT "AppointmentChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit"."AuditEvent" (
    "id" UUID NOT NULL,
    "actorType" "audit"."ActorType" NOT NULL,
    "actorId" UUID,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" UUID,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "requestId" TEXT,
    "metadata" JSONB,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit"."OutboxEvent" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "audit"."OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit"."WebhookEvent" (
    "id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "error" TEXT,

    CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing"."BillingProduct" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "kind" "billing"."ProductKind" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priceMinor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "interval" "billing"."BillingInterval" NOT NULL,
    "inclusions" TEXT[],
    "stripePriceId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing"."Subscription" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "status" "billing"."SubscriptionStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "stripeSubscriptionId" TEXT,
    "currentPeriodStart" TIMESTAMP(3),
    "currentPeriodEnd" TIMESTAMP(3),
    "monitoringUntil" TIMESTAMP(3),
    "cancelAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing"."PaymentMethod" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "stripePaymentMethodId" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "last4" CHAR(4) NOT NULL,
    "expMonth" INTEGER NOT NULL,
    "expYear" INTEGER NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing"."Payment" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "purpose" "billing"."PaymentPurpose" NOT NULL,
    "status" "billing"."PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amountMinor" INTEGER NOT NULL,
    "taxMinor" INTEGER NOT NULL DEFAULT 0,
    "currency" CHAR(3) NOT NULL,
    "stripePaymentIntentId" TEXT,
    "failureReason" TEXT,
    "subscriptionId" UUID,
    "orderId" UUID,
    "invoiceId" UUID,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing"."Invoice" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "stripeInvoiceId" TEXT,
    "status" "billing"."InvoiceStatus" NOT NULL DEFAULT 'OPEN',
    "subtotalMinor" INTEGER NOT NULL,
    "taxMinor" INTEGER NOT NULL,
    "totalMinor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "documentId" UUID,
    "issuedAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing"."InvoiceLineItem" (
    "id" UUID NOT NULL,
    "invoiceId" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "included" BOOLEAN NOT NULL,
    "amountMinor" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "InvoiceLineItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Programme" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "type" "care"."ProgrammeType" NOT NULL,
    "status" "care"."ProgrammeStatus" NOT NULL DEFAULT 'AWAITING_REVIEW',
    "responsibleStaffId" UUID,
    "goals" TEXT[],
    "approvedSummaryEnc" BYTEA,
    "nextReviewAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Programme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Consultation" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "programmeId" UUID NOT NULL,
    "practitionerId" UUID,
    "appointmentId" UUID NOT NULL,
    "status" "care"."ConsultationStatus" NOT NULL DEFAULT 'PENDING',
    "purpose" TEXT,
    "videoRoomId" TEXT,
    "approvedOutcomeEnc" BYTEA,
    "outcomeApprovedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Consultation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Plan" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "status" "care"."PlanStatus" NOT NULL,
    "currentVersionId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."PlanVersion" (
    "id" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "care"."PlanStatus" NOT NULL,
    "contentEnc" BYTEA NOT NULL,
    "approvedById" UUID NOT NULL,
    "approvedAt" TIMESTAMP(3) NOT NULL,
    "nextReviewAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."PlanTask" (
    "id" UUID NOT NULL,
    "planVersionId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "programme" "care"."ProgrammeType",
    "isClinical" BOOLEAN NOT NULL DEFAULT false,
    "dueAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlanTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Prescription" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "programmeId" UUID,
    "prescriberId" UUID NOT NULL,
    "pharmacyId" UUID,
    "orderId" UUID NOT NULL,
    "directions" TEXT NOT NULL,
    "safetyInfoEnc" BYTEA,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewDueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Prescription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."PrescriptionItem" (
    "id" UUID NOT NULL,
    "prescriptionId" UUID NOT NULL,
    "medicineName" TEXT NOT NULL,
    "strength" TEXT NOT NULL,
    "quantity" TEXT NOT NULL,
    "directions" TEXT,

    CONSTRAINT "PrescriptionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Formulation" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "programmeId" UUID,
    "practitionerId" UUID NOT NULL,
    "makerId" UUID,
    "orderId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "instructions" TEXT NOT NULL,
    "interactionReviewStatus" "care"."InteractionReviewStatus" NOT NULL DEFAULT 'PENDING',
    "approvedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Formulation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinical_drafts"."ReviewDraft" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "reportIds" UUID[],
    "bodyEnc" BYTEA NOT NULL,
    "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
    "status" "clinical_drafts"."DraftStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedReviewId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinical_drafts"."PlanDraft" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "contentEnc" BYTEA NOT NULL,
    "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
    "status" "clinical_drafts"."DraftStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedPlanVersionId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinical_drafts"."BlueprintDraft" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "section" TEXT NOT NULL,
    "contentEnc" BYTEA NOT NULL,
    "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
    "status" "clinical_drafts"."DraftStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlueprintDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comms"."MessageThread" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "topic" "comms"."ThreadTopic" NOT NULL,
    "subject" TEXT,
    "assignedStaffId" UUID,
    "lastMessageAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageThread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comms"."Message" (
    "id" UUID NOT NULL,
    "threadId" UUID NOT NULL,
    "senderType" "audit"."ActorType" NOT NULL,
    "senderGuestId" UUID,
    "senderStaffId" UUID,
    "bodyEnc" BYTEA NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comms"."Notification" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "category" "comms"."NotificationCategory" NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "deepLink" TEXT NOT NULL,
    "requiresAck" BOOLEAN NOT NULL DEFAULT false,
    "acknowledgedAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comms"."NotificationDelivery" (
    "id" UUID NOT NULL,
    "notificationId" UUID NOT NULL,
    "channel" "comms"."NotificationChannel" NOT NULL,
    "status" "comms"."DeliveryStatus" NOT NULL DEFAULT 'QUEUED',
    "providerMessageId" TEXT,
    "failureReason" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comms"."NotificationPreference" (
    "guestId" UUID NOT NULL,
    "category" "comms"."NotificationCategory" NOT NULL,
    "channel" "comms"."NotificationChannel" NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("guestId","category","channel")
);

-- CreateTable
CREATE TABLE "comms"."PushSubscription" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit"."ConsentDocument" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL,
    "effectiveAt" TIMESTAMP(3) NOT NULL,
    "retiredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsentDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit"."ConsentRecord" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "consentDocumentId" UUID NOT NULL,
    "accepted" BOOLEAN NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "withdrawnAt" TIMESTAMP(3),
    "ipAddress" TEXT NOT NULL,
    "userAgent" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Document" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "kind" "care"."DocumentKind" NOT NULL,
    "s3Key" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "pageCount" INTEGER,
    "scanStatus" "care"."VirusScanStatus" NOT NULL DEFAULT 'PENDING',
    "uploadedByType" "audit"."ActorType" NOT NULL,
    "uploadedById" UUID,
    "questionnaireId" UUID,
    "messageId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Provider" (
    "id" UUID NOT NULL,
    "type" "care"."ProviderType" NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "addressLine1" TEXT,
    "city" TEXT,
    "postcode" TEXT,
    "countryCode" CHAR(2),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "accessibilityNotes" TEXT,
    "integrationKey" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Provider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity"."Guest" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "phoneE164" TEXT NOT NULL,
    "fullName" VARCHAR(120) NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "countryCode" CHAR(2) NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Europe/London',
    "locale" TEXT NOT NULL DEFAULT 'en-GB',
    "passwordHash" TEXT NOT NULL,
    "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
    "status" "identity"."GuestStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "route" "identity"."GuestRoute",
    "routeStatus" "identity"."RouteStatus",
    "onboardingStep" "identity"."OnboardingStep" NOT NULL DEFAULT 'ACCOUNT',
    "onboardingCompleted" "identity"."OnboardingStep"[],
    "emailVerifiedAt" TIMESTAMP(3),
    "phoneVerifiedAt" TIMESTAMP(3),
    "eligibilityConfirmedAt" TIMESTAMP(3),
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Guest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity"."Address" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "type" "identity"."AddressType" NOT NULL,
    "label" TEXT,
    "line1" TEXT NOT NULL,
    "line2" TEXT,
    "city" TEXT NOT NULL,
    "region" TEXT,
    "postcode" TEXT NOT NULL,
    "countryCode" CHAR(2) NOT NULL,
    "accessNotes" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Address_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity"."Session" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "verifiedOnly" BOOLEAN NOT NULL DEFAULT false,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity"."Passkey" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "credentialId" TEXT NOT NULL,
    "publicKey" BYTEA NOT NULL,
    "counter" BIGINT NOT NULL DEFAULT 0,
    "transports" TEXT[],
    "deviceName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),

    CONSTRAINT "Passkey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity"."OtpChallenge" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "purpose" "identity"."OtpPurpose" NOT NULL,
    "channel" "identity"."ContactChannel" NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OtpChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity"."PasswordResetToken" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity"."StaffUser" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "identity"."StaffRole" NOT NULL,
    "title" TEXT,
    "photoUrl" TEXT,
    "mfaRequired" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity"."RouteChangeRequest" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "fromRoute" "identity"."GuestRoute" NOT NULL,
    "toRoute" "identity"."GuestRoute" NOT NULL,
    "reason" TEXT,
    "status" "identity"."RequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "decidedById" UUID,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RouteChangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity"."AccountRequest" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "type" "identity"."AccountRequestType" NOT NULL,
    "status" "identity"."RequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "documentId" UUID,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "AccountRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity"."WaitlistEntry" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "countryCode" CHAR(2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WaitlistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Order" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "type" "care"."OrderType" NOT NULL,
    "status" "care"."OrderStatus" NOT NULL DEFAULT 'DRAFT',
    "providerId" UUID,
    "addressId" UUID,
    "referenceCode" TEXT NOT NULL,
    "externalRef" TEXT,
    "title" TEXT NOT NULL,
    "included" BOOLEAN NOT NULL DEFAULT true,
    "priceMinor" INTEGER,
    "currency" CHAR(3),
    "orderedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."OrderStatusEvent" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "fromStatus" "care"."OrderStatus",
    "toStatus" "care"."OrderStatus" NOT NULL,
    "source" "audit"."ActorType" NOT NULL,
    "note" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderStatusEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."BloodTestDetails" (
    "orderId" UUID NOT NULL,
    "panelName" TEXT NOT NULL,
    "biomarkers" TEXT[],
    "preferredFrom" DATE,
    "preferredTo" DATE,
    "preferredTimeSlot" "care"."TimeSlot",
    "fastingHours" INTEGER,
    "kitReceivedAt" TIMESTAMP(3),

    CONSTRAINT "BloodTestDetails_pkey" PRIMARY KEY ("orderId")
);

-- CreateTable
CREATE TABLE "care"."ScanDetails" (
    "orderId" UUID NOT NULL,
    "scanName" TEXT NOT NULL,
    "scanTypes" TEXT[],
    "preferredFrom" DATE,
    "preferredTo" DATE,
    "preparation" JSONB,

    CONSTRAINT "ScanDetails_pkey" PRIMARY KEY ("orderId")
);

-- CreateTable
CREATE TABLE "care"."RingOrderDetails" (
    "orderId" UUID NOT NULL,
    "size" INTEGER,
    "sizingKitRequested" BOOLEAN NOT NULL DEFAULT false,
    "vendor" TEXT NOT NULL,
    "replacesOrderId" UUID,

    CONSTRAINT "RingOrderDetails_pkey" PRIMARY KEY ("orderId")
);

-- CreateTable
CREATE TABLE "care"."Shipment" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "courier" TEXT NOT NULL,
    "trackingNumber" TEXT,
    "trackingUrl" TEXT,
    "status" "care"."ShipmentStatus" NOT NULL DEFAULT 'PENDING',
    "dispatchedAt" TIMESTAMP(3),
    "expectedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."QuestionnaireTemplate" (
    "id" UUID NOT NULL,
    "version" TEXT NOT NULL,
    "definition" JSONB NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionnaireTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Questionnaire" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "templateId" UUID NOT NULL,
    "status" "care"."QuestionnaireStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "currentSection" INTEGER NOT NULL DEFAULT 1,
    "progressPercent" INTEGER NOT NULL DEFAULT 0,
    "answersEnc" BYTEA,
    "lastSavedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "submittedSnapshotEnc" BYTEA,
    "urgentSafetyTriggeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Questionnaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."QuestionnaireAmendment" (
    "id" UUID NOT NULL,
    "questionnaireId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "changesEnc" BYTEA NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionnaireAmendment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Report" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "orderId" UUID,
    "providerId" UUID,
    "documentId" UUID NOT NULL,
    "type" "care"."ReportType" NOT NULL,
    "phase" "care"."ReportPhase" NOT NULL,
    "title" TEXT NOT NULL,
    "referenceCode" TEXT,
    "reportDate" DATE,
    "collectionDate" DATE,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "visibleToGuestAt" TIMESTAMP(3),
    "reviewStatus" "care"."ReportReviewStatus" NOT NULL DEFAULT 'UPLOADED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."StructuredValue" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "analyteCode" TEXT,
    "name" TEXT NOT NULL,
    "valueNum" DECIMAL(14,4),
    "valueText" TEXT,
    "unit" TEXT,
    "refLow" DECIMAL(14,4),
    "refHigh" DECIMAL(14,4),
    "refText" TEXT,
    "flag" "care"."ValueFlag",
    "verification" "care"."ValueVerification" NOT NULL DEFAULT 'UNVERIFIED',
    "verifiedById" UUID,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StructuredValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."StructuredValueCorrection" (
    "id" UUID NOT NULL,
    "structuredValueId" UUID NOT NULL,
    "oldValue" TEXT NOT NULL,
    "newValue" TEXT NOT NULL,
    "reason" TEXT,
    "correctedById" UUID NOT NULL,
    "correctedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StructuredValueCorrection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Review" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "programme" "care"."ProgrammeType",
    "explanationEnc" BYTEA NOT NULL,
    "ringContributionEnc" BYTEA,
    "outcome" "care"."ReviewOutcome" NOT NULL,
    "approvedAt" TIMESTAMP(3) NOT NULL,
    "acknowledgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."ReviewReport" (
    "reviewId" UUID NOT NULL,
    "reportId" UUID NOT NULL,

    CONSTRAINT "ReviewReport_pkey" PRIMARY KEY ("reviewId","reportId")
);

-- CreateTable
CREATE TABLE "care"."Finding" (
    "id" UUID NOT NULL,
    "reviewId" UUID NOT NULL,
    "urgency" "care"."FindingUrgency" NOT NULL,
    "title" TEXT NOT NULL,
    "bodyEnc" BYTEA NOT NULL,
    "actionEnc" BYTEA NOT NULL,
    "actWithinDays" INTEGER,
    "sourceReportId" UUID,
    "acknowledgedAt" TIMESTAMP(3),
    "externalCareConfirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Finding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."Outcome" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "reviewId" UUID,
    "type" "care"."OutcomeType" NOT NULL,
    "detailsEnc" BYTEA NOT NULL,
    "nextReviewAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Outcome_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."ExternalAppointment" (
    "id" UUID NOT NULL,
    "outcomeId" UUID NOT NULL,
    "providerName" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalAppointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ring"."RingDevice" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "orderId" UUID,
    "vendor" "ring"."RingVendor" NOT NULL,
    "model" TEXT,
    "size" INTEGER NOT NULL,
    "serialNumber" TEXT,
    "status" "ring"."RingDeviceStatus" NOT NULL DEFAULT 'ORDERED',
    "batteryPercent" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RingDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ring"."RingConnection" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "deviceId" UUID,
    "vendor" "ring"."RingVendor" NOT NULL,
    "status" "ring"."RingConnectionStatus" NOT NULL DEFAULT 'NOT_CONNECTED',
    "externalUserId" TEXT,
    "scopes" "ring"."RingMetric"[],
    "accessTokenEnc" BYTEA,
    "refreshTokenEnc" BYTEA,
    "tokenExpiresAt" TIMESTAMP(3),
    "connectedAt" TIMESTAMP(3),
    "lastSyncAt" TIMESTAMP(3),
    "lastError" TEXT,
    "disconnectedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RingConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ring"."RingSyncRun" (
    "id" UUID NOT NULL,
    "connectionId" UUID NOT NULL,
    "status" "ring"."SyncRunStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "recordsUpserted" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,

    CONSTRAINT "RingSyncRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ring"."RingDailyMetric" (
    "guestId" UUID NOT NULL,
    "metric" "ring"."RingMetric" NOT NULL,
    "date" DATE NOT NULL,
    "valueNum" DECIMAL(12,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "source" "ring"."RingVendor" NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RingDailyMetric_pkey" PRIMARY KEY ("guestId","metric","date")
);

-- CreateTable
CREATE TABLE "ring"."RingBaseline" (
    "guestId" UUID NOT NULL,
    "metric" "ring"."RingMetric" NOT NULL,
    "windowDays" INTEGER NOT NULL DEFAULT 28,
    "median" DECIMAL(12,3) NOT NULL,
    "low" DECIMAL(12,3) NOT NULL,
    "high" DECIMAL(12,3) NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RingBaseline_pkey" PRIMARY KEY ("guestId","metric")
);

-- CreateTable
CREATE TABLE "voyage"."Voyage" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "shipName" TEXT NOT NULL,
    "status" "voyage"."VoyageStatus" NOT NULL DEFAULT 'SCHEDULED',
    "embarkPort" TEXT NOT NULL,
    "disembarkPort" TEXT NOT NULL,
    "departsAt" TIMESTAMP(3) NOT NULL,
    "returnsAt" TIMESTAMP(3) NOT NULL,
    "shipTimezone" TEXT NOT NULL,
    "terminal" TEXT,
    "boardingOpensAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Voyage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voyage"."VoyagePortCall" (
    "id" UUID NOT NULL,
    "voyageId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "portName" TEXT NOT NULL,
    "arrivesAt" TIMESTAMP(3),
    "departsAt" TIMESTAMP(3),

    CONSTRAINT "VoyagePortCall_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voyage"."VoyageGuest" (
    "id" UUID NOT NULL,
    "voyageId" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "cabin" TEXT,
    "boardingStatus" "voyage"."BoardingStatus" NOT NULL DEFAULT 'NOT_BOARDED',
    "onboardModeEnabledAt" TIMESTAMP(3),
    "monitoringUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VoyageGuest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voyage"."VoyagePreparationTask" (
    "id" UUID NOT NULL,
    "voyageGuestId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "voyage"."TaskStatus" NOT NULL DEFAULT 'TODO',
    "dueAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "VoyagePreparationTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voyage"."Blueprint" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "voyageId" UUID NOT NULL,
    "status" "voyage"."BlueprintStatus" NOT NULL DEFAULT 'GATHERING_INFORMATION',
    "progressPercent" INTEGER NOT NULL DEFAULT 0,
    "documentId" UUID,
    "releasedAt" TIMESTAMP(3),
    "releasedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Blueprint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voyage"."BlueprintChecklistItem" (
    "id" UUID NOT NULL,
    "blueprintId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "status" "voyage"."TaskStatus" NOT NULL DEFAULT 'TODO',
    "sortOrder" INTEGER NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "BlueprintChecklistItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voyage"."BlueprintApproval" (
    "id" UUID NOT NULL,
    "blueprintId" UUID NOT NULL,
    "approverId" UUID NOT NULL,
    "programme" "care"."ProgrammeType" NOT NULL,
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlueprintApproval_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Appointment_guestId_startsAt_idx" ON "care"."Appointment"("guestId", "startsAt");

-- CreateIndex
CREATE INDEX "Appointment_voyageId_startsAt_idx" ON "care"."Appointment"("voyageId", "startsAt");

-- CreateIndex
CREATE INDEX "AppointmentChange_appointmentId_idx" ON "care"."AppointmentChange"("appointmentId");

-- CreateIndex
CREATE INDEX "AuditEvent_entityType_entityId_occurredAt_idx" ON "audit"."AuditEvent"("entityType", "entityId", "occurredAt");

-- CreateIndex
CREATE INDEX "AuditEvent_actorType_actorId_occurredAt_idx" ON "audit"."AuditEvent"("actorType", "actorId", "occurredAt");

-- CreateIndex
CREATE INDEX "OutboxEvent_status_availableAt_idx" ON "audit"."OutboxEvent"("status", "availableAt");

-- CreateIndex
CREATE UNIQUE INDEX "WebhookEvent_source_externalId_key" ON "audit"."WebhookEvent"("source", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingProduct_code_key" ON "billing"."BillingProduct"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_stripeSubscriptionId_key" ON "billing"."Subscription"("stripeSubscriptionId");

-- CreateIndex
CREATE INDEX "Subscription_guestId_status_idx" ON "billing"."Subscription"("guestId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentMethod_stripePaymentMethodId_key" ON "billing"."PaymentMethod"("stripePaymentMethodId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_stripePaymentIntentId_key" ON "billing"."Payment"("stripePaymentIntentId");

-- CreateIndex
CREATE INDEX "Payment_guestId_status_idx" ON "billing"."Payment"("guestId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_number_key" ON "billing"."Invoice"("number");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_stripeInvoiceId_key" ON "billing"."Invoice"("stripeInvoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_documentId_key" ON "billing"."Invoice"("documentId");

-- CreateIndex
CREATE INDEX "Invoice_guestId_issuedAt_idx" ON "billing"."Invoice"("guestId", "issuedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "Programme_guestId_type_key" ON "care"."Programme"("guestId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "Consultation_appointmentId_key" ON "care"."Consultation"("appointmentId");

-- CreateIndex
CREATE INDEX "Consultation_guestId_status_idx" ON "care"."Consultation"("guestId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Plan_guestId_key" ON "care"."Plan"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "Plan_currentVersionId_key" ON "care"."Plan"("currentVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "PlanVersion_planId_version_key" ON "care"."PlanVersion"("planId", "version");

-- CreateIndex
CREATE INDEX "PlanTask_planVersionId_idx" ON "care"."PlanTask"("planVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "Prescription_orderId_key" ON "care"."Prescription"("orderId");

-- CreateIndex
CREATE INDEX "Prescription_guestId_idx" ON "care"."Prescription"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "Formulation_orderId_key" ON "care"."Formulation"("orderId");

-- CreateIndex
CREATE INDEX "Formulation_guestId_idx" ON "care"."Formulation"("guestId");

-- CreateIndex
CREATE INDEX "ReviewDraft_guestId_status_idx" ON "clinical_drafts"."ReviewDraft"("guestId", "status");

-- CreateIndex
CREATE INDEX "PlanDraft_guestId_status_idx" ON "clinical_drafts"."PlanDraft"("guestId", "status");

-- CreateIndex
CREATE INDEX "BlueprintDraft_guestId_status_idx" ON "clinical_drafts"."BlueprintDraft"("guestId", "status");

-- CreateIndex
CREATE INDEX "MessageThread_guestId_lastMessageAt_idx" ON "comms"."MessageThread"("guestId", "lastMessageAt" DESC);

-- CreateIndex
CREATE INDEX "Message_threadId_sentAt_idx" ON "comms"."Message"("threadId", "sentAt");

-- CreateIndex
CREATE INDEX "Notification_guestId_readAt_idx" ON "comms"."Notification"("guestId", "readAt");

-- CreateIndex
CREATE INDEX "NotificationDelivery_notificationId_idx" ON "comms"."NotificationDelivery"("notificationId");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "comms"."PushSubscription"("endpoint");

-- CreateIndex
CREATE UNIQUE INDEX "ConsentDocument_key_version_key" ON "audit"."ConsentDocument"("key", "version");

-- CreateIndex
CREATE INDEX "ConsentRecord_guestId_consentDocumentId_createdAt_idx" ON "audit"."ConsentRecord"("guestId", "consentDocumentId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "Document_s3Key_key" ON "care"."Document"("s3Key");

-- CreateIndex
CREATE INDEX "Document_guestId_kind_idx" ON "care"."Document"("guestId", "kind");

-- CreateIndex
CREATE INDEX "Provider_type_active_idx" ON "care"."Provider"("type", "active");

-- CreateIndex
CREATE UNIQUE INDEX "Guest_email_key" ON "identity"."Guest"("email");

-- CreateIndex
CREATE INDEX "Guest_status_idx" ON "identity"."Guest"("status");

-- CreateIndex
CREATE INDEX "Guest_route_routeStatus_idx" ON "identity"."Guest"("route", "routeStatus");

-- CreateIndex
CREATE INDEX "Address_guestId_type_idx" ON "identity"."Address"("guestId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "identity"."Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_guestId_idx" ON "identity"."Session"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "Passkey_credentialId_key" ON "identity"."Passkey"("credentialId");

-- CreateIndex
CREATE INDEX "Passkey_guestId_idx" ON "identity"."Passkey"("guestId");

-- CreateIndex
CREATE INDEX "OtpChallenge_guestId_purpose_channel_idx" ON "identity"."OtpChallenge"("guestId", "purpose", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "identity"."PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_guestId_idx" ON "identity"."PasswordResetToken"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "StaffUser_email_key" ON "identity"."StaffUser"("email");

-- CreateIndex
CREATE INDEX "RouteChangeRequest_guestId_status_idx" ON "identity"."RouteChangeRequest"("guestId", "status");

-- CreateIndex
CREATE INDEX "AccountRequest_guestId_type_idx" ON "identity"."AccountRequest"("guestId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "WaitlistEntry_email_countryCode_key" ON "identity"."WaitlistEntry"("email", "countryCode");

-- CreateIndex
CREATE UNIQUE INDEX "Order_referenceCode_key" ON "care"."Order"("referenceCode");

-- CreateIndex
CREATE INDEX "Order_guestId_status_idx" ON "care"."Order"("guestId", "status");

-- CreateIndex
CREATE INDEX "Order_guestId_type_idx" ON "care"."Order"("guestId", "type");

-- CreateIndex
CREATE INDEX "OrderStatusEvent_orderId_occurredAt_idx" ON "care"."OrderStatusEvent"("orderId", "occurredAt");

-- CreateIndex
CREATE INDEX "Shipment_orderId_idx" ON "care"."Shipment"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionnaireTemplate_version_key" ON "care"."QuestionnaireTemplate"("version");

-- CreateIndex
CREATE UNIQUE INDEX "Questionnaire_guestId_key" ON "care"."Questionnaire"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionnaireAmendment_questionnaireId_version_key" ON "care"."QuestionnaireAmendment"("questionnaireId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "Report_documentId_key" ON "care"."Report"("documentId");

-- CreateIndex
CREATE INDEX "Report_guestId_phase_receivedAt_idx" ON "care"."Report"("guestId", "phase", "receivedAt" DESC);

-- CreateIndex
CREATE INDEX "StructuredValue_reportId_idx" ON "care"."StructuredValue"("reportId");

-- CreateIndex
CREATE INDEX "StructuredValue_analyteCode_verification_idx" ON "care"."StructuredValue"("analyteCode", "verification");

-- CreateIndex
CREATE INDEX "Review_guestId_approvedAt_idx" ON "care"."Review"("guestId", "approvedAt" DESC);

-- CreateIndex
CREATE INDEX "Finding_reviewId_idx" ON "care"."Finding"("reviewId");

-- CreateIndex
CREATE INDEX "Outcome_guestId_idx" ON "care"."Outcome"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "RingDevice_orderId_key" ON "ring"."RingDevice"("orderId");

-- CreateIndex
CREATE INDEX "RingDevice_guestId_idx" ON "ring"."RingDevice"("guestId");

-- CreateIndex
CREATE INDEX "RingConnection_guestId_status_idx" ON "ring"."RingConnection"("guestId", "status");

-- CreateIndex
CREATE INDEX "RingSyncRun_connectionId_startedAt_idx" ON "ring"."RingSyncRun"("connectionId", "startedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "VoyagePortCall_voyageId_sequence_key" ON "voyage"."VoyagePortCall"("voyageId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "VoyageGuest_voyageId_guestId_key" ON "voyage"."VoyageGuest"("voyageId", "guestId");

-- CreateIndex
CREATE UNIQUE INDEX "VoyagePreparationTask_voyageGuestId_key_key" ON "voyage"."VoyagePreparationTask"("voyageGuestId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "Blueprint_guestId_key" ON "voyage"."Blueprint"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "Blueprint_documentId_key" ON "voyage"."Blueprint"("documentId");

-- CreateIndex
CREATE UNIQUE INDEX "BlueprintChecklistItem_blueprintId_key_key" ON "voyage"."BlueprintChecklistItem"("blueprintId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "BlueprintApproval_blueprintId_programme_key" ON "voyage"."BlueprintApproval"("blueprintId", "programme");

-- AddForeignKey
ALTER TABLE "care"."Appointment" ADD CONSTRAINT "Appointment_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Appointment" ADD CONSTRAINT "Appointment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Appointment" ADD CONSTRAINT "Appointment_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "care"."Provider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Appointment" ADD CONSTRAINT "Appointment_voyageId_fkey" FOREIGN KEY ("voyageId") REFERENCES "voyage"."Voyage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."AppointmentChange" ADD CONSTRAINT "AppointmentChange_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "care"."Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."AppointmentChange" ADD CONSTRAINT "AppointmentChange_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "identity"."StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing"."Subscription" ADD CONSTRAINT "Subscription_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing"."Subscription" ADD CONSTRAINT "Subscription_productId_fkey" FOREIGN KEY ("productId") REFERENCES "billing"."BillingProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing"."PaymentMethod" ADD CONSTRAINT "PaymentMethod_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing"."Payment" ADD CONSTRAINT "Payment_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing"."Payment" ADD CONSTRAINT "Payment_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "billing"."Subscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing"."Payment" ADD CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing"."Payment" ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "billing"."Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing"."Invoice" ADD CONSTRAINT "Invoice_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing"."Invoice" ADD CONSTRAINT "Invoice_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "care"."Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing"."InvoiceLineItem" ADD CONSTRAINT "InvoiceLineItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "billing"."Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Programme" ADD CONSTRAINT "Programme_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Programme" ADD CONSTRAINT "Programme_responsibleStaffId_fkey" FOREIGN KEY ("responsibleStaffId") REFERENCES "identity"."StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Consultation" ADD CONSTRAINT "Consultation_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Consultation" ADD CONSTRAINT "Consultation_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "care"."Programme"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Consultation" ADD CONSTRAINT "Consultation_practitionerId_fkey" FOREIGN KEY ("practitionerId") REFERENCES "identity"."StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Consultation" ADD CONSTRAINT "Consultation_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "care"."Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Plan" ADD CONSTRAINT "Plan_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Plan" ADD CONSTRAINT "Plan_currentVersionId_fkey" FOREIGN KEY ("currentVersionId") REFERENCES "care"."PlanVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."PlanVersion" ADD CONSTRAINT "PlanVersion_planId_fkey" FOREIGN KEY ("planId") REFERENCES "care"."Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."PlanVersion" ADD CONSTRAINT "PlanVersion_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "identity"."StaffUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."PlanTask" ADD CONSTRAINT "PlanTask_planVersionId_fkey" FOREIGN KEY ("planVersionId") REFERENCES "care"."PlanVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Prescription" ADD CONSTRAINT "Prescription_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Prescription" ADD CONSTRAINT "Prescription_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "care"."Programme"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Prescription" ADD CONSTRAINT "Prescription_prescriberId_fkey" FOREIGN KEY ("prescriberId") REFERENCES "identity"."StaffUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Prescription" ADD CONSTRAINT "Prescription_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "care"."Provider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Prescription" ADD CONSTRAINT "Prescription_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."PrescriptionItem" ADD CONSTRAINT "PrescriptionItem_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "care"."Prescription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Formulation" ADD CONSTRAINT "Formulation_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Formulation" ADD CONSTRAINT "Formulation_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "care"."Programme"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Formulation" ADD CONSTRAINT "Formulation_practitionerId_fkey" FOREIGN KEY ("practitionerId") REFERENCES "identity"."StaffUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Formulation" ADD CONSTRAINT "Formulation_makerId_fkey" FOREIGN KEY ("makerId") REFERENCES "care"."Provider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Formulation" ADD CONSTRAINT "Formulation_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comms"."MessageThread" ADD CONSTRAINT "MessageThread_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comms"."MessageThread" ADD CONSTRAINT "MessageThread_assignedStaffId_fkey" FOREIGN KEY ("assignedStaffId") REFERENCES "identity"."StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comms"."Message" ADD CONSTRAINT "Message_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "comms"."MessageThread"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comms"."Message" ADD CONSTRAINT "Message_senderGuestId_fkey" FOREIGN KEY ("senderGuestId") REFERENCES "identity"."Guest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comms"."Message" ADD CONSTRAINT "Message_senderStaffId_fkey" FOREIGN KEY ("senderStaffId") REFERENCES "identity"."StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comms"."Notification" ADD CONSTRAINT "Notification_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comms"."NotificationDelivery" ADD CONSTRAINT "NotificationDelivery_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "comms"."Notification"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comms"."NotificationPreference" ADD CONSTRAINT "NotificationPreference_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comms"."PushSubscription" ADD CONSTRAINT "PushSubscription_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit"."ConsentRecord" ADD CONSTRAINT "ConsentRecord_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit"."ConsentRecord" ADD CONSTRAINT "ConsentRecord_consentDocumentId_fkey" FOREIGN KEY ("consentDocumentId") REFERENCES "audit"."ConsentDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Document" ADD CONSTRAINT "Document_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Document" ADD CONSTRAINT "Document_questionnaireId_fkey" FOREIGN KEY ("questionnaireId") REFERENCES "care"."Questionnaire"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Document" ADD CONSTRAINT "Document_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "comms"."Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity"."Address" ADD CONSTRAINT "Address_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity"."Session" ADD CONSTRAINT "Session_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity"."Passkey" ADD CONSTRAINT "Passkey_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity"."OtpChallenge" ADD CONSTRAINT "OtpChallenge_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity"."PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity"."RouteChangeRequest" ADD CONSTRAINT "RouteChangeRequest_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity"."RouteChangeRequest" ADD CONSTRAINT "RouteChangeRequest_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "identity"."StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity"."AccountRequest" ADD CONSTRAINT "AccountRequest_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity"."AccountRequest" ADD CONSTRAINT "AccountRequest_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "care"."Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Order" ADD CONSTRAINT "Order_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Order" ADD CONSTRAINT "Order_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "care"."Provider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Order" ADD CONSTRAINT "Order_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "identity"."Address"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."OrderStatusEvent" ADD CONSTRAINT "OrderStatusEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."BloodTestDetails" ADD CONSTRAINT "BloodTestDetails_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."ScanDetails" ADD CONSTRAINT "ScanDetails_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."RingOrderDetails" ADD CONSTRAINT "RingOrderDetails_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Shipment" ADD CONSTRAINT "Shipment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Questionnaire" ADD CONSTRAINT "Questionnaire_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Questionnaire" ADD CONSTRAINT "Questionnaire_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "care"."QuestionnaireTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."QuestionnaireAmendment" ADD CONSTRAINT "QuestionnaireAmendment_questionnaireId_fkey" FOREIGN KEY ("questionnaireId") REFERENCES "care"."Questionnaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Report" ADD CONSTRAINT "Report_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Report" ADD CONSTRAINT "Report_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Report" ADD CONSTRAINT "Report_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "care"."Provider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Report" ADD CONSTRAINT "Report_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "care"."Document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."StructuredValue" ADD CONSTRAINT "StructuredValue_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "care"."Report"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."StructuredValue" ADD CONSTRAINT "StructuredValue_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "identity"."StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."StructuredValueCorrection" ADD CONSTRAINT "StructuredValueCorrection_structuredValueId_fkey" FOREIGN KEY ("structuredValueId") REFERENCES "care"."StructuredValue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."StructuredValueCorrection" ADD CONSTRAINT "StructuredValueCorrection_correctedById_fkey" FOREIGN KEY ("correctedById") REFERENCES "identity"."StaffUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Review" ADD CONSTRAINT "Review_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Review" ADD CONSTRAINT "Review_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "identity"."StaffUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."ReviewReport" ADD CONSTRAINT "ReviewReport_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "care"."Review"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."ReviewReport" ADD CONSTRAINT "ReviewReport_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "care"."Report"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Finding" ADD CONSTRAINT "Finding_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "care"."Review"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Finding" ADD CONSTRAINT "Finding_sourceReportId_fkey" FOREIGN KEY ("sourceReportId") REFERENCES "care"."Report"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Outcome" ADD CONSTRAINT "Outcome_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."Outcome" ADD CONSTRAINT "Outcome_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "care"."Review"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."ExternalAppointment" ADD CONSTRAINT "ExternalAppointment_outcomeId_fkey" FOREIGN KEY ("outcomeId") REFERENCES "care"."Outcome"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ring"."RingDevice" ADD CONSTRAINT "RingDevice_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ring"."RingDevice" ADD CONSTRAINT "RingDevice_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "care"."Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ring"."RingConnection" ADD CONSTRAINT "RingConnection_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ring"."RingConnection" ADD CONSTRAINT "RingConnection_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "ring"."RingDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ring"."RingSyncRun" ADD CONSTRAINT "RingSyncRun_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "ring"."RingConnection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ring"."RingDailyMetric" ADD CONSTRAINT "RingDailyMetric_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ring"."RingBaseline" ADD CONSTRAINT "RingBaseline_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."VoyagePortCall" ADD CONSTRAINT "VoyagePortCall_voyageId_fkey" FOREIGN KEY ("voyageId") REFERENCES "voyage"."Voyage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."VoyageGuest" ADD CONSTRAINT "VoyageGuest_voyageId_fkey" FOREIGN KEY ("voyageId") REFERENCES "voyage"."Voyage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."VoyageGuest" ADD CONSTRAINT "VoyageGuest_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."VoyagePreparationTask" ADD CONSTRAINT "VoyagePreparationTask_voyageGuestId_fkey" FOREIGN KEY ("voyageGuestId") REFERENCES "voyage"."VoyageGuest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."Blueprint" ADD CONSTRAINT "Blueprint_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "identity"."Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."Blueprint" ADD CONSTRAINT "Blueprint_voyageId_fkey" FOREIGN KEY ("voyageId") REFERENCES "voyage"."Voyage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."Blueprint" ADD CONSTRAINT "Blueprint_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "care"."Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."Blueprint" ADD CONSTRAINT "Blueprint_releasedById_fkey" FOREIGN KEY ("releasedById") REFERENCES "identity"."StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."BlueprintChecklistItem" ADD CONSTRAINT "BlueprintChecklistItem_blueprintId_fkey" FOREIGN KEY ("blueprintId") REFERENCES "voyage"."Blueprint"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."BlueprintApproval" ADD CONSTRAINT "BlueprintApproval_blueprintId_fkey" FOREIGN KEY ("blueprintId") REFERENCES "voyage"."Blueprint"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voyage"."BlueprintApproval" ADD CONSTRAINT "BlueprintApproval_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "identity"."StaffUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- =============================================================================
-- Hand-written additions (Prisma cannot express these). See docs/database/README.md §5.
-- =============================================================================

-- A message has exactly one sender: a guest or a staff member.
ALTER TABLE "comms"."Message"
  ADD CONSTRAINT "Message_single_sender_check"
  CHECK (num_nonnulls("senderGuestId", "senderStaffId") = 1);

-- Money and counters are never negative.
ALTER TABLE "billing"."Payment" ADD CONSTRAINT "Payment_amount_check" CHECK ("amountMinor" >= 0 AND "taxMinor" >= 0);
ALTER TABLE "billing"."Invoice" ADD CONSTRAINT "Invoice_amounts_check" CHECK ("subtotalMinor" >= 0 AND "taxMinor" >= 0 AND "totalMinor" >= 0);
ALTER TABLE "care"."Order" ADD CONSTRAINT "Order_price_check" CHECK ("priceMinor" IS NULL OR "priceMinor" >= 0);
ALTER TABLE "identity"."OtpChallenge" ADD CONSTRAINT "OtpChallenge_attempts_check" CHECK ("attempts" BETWEEN 0 AND 5);

-- Percentages stay in range.
ALTER TABLE "care"."Questionnaire" ADD CONSTRAINT "Questionnaire_progress_check" CHECK ("progressPercent" BETWEEN 0 AND 100);
ALTER TABLE "voyage"."Blueprint" ADD CONSTRAINT "Blueprint_progress_check" CHECK ("progressPercent" BETWEEN 0 AND 100);

-- A released Blueprint must be READY and have a release date and releaser (BR-07).
ALTER TABLE "voyage"."Blueprint" ADD CONSTRAINT "Blueprint_release_check"
  CHECK ("releasedAt" IS NULL OR ("status" = 'READY' AND "releasedById" IS NOT NULL));

-- Guest API role (BR-04): may read guest data, never clinical drafts.
-- Created only when the migrating user is allowed to manage roles; otherwise
-- a DB admin runs this block later (README §5).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'helix_api_guest') THEN
    IF NOT (SELECT rolcreaterole OR rolsuper FROM pg_roles WHERE rolname = current_user) THEN
      RAISE NOTICE 'helix_api_guest not created: current user cannot create roles (see docs/database/README.md §5)';
      RETURN;
    END IF;
    CREATE ROLE helix_api_guest NOLOGIN;
  END IF;

  GRANT USAGE ON SCHEMA "identity", "care", "voyage", "ring", "billing", "comms", "audit" TO helix_api_guest;
  GRANT SELECT, INSERT, UPDATE, DELETE
    ON ALL TABLES IN SCHEMA "identity", "care", "voyage", "ring", "billing", "comms", "audit" TO helix_api_guest;
  -- Append-only history: insert, never rewrite.
  REVOKE UPDATE, DELETE ON "audit"."ConsentRecord", "audit"."AuditEvent", "care"."OrderStatusEvent" FROM helix_api_guest;
  -- Drafts are invisible to the guest API.
  REVOKE ALL ON SCHEMA "clinical_drafts" FROM helix_api_guest;
  REVOKE ALL ON ALL TABLES IN SCHEMA "clinical_drafts" FROM helix_api_guest;
END
$$;
