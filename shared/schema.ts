import { sql } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, timestamp, boolean, jsonb, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

export * from "./models/chat";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password"),
  googleId: text("google_id").unique(),
  avatarUrl: text("avatar_url"),
  firstName: text("first_name"),
  lastName: text("last_name"),
  country: text("country"),
  role: text("role").notNull().default("user"),
  trialStart: timestamp("trial_start").default(sql`CURRENT_TIMESTAMP`).notNull(),
  trialEnd: timestamp("trial_end").notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  subscriptionStatus: text("subscription_status").notNull().default("trial"),
  subscriptionId: text("subscription_id"),
  lastSeenAt: timestamp("last_seen_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const signupSchema = z.object({
  username: z.string().min(2, "Username must be at least 2 characters"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Please enter a valid email"),
  country: z.string().min(1, "Country is required"),
  password: z.string().min(7, "Password must be more than 6 characters"),
  acceptedTerms: z.literal(true, { errorMap: () => ({ message: "You must accept the Terms of Service" }) }),
});

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type SignupData = z.infer<typeof signupSchema>;
export type LoginData = z.infer<typeof loginSchema>;

export const upcomingDecisions = pgTable("upcoming_decisions", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  type: text("type").notNull(),
  date: text("date").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("upcoming"),
  impact: text("impact"),
  publicCommentDeadline: text("public_comment_deadline"),
  location: text("location"),
  department: text("department"),
  processStage: text("process_stage").default("proposal"),
  actionSteps: jsonb("action_steps").$type<string[]>(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertDecisionSchema = createInsertSchema(upcomingDecisions).omit({
  id: true,
  createdAt: true,
});
export type InsertDecision = z.infer<typeof insertDecisionSchema>;
export type Decision = typeof upcomingDecisions.$inferSelect;

export const resources = pgTable("resources", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  type: text("type").notNull(),
  description: text("description").notNull(),
  eligibility: text("eligibility"),
  deadline: text("deadline"),
  amount: text("amount"),
  url: text("url"),
  category: text("category").notNull(),
  tags: text("tags").array(),
  actionSteps: jsonb("action_steps").$type<string[]>(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertResourceSchema = createInsertSchema(resources).omit({
  id: true,
  createdAt: true,
});
export type InsertResource = z.infer<typeof insertResourceSchema>;
export type Resource = typeof resources.$inferSelect;

export const budgetData = pgTable("budget_data", {
  id: serial("id").primaryKey(),
  year: integer("year").notNull(),
  category: text("category").notNull(),
  amount: integer("amount").notNull(),
  type: text("type").notNull(),
  department: text("department"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertBudgetSchema = createInsertSchema(budgetData).omit({
  id: true,
  createdAt: true,
});
export type InsertBudget = z.infer<typeof insertBudgetSchema>;
export type BudgetRecord = typeof budgetData.$inferSelect;

export const businessGuides = pgTable("business_guides", {
  id: serial("id").primaryKey(),
  step: integer("step").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  items: jsonb("items").$type<string[]>().notNull(),
  category: text("category").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertBusinessGuideSchema = createInsertSchema(businessGuides).omit({
  id: true,
  createdAt: true,
});
export type InsertBusinessGuide = z.infer<typeof insertBusinessGuideSchema>;
export type BusinessGuide = typeof businessGuides.$inferSelect;

export const votingRecords = pgTable("voting_records", {
  id: serial("id").primaryKey(),
  commissioner: text("commissioner").notNull(),
  district: text("district"),
  issueTitle: text("issue_title").notNull(),
  issueDescription: text("issue_description").notNull(),
  vote: text("vote").notNull(),
  date: text("date").notNull(),
  category: text("category").notNull(),
  meetingType: text("meeting_type").notNull(),
  result: text("result").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertVotingRecordSchema = createInsertSchema(votingRecords).omit({
  id: true,
  createdAt: true,
});
export type InsertVotingRecord = z.infer<typeof insertVotingRecordSchema>;
export type VotingRecord = typeof votingRecords.$inferSelect;

export const civicEvents = pgTable("civic_events", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  date: text("date").notNull(),
  time: text("time"),
  location: text("location"),
  type: text("type").notNull(),
  description: text("description"),
  body: text("body"),
  agendaUrl: text("agenda_url"),
  reminderNote: text("reminder_note"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertCivicEventSchema = createInsertSchema(civicEvents).omit({
  id: true,
  createdAt: true,
});
export type InsertCivicEvent = z.infer<typeof insertCivicEventSchema>;
export type CivicEvent = typeof civicEvents.$inferSelect;

export const calendarSyncedEvents = pgTable("calendar_synced_events", {
  id: serial("id").primaryKey(),
  googleEventId: text("google_event_id").notNull().unique(),
  civicEventId: integer("civic_event_id").notNull().references(() => civicEvents.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});
export type CalendarSyncedEvent = typeof calendarSyncedEvents.$inferSelect;

export const contractAwards = pgTable("contract_awards", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  vendor: text("vendor").notNull(),
  amount: text("amount").notNull(),
  awardDate: text("award_date").notNull(),
  department: text("department").notNull(),
  category: text("category").notNull(),
  description: text("description"),
  term: text("term"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertContractAwardSchema = createInsertSchema(contractAwards).omit({
  id: true,
  createdAt: true,
});
export type InsertContractAward = z.infer<typeof insertContractAwardSchema>;
export type ContractAward = typeof contractAwards.$inferSelect;

export const meetingSummaries = pgTable("meeting_summaries", {
  id: serial("id").primaryKey(),
  meetingTitle: text("meeting_title").notNull(),
  meetingDate: text("meeting_date").notNull(),
  agendaUrl: text("agenda_url"),
  summary: text("summary").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertMeetingSummarySchema = createInsertSchema(meetingSummaries).omit({
  id: true,
  createdAt: true,
});
export type InsertMeetingSummary = z.infer<typeof insertMeetingSummarySchema>;
export type MeetingSummary = typeof meetingSummaries.$inferSelect;

export const researchQueries = pgTable("research_queries", {
  id: serial("id").primaryKey(),
  question: text("question").notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertResearchQuerySchema = createInsertSchema(researchQueries).omit({
  id: true,
  createdAt: true,
});
export type InsertResearchQuery = z.infer<typeof insertResearchQuerySchema>;
export type ResearchQuery = typeof researchQueries.$inferSelect;

export const publicComments = pgTable("public_comments", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name"),
  topic: text("topic").notNull(),
  position: text("position").notNull(),
  comment: text("comment").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const activityLog = pgTable("activity_log", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  action: text("action").notNull(), // login | research | feed_post | feed_comment | feed_reaction | poll_vote | lesson_complete | job_prep_plan | interview_session | public_comment
  detail: text("detail"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});
export type ActivityEntry = typeof activityLog.$inferSelect;

export const insertPublicCommentSchema = createInsertSchema(publicComments)
  .omit({ id: true, createdAt: true })
  .extend({
    userId: z.string().optional().nullable(),
    name: z.string().max(100).optional().nullable(),
    topic: z.string().min(3, "Please choose or enter a topic").max(200),
    position: z.enum(["support", "oppose", "neutral"]),
    comment: z.string().min(10, "Comment must be at least 10 characters").max(2000),
  });
export type InsertPublicComment = z.infer<typeof insertPublicCommentSchema>;
export type PublicComment = typeof publicComments.$inferSelect;

export const appMeta = pgTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type AppMeta = typeof appMeta.$inferSelect;

// One durable row per user, UTC day, and AI feature. The unique key and
// conditional upsert in server/ai-usage.ts make limits safe across instances.
export const aiUsageDaily = pgTable(
  "ai_usage_daily",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    usageDay: text("usage_day").notNull(),
    scope: text("scope").notNull(),
    requestCount: integer("request_count").notNull().default(0),
    costMicros: integer("cost_micros").notNull().default(0),
    createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [unique("ai_usage_daily_user_day_scope_unique").on(table.userId, table.usageDay, table.scope)],
);

export type AiUsageDaily = typeof aiUsageDaily.$inferSelect;

export const polls = pgTable("polls", {
  id: serial("id").primaryKey(),
  question: text("question").notNull(),
  description: text("description"),
  options: text("options").array().notNull(),
  status: text("status").notNull().default("open"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const pollVotes = pgTable(
  "poll_votes",
  {
    id: serial("id").primaryKey(),
    pollId: integer("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    userId: varchar("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    optionIndex: integer("option_index").notNull(),
    createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => ({
    uniqueUserPoll: unique("poll_votes_poll_user_unique").on(t.pollId, t.userId),
  })
);

export const insertPollSchema = createInsertSchema(polls)
  .omit({ id: true, createdAt: true, createdBy: true })
  .extend({
    question: z.string().min(5, "Question must be at least 5 characters").max(300),
    description: z.string().max(1000).optional().nullable(),
    options: z
      .array(z.string().trim().min(1, "Option cannot be empty").max(200))
      .min(2, "Provide at least 2 options")
      .max(10, "No more than 10 options"),
    status: z.enum(["open", "closed"]).default("open"),
  });

export const updatePollSchema = insertPollSchema.partial();

export type InsertPoll = z.infer<typeof insertPollSchema>;
export type Poll = typeof polls.$inferSelect;
export type PollVote = typeof pollVotes.$inferSelect;

export type PollResults = Poll & {
  tallies: number[];
  totalVotes: number;
};

export type UserPoll = PollResults & {
  userVote: number | null;
};

export const feedPosts = pgTable("feed_posts", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  authorName: text("author_name").notNull(),
  content: text("content").notNull(),
  status: text("status").notNull().default("pending"),
  aiReason: text("ai_reason"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertFeedPostSchema = createInsertSchema(feedPosts)
  .omit({ id: true, createdAt: true, userId: true, authorName: true, status: true, aiReason: true })
  .extend({
    content: z
      .string()
      .trim()
      .min(5, "Post must be at least 5 characters")
      .max(2000, "Post must be 2000 characters or fewer"),
  });

export type InsertFeedPost = z.infer<typeof insertFeedPostSchema>;
export type FeedPost = typeof feedPosts.$inferSelect;

export const feedComments = pgTable("feed_comments", {
  id: serial("id").primaryKey(),
  postId: integer("post_id")
    .notNull()
    .references(() => feedPosts.id, { onDelete: "cascade" }),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  authorName: text("author_name").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertFeedCommentSchema = createInsertSchema(feedComments)
  .omit({ id: true, createdAt: true, userId: true, authorName: true, postId: true })
  .extend({
    content: z
      .string()
      .trim()
      .min(1, "Comment cannot be empty")
      .max(1000, "Comment must be 1000 characters or fewer"),
  });

export type InsertFeedComment = z.infer<typeof insertFeedCommentSchema>;
export type FeedComment = typeof feedComments.$inferSelect;

export const feedReactions = pgTable(
  "feed_reactions",
  {
    id: serial("id").primaryKey(),
    postId: integer("post_id")
      .notNull()
      .references(() => feedPosts.id, { onDelete: "cascade" }),
    userId: varchar("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => ({
    uniqPostUser: unique().on(table.postId, table.userId),
  }),
);

export const REACTION_TYPES = ["valid", "invalid"] as const;
export type ReactionType = (typeof REACTION_TYPES)[number];

export const reactionSchema = z.object({
  type: z.enum(REACTION_TYPES),
});

export type FeedReaction = typeof feedReactions.$inferSelect;

export type FeedPostWithMeta = FeedPost & {
  validCount: number;
  invalidCount: number;
  commentCount: number;
  myReaction: ReactionType | null;
};

export const recordedMeetings = pgTable("recorded_meetings", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  meetingDate: text("meeting_date").notNull(),
  status: text("status").notNull().default("processing"),
  progress: text("progress"),
  transcript: text("transcript"),
  summary: text("summary"),
  notes: jsonb("notes").$type<MeetingNotes | null>(),
  errorMessage: text("error_message"),
  published: boolean("published").notNull().default(false),
  createdBy: varchar("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type MeetingNotes = {
  keyTopics: { topic: string; details: string }[];
  decisions: string[];
  actionItems: string[];
  publicImpact: string;
};

// ---- Job Readiness & Interview Coach ----

export type ReadinessPlan = {
  summary: string;
  skills: { name: string; why: string }[];
  certifications: { name: string; detail: string }[];
  resumeTips: string[];
  interviewQuestions: string[];
};

export const jobPrepProfiles = pgTable("job_prep_profiles", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  targetJob: text("target_job").notNull(),
  experienceLevel: text("experience_level").notNull(),
  plan: jsonb("plan").$type<ReadinessPlan | null>(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const createJobPrepSchema = z.object({
  targetJob: z.string().trim().min(2, "Enter the job you want").max(120),
  experienceLevel: z.enum(["none", "some", "experienced"]),
});
export type CreateJobPrep = z.infer<typeof createJobPrepSchema>;
export type JobPrepProfile = typeof jobPrepProfiles.$inferSelect;

export type InterviewMessage = { role: "interviewer" | "candidate"; content: string };

export type InterviewScores = {
  communication: number;
  roleKnowledge: number;
  examples: number;
};

export const interviewSessions = pgTable("interview_sessions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  profileId: integer("profile_id")
    .notNull()
    .references(() => jobPrepProfiles.id, { onDelete: "cascade" }),
  targetJob: text("target_job").notNull(),
  status: text("status").notNull().default("active"), // active | completed
  transcript: jsonb("transcript").$type<InterviewMessage[]>().notNull().default(sql`'[]'::jsonb`),
  overallRating: integer("overall_rating"), // 1-100
  scores: jsonb("scores").$type<InterviewScores | null>(),
  feedback: text("feedback"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  completedAt: timestamp("completed_at"),
});

export type InterviewSession = typeof interviewSessions.$inferSelect;

export const insertRecordedMeetingSchema = createInsertSchema(recordedMeetings)
  .omit({ id: true, createdAt: true, createdBy: true, status: true, progress: true, transcript: true, summary: true, notes: true, errorMessage: true, published: true })
  .extend({
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
    meetingDate: z.string().trim().min(3).max(100),
  });

export type InsertRecordedMeeting = z.infer<typeof insertRecordedMeetingSchema>;
export type RecordedMeeting = typeof recordedMeetings.$inferSelect;
export type PublishedMeetingListItem = Omit<RecordedMeeting, "transcript" | "errorMessage" | "createdBy">;

// ---- Skill Development Journey: AI courses ----

export type QuizQuestion = {
  question: string;
  options: string[]; // 3-4 answer options
  correctIndex: number; // index into options
  explanation: string; // shown after answering
};

export const courses = pgTable("courses", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  track: text("track").notNull().default("AI Literacy & Digital Skills"),
  level: text("level").notNull(), // beginner | intermediate | advanced
  orderIndex: integer("order_index").notNull().default(0), // position within the track
  estimatedMinutes: integer("estimated_minutes").notNull().default(30),
  published: boolean("published").notNull().default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const courseLessons = pgTable("course_lessons", {
  id: serial("id").primaryKey(),
  courseId: integer("course_id")
    .notNull()
    .references(() => courses.id, { onDelete: "cascade" }),
  orderIndex: integer("order_index").notNull().default(0),
  title: text("title").notNull(),
  content: text("content").notNull(), // markdown lesson body
  quiz: jsonb("quiz").$type<QuizQuestion[]>().notNull().default(sql`'[]'::jsonb`),
});

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => courseLessons.id, { onDelete: "cascade" }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    quizScore: integer("quiz_score"), // correct answers on best attempt
    quizTotal: integer("quiz_total"),
    completedAt: timestamp("completed_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [unique().on(t.userId, t.lessonId)],
);

export const courseCertificates = pgTable(
  "course_certificates",
  {
    id: serial("id").primaryKey(),
    certificateCode: varchar("certificate_code").notNull().unique(),
    userId: varchar("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    issuedAt: timestamp("issued_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [unique().on(t.userId, t.courseId)],
);

export type Course = typeof courses.$inferSelect;
export type CourseLesson = typeof courseLessons.$inferSelect;
export type LessonProgress = typeof lessonProgress.$inferSelect;
export type CourseCertificate = typeof courseCertificates.$inferSelect;
export type InsertCourse = typeof courses.$inferInsert;
export type InsertCourseLesson = typeof courseLessons.$inferInsert;
