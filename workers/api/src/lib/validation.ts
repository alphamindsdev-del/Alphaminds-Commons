import { z } from "zod";
import { HOUSES, TIERS } from "../../../shared/constants.js";
import { FEATURE_ROLE_OPTIONS } from "../../../shared/features.js";

export const GENDER_OPTIONS = ["male", "female", "non_binary", "prefer_not_to_say"] as const;
export const POST_TYPE_OPTIONS = [
  "text",
  "media",
  "poll",
  "event_share",
  "challenge_share",
] as const;
export const RSVP_STATUS_OPTIONS = ["going", "maybe", "not_going"] as const;

export const RegisterSchema = z.object({
  email: z.string().max(254).email(),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-z0-9_]+$/),
  display_name: z.string().min(1).max(60),
  password: z.string().min(8).max(128),
  country_code: z.string().length(2).optional(),
  age: z.number().int().min(13).max(120).optional(),
  gender: z.enum(GENDER_OPTIONS).optional(),
  primary_house: z.enum(HOUSES),
  secondary_houses: z.array(z.enum(HOUSES)).max(2).optional().default([]),
  chapter_id: z.string().optional(),
  timezone: z.string().optional().default("UTC"),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string(),
  password: z.string(),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const CreatePostSchema = z.object({
  content: z.string().min(1).max(10000),
  post_type: z.enum(POST_TYPE_OPTIONS).default("text"),
  media_r2_keys: z.array(z.string()).optional().default([]),
});
export type CreatePostInput = z.infer<typeof CreatePostSchema>;

export const CreateCommentSchema = z.object({
  content: z.string().min(1).max(5000),
  parent_id: z.string().optional(),
});
export type CreateCommentInput = z.infer<typeof CreateCommentSchema>;

export const UpdateProfileSchema = z.object({
  display_name: z.string().min(1).max(60).optional(),
  bio: z.string().max(500).optional(),
  country_code: z.string().length(2).optional(),
  city: z.string().max(100).optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const UpdateHousesSchema = z.object({
  primary_house: z.enum(HOUSES),
  secondary_houses: z.array(z.enum(HOUSES)).max(2),
});
export type UpdateHousesInput = z.infer<typeof UpdateHousesSchema>;

export const RsvpSchema = z.object({
  status: z.enum(RSVP_STATUS_OPTIONS),
});
export type RsvpInput = z.infer<typeof RsvpSchema>;

export const CreateDailyContentSchema = z.object({
  house: z.string().optional(),
  content_type: z
    .enum(["insight", "challenge", "question", "wellness_tip", "humanity_action"])
    .optional()
    .default("insight"),
  title: z.string(),
  body: z.string(),
  scheduled_date: z.string().optional(),
  day_of_week: z.string().optional(),
  media_r2_key: z.string().optional(),
});
export type CreateDailyContentInput = z.infer<typeof CreateDailyContentSchema>;

export const UpdateMemberAdminSchema = z.object({
  role: z.string().optional(),
  is_active: z.boolean().optional(),
  // Administrative / community position, independent of the journey stage.
  // An empty string or null clears it.
  community_role: z
    .enum(["FACILITATOR", "STEWARD", "CHAPTER_LEADER", "COORDINATOR", ""])
    .nullable()
    .optional(),
});
export type UpdateMemberAdminInput = z.infer<typeof UpdateMemberAdminSchema>;

export const LogProgressSchema = z.object({
  value: z.number(),
  note: z.string().max(500).optional(),
  logged_date: z.string(),
});
export type LogProgressInput = z.infer<typeof LogProgressSchema>;

export const CreateChapterSchema = z.object({
  slug: z.string(),
  name: z.string(),
  type: z.string(),
  country_code: z.string().optional(),
  city: z.string().optional(),
  timezone: z.string().optional().default("UTC"),
});
export type CreateChapterInput = z.infer<typeof CreateChapterSchema>;

export const UpdateChapterSchema = CreateChapterSchema.partial().extend({
  is_active: z.boolean().optional(),
});
export type UpdateChapterInput = z.infer<typeof UpdateChapterSchema>;

export const ForgotPasswordSchema = z.object({
  email: z.string(),
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;

export const VerifyOtpSchema = z.object({
  email: z.string(),
  otp: z.string(),
});
export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;

export const ResetPasswordSchema = z.object({
  reset_token: z.string(),
  new_password: z.string().min(8).max(128),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export const ChangeReactionSchema = z.object({
  emoji: z.string(),
});
export type ChangeReactionInput = z.infer<typeof ChangeReactionSchema>;

export const CreatePlanSchema = z.object({
  title: z.string().min(1).max(200),
  slug: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().default(""),
  cover_image_r2_key: z.string().optional(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  estimated_duration: z.string().optional(),
  is_published: z.boolean().optional(),
});
export type CreatePlanInput = z.infer<typeof CreatePlanSchema>;

export const CreatePlanSectionSchema = z.object({
  plan_id: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().default(""),
  sort_order: z.number().int().default(0),
});
export type CreatePlanSectionInput = z.infer<typeof CreatePlanSectionSchema>;

export const CreatePlanItemSchema = z.object({
  plan_id: z.string(),
  section_id: z.string().optional(),
  title: z.string().min(1).max(200),
  body: z.string().default(""),
  content_type: z.enum(["video", "audio", "article", "image"]),
  media_r2_key: z.string().optional(),
  sort_order: z.number().int().default(0),
});
export type CreatePlanItemInput = z.infer<typeof CreatePlanItemSchema>;

export const MediaUploadSchema = z.object({
  file: z.instanceof(File),
});
export type MediaUploadInput = z.infer<typeof MediaUploadSchema>;

export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

export const CreateJourneyActivitySchema = z.object({
  level: z.enum(["SEEKER", "EXAMINER", "ARCHITECT", "BUILDER", "CATALYST"]),
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  type: z.enum([
    "course",
    "lesson",
    "reading",
    "assignment",
    "quiz",
    "assessment",
    "rel_fi",
    "claim_file",
    "video",
    "audio",
    "article",
    "resource",
    "custom",
  ]),
  instructions: z.string().optional(),
  position: z.number().int().min(1),
  is_required: z.boolean().optional().default(true),
  is_published: z.boolean().optional().default(false),
  content: z.string().optional(),
  link_url: z.string().max(500).optional(),
  metadata_json: z.string().optional().default("{}"),
});
export type CreateJourneyActivityInput = z.infer<typeof CreateJourneyActivitySchema>;

export const UpdateJourneyActivitySchema = z.object({
  level: z
    .enum(["SEEKER", "EXAMINER", "ARCHITECT", "BUILDER", "CATALYST"])
    .optional(),
  title: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  type: z
    .enum([
      "course",
      "lesson",
      "reading",
      "assignment",
      "quiz",
      "assessment",
      "rel_fi",
      "claim_file",
      "video",
      "audio",
      "article",
      "resource",
      "custom",
    ])
    .optional(),
  instructions: z.string().optional(),
  position: z.number().int().optional(),
  is_required: z.boolean().optional(),
  is_published: z.boolean().optional(),
  content: z.string().optional(),
  link_url: z.string().max(500).optional(),
  metadata_json: z.string().optional(),
});
export type UpdateJourneyActivityInput = z.infer<typeof UpdateJourneyActivitySchema>;

export const CreateCodeSchema = z.object({
  title: z.string().min(1).max(200),
  passage: z.string(),
  scheduled_date: z.string().optional(),
  is_published: z.boolean().optional().default(true),
});
export type CreateCodeInput = z.infer<typeof CreateCodeSchema>;

export const UpdateCodeSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  passage: z.string().optional(),
  scheduled_date: z.string().optional(),
  is_published: z.boolean().optional(),
});
export type UpdateCodeInput = z.infer<typeof UpdateCodeSchema>;

export const SaveCodeSchema = z.object({
  member_id: z.string(),
  code_id: z.string(),
});
export type SaveCodeInput = z.infer<typeof SaveCodeSchema>;

// ── AlphaBody health ─────────────────────────────────────────────

export const HEALTH_RECORD_CATEGORIES = [
  "lab_result",
  "prescription",
  "report",
  "imaging",
  "consultation_note",
  "other",
] as const;

export const HealthProfileSchema = z.object({
  height_cm: z.number().min(30).max(300).nullable().optional(),
  weight_kg: z.number().min(1).max(700).nullable().optional(),
  blood_type: z.string().max(10).nullable().optional(),
  allergies: z.string().max(2000).nullable().optional(),
  conditions: z.string().max(2000).nullable().optional(),
  medications: z.string().max(2000).nullable().optional(),
  health_goals: z.string().max(2000).nullable().optional(),
  emergency_contact_name: z.string().max(200).nullable().optional(),
  emergency_contact_phone: z.string().max(50).nullable().optional(),
});
export type HealthProfileInput = z.infer<typeof HealthProfileSchema>;

export const CreateHealthRecordSchema = z.object({
  title: z.string().min(1).max(200),
  category: z.enum(HEALTH_RECORD_CATEGORIES),
  notes: z.string().max(2000).optional(),
  recorded_at: z.string().max(40).optional(),
});
export type CreateHealthRecordInput = z.infer<typeof CreateHealthRecordSchema>;

export const CreateClinicRequestSchema = z.object({
  preferred_date: z.string().max(40).optional(),
  preferred_time: z.string().max(20).optional(),
  mode: z.enum(["in_person", "virtual"]).default("in_person"),
  reason: z.string().min(5).max(2000),
  contact_phone: z.string().max(50).optional(),
});
export type CreateClinicRequestInput = z.infer<typeof CreateClinicRequestSchema>;

export const UpdateClinicRequestSchema = z.object({
  status: z.enum(["requested", "scheduled", "completed", "cancelled"]).optional(),
  admin_notes: z.string().max(2000).optional(),
});
export type UpdateClinicRequestInput = z.infer<typeof UpdateClinicRequestSchema>;

export const SubmitHealthAssessmentSchema = z.object({
  question_set_id: z.string().min(1),
  answers: z.record(z.union([z.number(), z.string()])),
});
export type SubmitHealthAssessmentInput = z.infer<typeof SubmitHealthAssessmentSchema>;

export const HealthAssessmentQuestionSetSchema = z.object({
  version: z.string().min(1).max(20),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  questions_json: z.string().min(2),
  is_active: z.boolean().optional(),
});
export type HealthAssessmentQuestionSetInput = z.infer<typeof HealthAssessmentQuestionSetSchema>;

// ── Feeds ────────────────────────────────────────────────────────

export const FEED_CATEGORIES = [
  "discussion",
  "question",
  "idea",
  "event",
  "announcement",
  "opportunity",
] as const;

export const FEED_CONTENT_KINDS = ["standard", "official", "event"] as const;

export const FEED_EVENT_TYPES = [
  "alpha_circle",
  "beatlift",
  "humanity_day",
  "book_club",
  "workshop",
  "swimming",
  "games",
  "summit",
  "festival",
  "other",
] as const;
export const FEED_EVENT_FORMATS = ["physical", "online", "hybrid"] as const;

export const FeedEventDetailsSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional().nullable(),
  event_type: z.enum(FEED_EVENT_TYPES).default("other"),
  format: z.enum(FEED_EVENT_FORMATS).default("physical"),
  starts_at: z.string().min(1),
  ends_at: z.string().min(1),
  location_name: z.string().max(200).optional().nullable(),
  location_address: z.string().max(300).optional().nullable(),
  online_url: z.string().max(500).optional().nullable(),
  registration_url: z.string().max(500).optional().nullable(),
  timezone: z.string().max(100).optional().default("UTC"),
  rsvp_limit: z.number().int().positive().nullable().optional(),
  cover_r2_key: z.string().max(500).optional().nullable(),
});
export type FeedEventDetailsInput = z.infer<typeof FeedEventDetailsSchema>;

export const CreateFeedPostSchema = z.object({
  title: z.string().max(200).optional().nullable(),
  content: z.string().min(1).max(10000),
  category: z.enum(FEED_CATEGORIES).default("discussion"),
  media_r2_keys: z.array(z.string().max(500)).max(4).optional().default([]),
  link_url: z.string().max(1000).optional().nullable(),
  content_kind: z.enum(FEED_CONTENT_KINDS).optional().default("standard"),
  is_official: z.boolean().optional().default(false),
  event: FeedEventDetailsSchema.optional().nullable(),
});
export type CreateFeedPostInput = z.infer<typeof CreateFeedPostSchema>;

export const UpdateFeedPostSchema = z.object({
  title: z.string().max(200).optional().nullable(),
  content: z.string().min(1).max(10000).optional(),
  category: z.enum(FEED_CATEGORIES).optional(),
  media_r2_keys: z.array(z.string().max(500)).max(4).optional(),
  link_url: z.string().max(1000).optional().nullable(),
  is_official: z.boolean().optional(),
  content_kind: z.enum(FEED_CONTENT_KINDS).optional(),
});
export type UpdateFeedPostInput = z.infer<typeof UpdateFeedPostSchema>;

export const PinFeedPostSchema = z.object({
  pinned: z.boolean(),
});
export type PinFeedPostInput = z.infer<typeof PinFeedPostSchema>;

export const CreateFeedCommentSchema = z.object({
  content: z.string().min(1).max(3000),
  parent_id: z.string().optional().nullable(),
});
export type CreateFeedCommentInput = z.infer<typeof CreateFeedCommentSchema>;

export const UpdateFeatureSchema = z.object({
  member_access: z.boolean().optional(),
  nav_visible: z.boolean().optional(),
  allowed_roles: z.array(z.enum(FEATURE_ROLE_OPTIONS)).optional(),
  allowed_member_ids: z.array(z.string().min(1).max(100)).max(500).optional(),
});
export type UpdateFeatureInput = z.infer<typeof UpdateFeatureSchema>;
