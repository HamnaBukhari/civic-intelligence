import {
  type User, type InsertUser,
  type Decision, type InsertDecision,
  type Resource, type InsertResource,
  type BudgetRecord, type InsertBudget,
  type BusinessGuide, type InsertBusinessGuide,
  type VotingRecord, type InsertVotingRecord,
  type CivicEvent, type InsertCivicEvent,
  type ContractAward, type InsertContractAward,
  type PasswordResetToken,
  type MeetingSummary, type InsertMeetingSummary,
  type ResearchQuery, type InsertResearchQuery,
  type PublicComment, type InsertPublicComment,
  type Poll, type InsertPoll, type PollVote,
  type PollResults, type UserPoll,
  type FeedPost, type FeedComment, type FeedPostWithMeta,
  type CalendarSyncedEvent, calendarSyncedEvents,
  type RecordedMeeting, recordedMeetings,
  type JobPrepProfile, type ReadinessPlan, jobPrepProfiles,
  type InterviewSession, type InterviewMessage, type InterviewScores, interviewSessions,
  type Course, type CourseLesson, type LessonProgress, type CourseCertificate,
  type InsertCourse, type InsertCourseLesson,
  courses, courseLessons, lessonProgress, courseCertificates,
  users, upcomingDecisions, resources, budgetData, businessGuides,
  votingRecords, civicEvents, contractAwards, passwordResetTokens,
  meetingSummaries, researchQueries, publicComments,
  polls, pollVotes, feedPosts, feedComments, feedReactions,
  activityLog, type ActivityEntry,
} from "@shared/schema";
import { db } from "./db";
import { hashResetToken } from "./token-hash";
import { eq, ne, and, isNull, gt, lt, desc, asc, gte, sql, inArray, or, ilike } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUser(id: string, data: Partial<User>): Promise<User | undefined>;

  deleteUser(id: string): Promise<boolean>;
  purgeUsersExcept(exceptId: string): Promise<number>;

  getAllDecisions(): Promise<Decision[]>;
  createDecision(decision: InsertDecision): Promise<Decision>;
  updateDecision(id: number, data: Partial<InsertDecision>): Promise<Decision | undefined>;
  deleteDecision(id: number): Promise<boolean>;

  getAllResources(): Promise<Resource[]>;
  createResource(resource: InsertResource): Promise<Resource>;

  getAllBudgetData(): Promise<BudgetRecord[]>;
  createBudgetRecord(record: InsertBudget): Promise<BudgetRecord>;

  getAllBusinessGuides(): Promise<BusinessGuide[]>;
  createBusinessGuide(guide: InsertBusinessGuide): Promise<BusinessGuide>;

  getAllVotingRecords(): Promise<VotingRecord[]>;
  createVotingRecord(record: InsertVotingRecord): Promise<VotingRecord>;
  deleteVotingRecord(id: number): Promise<boolean>;

  getAllCivicEvents(): Promise<CivicEvent[]>;
  createCivicEvent(event: InsertCivicEvent): Promise<CivicEvent>;
  updateCivicEvent(id: number, data: Partial<InsertCivicEvent>): Promise<CivicEvent | undefined>;
  deleteCivicEvent(id: number): Promise<boolean>;

  getCalendarSyncedEvents(): Promise<CalendarSyncedEvent[]>;
  getCivicEventsByIds(ids: number[]): Promise<CivicEvent[]>;
  publishCalendarEvent(googleEventId: string, event: InsertCivicEvent): Promise<CivicEvent>;
  unpublishCalendarEvent(googleEventId: string): Promise<boolean>;

  getAllContractAwards(): Promise<ContractAward[]>;
  createContractAward(award: InsertContractAward): Promise<ContractAward>;

  getAllMeetingSummaries(): Promise<MeetingSummary[]>;
  getMeetingSummary(meetingTitle: string, meetingDate: string): Promise<MeetingSummary | undefined>;
  upsertMeetingSummary(summary: InsertMeetingSummary): Promise<MeetingSummary>;
  updateMeetingSummary(id: number, data: Partial<InsertMeetingSummary>): Promise<MeetingSummary | undefined>;
  deleteMeetingSummary(id: number): Promise<boolean>;

  createResearchQuery(query: InsertResearchQuery): Promise<ResearchQuery>;
  getResearchQueryStats(): Promise<{ total: number; last30Days: number; recent: ResearchQuery[] }>;

  createPublicComment(comment: InsertPublicComment): Promise<PublicComment>;
  getAllPublicComments(): Promise<PublicComment[]>;
  deletePublicComment(id: number): Promise<boolean>;

  createPasswordResetToken(userId: string, token: string, expiresAt: Date): Promise<PasswordResetToken>;
  getValidResetToken(token: string): Promise<PasswordResetToken | undefined>;
  markResetTokenUsed(id: number): Promise<void>;

  getAllPolls(): Promise<Poll[]>;
  getPoll(id: number): Promise<Poll | undefined>;
  createPoll(poll: InsertPoll, createdBy: string): Promise<Poll>;
  updatePoll(id: number, data: Partial<InsertPoll>): Promise<Poll | undefined>;
  deletePoll(id: number): Promise<boolean>;
  getPollsWithResults(): Promise<PollResults[]>;
  getPollsForUser(userId: string): Promise<UserPoll[]>;
  getUserVote(pollId: number, userId: string): Promise<PollVote | undefined>;
  countPollVotes(pollId: number): Promise<number>;
  castVote(pollId: number, userId: string, optionIndex: number): Promise<PollVote | null>;

  createFeedPost(post: {
    userId: string;
    authorName: string;
    content: string;
    status: string;
    aiReason: string | null;
  }): Promise<FeedPost>;
  getApprovedFeedPosts(cursor?: number, limit?: number): Promise<FeedPost[]>;
  getApprovedFeedPostsWithMeta(userId: string, cursor?: number, limit?: number): Promise<FeedPostWithMeta[]>;
  getFeedPostsForReview(): Promise<FeedPost[]>;
  getFeedPost(id: number): Promise<FeedPost | undefined>;
  updateFeedPostStatus(id: number, status: string): Promise<FeedPost | undefined>;
  deleteFeedPost(id: number): Promise<boolean>;

  createFeedComment(comment: {
    postId: number;
    userId: string;
    authorName: string;
    content: string;
  }): Promise<FeedComment>;
  getFeedComments(postId: number): Promise<FeedComment[]>;
  toggleFeedReaction(postId: number, userId: string, type: string): Promise<void>;

  createRecordedMeeting(meeting: { title: string; meetingDate: string; createdBy: string }): Promise<RecordedMeeting>;
  getRecordedMeeting(id: number): Promise<RecordedMeeting | undefined>;
  getAllRecordedMeetings(): Promise<RecordedMeeting[]>;
  getPublishedRecordedMeetings(): Promise<RecordedMeeting[]>;
  searchPublishedRecordedMeetings(query: string): Promise<RecordedMeeting[]>;
  updateRecordedMeeting(id: number, updates: Partial<Pick<RecordedMeeting, "title" | "meetingDate" | "status" | "progress" | "transcript" | "summary" | "notes" | "errorMessage" | "published">>): Promise<RecordedMeeting | undefined>;
  deleteRecordedMeeting(id: number): Promise<boolean>;

  createJobPrepProfile(profile: { userId: string; targetJob: string; experienceLevel: string }): Promise<JobPrepProfile>;
  getJobPrepProfile(id: number): Promise<JobPrepProfile | undefined>;
  getJobPrepProfilesForUser(userId: string): Promise<JobPrepProfile[]>;
  updateJobPrepPlan(id: number, plan: ReadinessPlan): Promise<JobPrepProfile | undefined>;
  deleteJobPrepProfile(id: number): Promise<boolean>;

  createInterviewSession(session: { userId: string; profileId: number; targetJob: string; transcript: InterviewMessage[] }): Promise<InterviewSession>;
  getInterviewSession(id: number): Promise<InterviewSession | undefined>;
  getInterviewSessionsForUser(userId: string): Promise<InterviewSession[]>;
  updateInterviewSession(id: number, updates: Partial<Pick<InterviewSession, "status" | "transcript" | "overallRating" | "scores" | "feedback" | "completedAt">>): Promise<InterviewSession | undefined>;

  getPublishedCourses(): Promise<Course[]>;
  getCourseBySlug(slug: string): Promise<Course | undefined>;
  getCourseById(id: number): Promise<Course | undefined>;
  getCourseLessons(courseId: number): Promise<CourseLesson[]>;
  getLessonCountsByCourse(): Promise<Map<number, number>>;
  getLesson(id: number): Promise<CourseLesson | undefined>;
  getLessonProgressForUser(userId: string): Promise<LessonProgress[]>;
  upsertLessonProgress(entry: { userId: string; lessonId: number; courseId: number; quizScore: number | null; quizTotal: number | null }): Promise<LessonProgress>;
  completeLessonAndMaybeCertify(entry: { userId: string; lessonId: number; courseId: number; quizScore: number | null; quizTotal: number | null; certificateCode: string }): Promise<CourseCertificate | null>;
  getCertificatesForUser(userId: string): Promise<CourseCertificate[]>;
  getCertificateByCode(code: string): Promise<CourseCertificate | undefined>;
  createCertificate(entry: { userId: string; courseId: number; certificateCode: string }): Promise<CourseCertificate>;
  createCourseWithLessons(course: InsertCourse, lessons: Omit<InsertCourseLesson, "courseId">[]): Promise<Course>;
  logActivity(entry: { userId: string; action: string; detail?: string | null }): Promise<void>;
  getActivityLog(userId?: string, limit?: number): Promise<(ActivityEntry & { userEmail: string | null; userName: string | null })[]>;
  touchLastSeen(userId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.googleId, googleId));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  async updateUser(id: string, data: Partial<User>): Promise<User | undefined> {
    const [user] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return user || undefined;
  }

  async deleteUser(id: string): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id)).returning({ id: users.id });
    return result.length > 0;
  }

  async purgeUsersExcept(exceptId: string): Promise<number> {
    await db.delete(passwordResetTokens).where(ne(passwordResetTokens.userId, exceptId));
    const result = await db.delete(users).where(ne(users.id, exceptId)).returning({ id: users.id });
    await db.execute(sql`DELETE FROM user_sessions WHERE sess->>'userId' IS DISTINCT FROM ${exceptId}`);
    return result.length;
  }

  async getAllDecisions(): Promise<Decision[]> {
    return db.select().from(upcomingDecisions);
  }

  async createDecision(decision: InsertDecision): Promise<Decision> {
    const [d] = await db.insert(upcomingDecisions).values(decision).returning();
    return d;
  }

  async updateDecision(id: number, data: Partial<InsertDecision>): Promise<Decision | undefined> {
    const [d] = await db.update(upcomingDecisions).set(data).where(eq(upcomingDecisions.id, id)).returning();
    return d || undefined;
  }

  async deleteDecision(id: number): Promise<boolean> {
    const result = await db.delete(upcomingDecisions).where(eq(upcomingDecisions.id, id)).returning({ id: upcomingDecisions.id });
    return result.length > 0;
  }

  async getAllResources(): Promise<Resource[]> {
    return db.select().from(resources);
  }

  async createResource(resource: InsertResource): Promise<Resource> {
    const [r] = await db.insert(resources).values(resource).returning();
    return r;
  }

  async getAllBudgetData(): Promise<BudgetRecord[]> {
    return db.select().from(budgetData);
  }

  async createBudgetRecord(record: InsertBudget): Promise<BudgetRecord> {
    const [b] = await db.insert(budgetData).values(record).returning();
    return b;
  }

  async getAllBusinessGuides(): Promise<BusinessGuide[]> {
    return db.select().from(businessGuides);
  }

  async createBusinessGuide(guide: InsertBusinessGuide): Promise<BusinessGuide> {
    const [g] = await db.insert(businessGuides).values(guide).returning();
    return g;
  }

  async getAllVotingRecords(): Promise<VotingRecord[]> {
    return db.select().from(votingRecords);
  }

  async createVotingRecord(record: InsertVotingRecord): Promise<VotingRecord> {
    const [v] = await db.insert(votingRecords).values(record).returning();
    return v;
  }

  async deleteVotingRecord(id: number): Promise<boolean> {
    const result = await db.delete(votingRecords).where(eq(votingRecords.id, id)).returning({ id: votingRecords.id });
    return result.length > 0;
  }

  async getAllCivicEvents(): Promise<CivicEvent[]> {
    return db.select().from(civicEvents);
  }

  async createCivicEvent(event: InsertCivicEvent): Promise<CivicEvent> {
    const [e] = await db.insert(civicEvents).values(event).returning();
    return e;
  }

  async updateCivicEvent(id: number, data: Partial<InsertCivicEvent>): Promise<CivicEvent | undefined> {
    const [e] = await db.update(civicEvents).set(data).where(eq(civicEvents.id, id)).returning();
    return e || undefined;
  }

  async deleteCivicEvent(id: number): Promise<boolean> {
    const result = await db.delete(civicEvents).where(eq(civicEvents.id, id)).returning({ id: civicEvents.id });
    return result.length > 0;
  }

  async getCalendarSyncedEvents(): Promise<CalendarSyncedEvent[]> {
    return db.select().from(calendarSyncedEvents);
  }

  async getCivicEventsByIds(ids: number[]): Promise<CivicEvent[]> {
    if (ids.length === 0) return [];
    return db.select().from(civicEvents).where(inArray(civicEvents.id, ids));
  }

  async publishCalendarEvent(googleEventId: string, event: InsertCivicEvent): Promise<CivicEvent> {
    return db.transaction(async (tx) => {
      const [civicEvent] = await tx.insert(civicEvents).values(event).returning();
      await tx.insert(calendarSyncedEvents).values({ googleEventId, civicEventId: civicEvent.id });
      return civicEvent;
    });
  }

  async unpublishCalendarEvent(googleEventId: string): Promise<boolean> {
    const [mapping] = await db
      .select()
      .from(calendarSyncedEvents)
      .where(eq(calendarSyncedEvents.googleEventId, googleEventId));
    if (!mapping) return false;
    // Deleting the civic event cascades to the mapping row.
    const result = await db
      .delete(civicEvents)
      .where(eq(civicEvents.id, mapping.civicEventId))
      .returning({ id: civicEvents.id });
    if (result.length === 0) {
      // Orphaned mapping (civic event already gone) — clean it up.
      await db.delete(calendarSyncedEvents).where(eq(calendarSyncedEvents.id, mapping.id));
    }
    return true;
  }

  async getAllContractAwards(): Promise<ContractAward[]> {
    return db.select().from(contractAwards);
  }

  async createContractAward(award: InsertContractAward): Promise<ContractAward> {
    const [a] = await db.insert(contractAwards).values(award).returning();
    return a;
  }

  async getAllMeetingSummaries(): Promise<MeetingSummary[]> {
    return db.select().from(meetingSummaries).orderBy(desc(meetingSummaries.createdAt));
  }

  async getMeetingSummary(meetingTitle: string, meetingDate: string): Promise<MeetingSummary | undefined> {
    const [s] = await db
      .select()
      .from(meetingSummaries)
      .where(and(eq(meetingSummaries.meetingTitle, meetingTitle), eq(meetingSummaries.meetingDate, meetingDate)));
    return s || undefined;
  }

  async upsertMeetingSummary(summary: InsertMeetingSummary): Promise<MeetingSummary> {
    const existing = await this.getMeetingSummary(summary.meetingTitle, summary.meetingDate);
    if (existing) {
      const [updated] = await db
        .update(meetingSummaries)
        .set({ summary: summary.summary, agendaUrl: summary.agendaUrl })
        .where(eq(meetingSummaries.id, existing.id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(meetingSummaries).values(summary).returning();
    return created;
  }

  async updateMeetingSummary(id: number, data: Partial<InsertMeetingSummary>): Promise<MeetingSummary | undefined> {
    const [s] = await db.update(meetingSummaries).set(data).where(eq(meetingSummaries.id, id)).returning();
    return s || undefined;
  }

  async deleteMeetingSummary(id: number): Promise<boolean> {
    const result = await db.delete(meetingSummaries).where(eq(meetingSummaries.id, id)).returning({ id: meetingSummaries.id });
    return result.length > 0;
  }

  async createResearchQuery(query: InsertResearchQuery): Promise<ResearchQuery> {
    const [q] = await db.insert(researchQueries).values(query).returning();
    return q;
  }

  async getResearchQueryStats(): Promise<{ total: number; last30Days: number; recent: ResearchQuery[] }> {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [totalRow] = await db.select({ count: sql<number>`count(*)::int` }).from(researchQueries);
    const [recentRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(researchQueries)
      .where(gte(researchQueries.createdAt, cutoff));
    const recent = await db.select().from(researchQueries).orderBy(desc(researchQueries.createdAt)).limit(20);
    return { total: totalRow?.count ?? 0, last30Days: recentRow?.count ?? 0, recent };
  }

  async createPublicComment(comment: InsertPublicComment): Promise<PublicComment> {
    const [c] = await db.insert(publicComments).values(comment).returning();
    return c;
  }

  async getAllPublicComments(): Promise<PublicComment[]> {
    return db.select().from(publicComments).orderBy(desc(publicComments.createdAt));
  }

  async deletePublicComment(id: number): Promise<boolean> {
    const result = await db.delete(publicComments).where(eq(publicComments.id, id)).returning({ id: publicComments.id });
    return result.length > 0;
  }

  async createPasswordResetToken(userId: string, token: string, expiresAt: Date): Promise<PasswordResetToken> {
    const [t] = await db
      .insert(passwordResetTokens)
      .values({ userId, token: hashResetToken(token), expiresAt })
      .returning();
    return t;
  }

  async getValidResetToken(token: string): Promise<PasswordResetToken | undefined> {
    const tokenHash = hashResetToken(token);
    const [t] = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          or(eq(passwordResetTokens.token, tokenHash), eq(passwordResetTokens.token, token)),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, new Date())
        )
      );

    // Preserve existing reset links created before hashing was introduced.
    // Once successfully presented, upgrade the legacy plaintext value.
    if (t && t.token === token) {
      const [upgraded] = await db
        .update(passwordResetTokens)
        .set({ token: tokenHash })
        .where(eq(passwordResetTokens.id, t.id))
        .returning();
      return upgraded || t;
    }

    return t || undefined;
  }

  async markResetTokenUsed(id: number): Promise<void> {
    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, id));
  }

  async getAllPolls(): Promise<Poll[]> {
    return db.select().from(polls).orderBy(desc(polls.createdAt));
  }

  async getPoll(id: number): Promise<Poll | undefined> {
    const [p] = await db.select().from(polls).where(eq(polls.id, id));
    return p || undefined;
  }

  async createPoll(poll: InsertPoll, createdBy: string): Promise<Poll> {
    const [p] = await db
      .insert(polls)
      .values({ ...poll, createdBy })
      .returning();
    return p;
  }

  async updatePoll(id: number, data: Partial<InsertPoll>): Promise<Poll | undefined> {
    const [p] = await db.update(polls).set(data).where(eq(polls.id, id)).returning();
    return p || undefined;
  }

  async deletePoll(id: number): Promise<boolean> {
    await db.delete(pollVotes).where(eq(pollVotes.pollId, id));
    const result = await db.delete(polls).where(eq(polls.id, id)).returning({ id: polls.id });
    return result.length > 0;
  }

  private async talliesByPoll(pollIds: number[]): Promise<Map<number, Map<number, number>>> {
    const map = new Map<number, Map<number, number>>();
    if (pollIds.length === 0) return map;
    const rows = await db
      .select({
        pollId: pollVotes.pollId,
        optionIndex: pollVotes.optionIndex,
        count: sql<number>`count(*)::int`,
      })
      .from(pollVotes)
      .groupBy(pollVotes.pollId, pollVotes.optionIndex);
    for (const row of rows) {
      if (!map.has(row.pollId)) map.set(row.pollId, new Map());
      map.get(row.pollId)!.set(row.optionIndex, row.count);
    }
    return map;
  }

  private buildResults(poll: Poll, tally?: Map<number, number>): PollResults {
    const tallies = poll.options.map((_, i) => tally?.get(i) ?? 0);
    const totalVotes = tallies.reduce((sum, n) => sum + n, 0);
    return { ...poll, tallies, totalVotes };
  }

  async getPollsWithResults(): Promise<PollResults[]> {
    const allPolls = await this.getAllPolls();
    const tallies = await this.talliesByPoll(allPolls.map((p) => p.id));
    return allPolls.map((p) => this.buildResults(p, tallies.get(p.id)));
  }

  async getPollsForUser(userId: string): Promise<UserPoll[]> {
    const allPolls = await this.getAllPolls();
    const ids = allPolls.map((p) => p.id);
    const tallies = await this.talliesByPoll(ids);
    const userVotes = new Map<number, number>();
    if (ids.length > 0) {
      const rows = await db
        .select({ pollId: pollVotes.pollId, optionIndex: pollVotes.optionIndex })
        .from(pollVotes)
        .where(eq(pollVotes.userId, userId));
      for (const row of rows) userVotes.set(row.pollId, row.optionIndex);
    }
    return allPolls.map((p) => ({
      ...this.buildResults(p, tallies.get(p.id)),
      userVote: userVotes.has(p.id) ? userVotes.get(p.id)! : null,
    }));
  }

  async getUserVote(pollId: number, userId: string): Promise<PollVote | undefined> {
    const [v] = await db
      .select()
      .from(pollVotes)
      .where(and(eq(pollVotes.pollId, pollId), eq(pollVotes.userId, userId)));
    return v || undefined;
  }

  async countPollVotes(pollId: number): Promise<number> {
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(pollVotes)
      .where(eq(pollVotes.pollId, pollId));
    return row?.count ?? 0;
  }

  async castVote(
    pollId: number,
    userId: string,
    optionIndex: number,
  ): Promise<PollVote | null> {
    const result = await db.execute(sql`
      INSERT INTO poll_votes (poll_id, user_id, option_index)
      SELECT ${pollId}, ${userId}, ${optionIndex}
      WHERE EXISTS (SELECT 1 FROM polls WHERE id = ${pollId} AND status = 'open')
      RETURNING id, poll_id AS "pollId", user_id AS "userId", option_index AS "optionIndex", created_at AS "createdAt"
    `);
    const rows = (result as any).rows as PollVote[];
    return rows.length > 0 ? rows[0] : null;
  }

  async createFeedPost(post: {
    userId: string;
    authorName: string;
    content: string;
    status: string;
    aiReason: string | null;
  }): Promise<FeedPost> {
    const [p] = await db.insert(feedPosts).values(post).returning();
    return p;
  }

  async getApprovedFeedPosts(cursor?: number, limit = 20): Promise<FeedPost[]> {
    const conditions = [eq(feedPosts.status, "approved")];
    if (cursor !== undefined) conditions.push(lt(feedPosts.id, cursor));
    return db
      .select()
      .from(feedPosts)
      .where(and(...conditions))
      .orderBy(desc(feedPosts.id))
      .limit(limit);
  }

  async getApprovedFeedPostsWithMeta(userId: string, cursor?: number, limit = 20): Promise<FeedPostWithMeta[]> {
    const posts = await this.getApprovedFeedPosts(cursor, limit);
    if (posts.length === 0) return [];
    const ids = posts.map((p) => p.id);

    const reactionRows = await db
      .select({
        postId: feedReactions.postId,
        type: feedReactions.type,
        count: sql<number>`count(*)::int`,
      })
      .from(feedReactions)
      .where(inArray(feedReactions.postId, ids))
      .groupBy(feedReactions.postId, feedReactions.type);

    const commentRows = await db
      .select({
        postId: feedComments.postId,
        count: sql<number>`count(*)::int`,
      })
      .from(feedComments)
      .where(inArray(feedComments.postId, ids))
      .groupBy(feedComments.postId);

    const myRows = await db
      .select({ postId: feedReactions.postId, type: feedReactions.type })
      .from(feedReactions)
      .where(and(inArray(feedReactions.postId, ids), eq(feedReactions.userId, userId)));

    const valid = new Map<number, number>();
    const invalid = new Map<number, number>();
    for (const r of reactionRows) {
      if (r.type === "valid") valid.set(r.postId, r.count);
      else if (r.type === "invalid") invalid.set(r.postId, r.count);
    }
    const comments = new Map<number, number>();
    for (const c of commentRows) comments.set(c.postId, c.count);
    const mine = new Map<number, string>();
    for (const m of myRows) mine.set(m.postId, m.type);

    return posts.map((p) => ({
      ...p,
      validCount: valid.get(p.id) ?? 0,
      invalidCount: invalid.get(p.id) ?? 0,
      commentCount: comments.get(p.id) ?? 0,
      myReaction: (mine.get(p.id) as FeedPostWithMeta["myReaction"]) ?? null,
    }));
  }

  async getFeedPostsForReview(): Promise<FeedPost[]> {
    return db
      .select()
      .from(feedPosts)
      .where(ne(feedPosts.status, "approved"))
      .orderBy(desc(feedPosts.createdAt));
  }

  async createFeedComment(comment: {
    postId: number;
    userId: string;
    authorName: string;
    content: string;
  }): Promise<FeedComment> {
    const [c] = await db.insert(feedComments).values(comment).returning();
    return c;
  }

  async getFeedComments(postId: number): Promise<FeedComment[]> {
    return db
      .select()
      .from(feedComments)
      .where(eq(feedComments.postId, postId))
      .orderBy(asc(feedComments.createdAt));
  }

  async toggleFeedReaction(postId: number, userId: string, type: string): Promise<void> {
    const [existing] = await db
      .select()
      .from(feedReactions)
      .where(and(eq(feedReactions.postId, postId), eq(feedReactions.userId, userId)));
    if (!existing) {
      await db
        .insert(feedReactions)
        .values({ postId, userId, type })
        .onConflictDoUpdate({
          target: [feedReactions.postId, feedReactions.userId],
          set: { type },
        });
    } else if (existing.type === type) {
      await db.delete(feedReactions).where(eq(feedReactions.id, existing.id));
    } else {
      await db.update(feedReactions).set({ type }).where(eq(feedReactions.id, existing.id));
    }
  }

  async getFeedPost(id: number): Promise<FeedPost | undefined> {
    const [p] = await db.select().from(feedPosts).where(eq(feedPosts.id, id));
    return p || undefined;
  }

  async updateFeedPostStatus(id: number, status: string): Promise<FeedPost | undefined> {
    const [p] = await db
      .update(feedPosts)
      .set({ status })
      .where(eq(feedPosts.id, id))
      .returning();
    return p || undefined;
  }

  async deleteFeedPost(id: number): Promise<boolean> {
    const result = await db
      .delete(feedPosts)
      .where(eq(feedPosts.id, id))
      .returning({ id: feedPosts.id });
    return result.length > 0;
  }

  async createRecordedMeeting(meeting: { title: string; meetingDate: string; createdBy: string }): Promise<RecordedMeeting> {
    const [m] = await db.insert(recordedMeetings).values(meeting).returning();
    return m;
  }

  async getRecordedMeeting(id: number): Promise<RecordedMeeting | undefined> {
    const [m] = await db.select().from(recordedMeetings).where(eq(recordedMeetings.id, id));
    return m || undefined;
  }

  async getAllRecordedMeetings(): Promise<RecordedMeeting[]> {
    return db.select().from(recordedMeetings).orderBy(desc(recordedMeetings.createdAt));
  }

  async getPublishedRecordedMeetings(): Promise<RecordedMeeting[]> {
    return db
      .select()
      .from(recordedMeetings)
      .where(and(eq(recordedMeetings.published, true), eq(recordedMeetings.status, "ready")))
      .orderBy(desc(recordedMeetings.createdAt));
  }

  async searchPublishedRecordedMeetings(query: string): Promise<RecordedMeeting[]> {
    const pattern = `%${query.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    return db
      .select()
      .from(recordedMeetings)
      .where(
        and(
          eq(recordedMeetings.published, true),
          eq(recordedMeetings.status, "ready"),
          or(
            ilike(recordedMeetings.title, pattern),
            ilike(recordedMeetings.transcript, pattern),
            ilike(recordedMeetings.summary, pattern),
            ilike(recordedMeetings.meetingDate, pattern),
          ),
        ),
      )
      .orderBy(desc(recordedMeetings.createdAt));
  }

  async updateRecordedMeeting(
    id: number,
    updates: Partial<Pick<RecordedMeeting, "title" | "meetingDate" | "status" | "progress" | "transcript" | "summary" | "notes" | "errorMessage" | "published">>,
  ): Promise<RecordedMeeting | undefined> {
    const [m] = await db.update(recordedMeetings).set(updates).where(eq(recordedMeetings.id, id)).returning();
    return m || undefined;
  }

  async deleteRecordedMeeting(id: number): Promise<boolean> {
    const result = await db.delete(recordedMeetings).where(eq(recordedMeetings.id, id)).returning({ id: recordedMeetings.id });
    return result.length > 0;
  }

  async createJobPrepProfile(profile: { userId: string; targetJob: string; experienceLevel: string }): Promise<JobPrepProfile> {
    const [p] = await db.insert(jobPrepProfiles).values(profile).returning();
    return p;
  }

  async getJobPrepProfile(id: number): Promise<JobPrepProfile | undefined> {
    const [p] = await db.select().from(jobPrepProfiles).where(eq(jobPrepProfiles.id, id));
    return p || undefined;
  }

  async getJobPrepProfilesForUser(userId: string): Promise<JobPrepProfile[]> {
    return db.select().from(jobPrepProfiles).where(eq(jobPrepProfiles.userId, userId)).orderBy(desc(jobPrepProfiles.createdAt));
  }

  async updateJobPrepPlan(id: number, plan: ReadinessPlan): Promise<JobPrepProfile | undefined> {
    const [p] = await db.update(jobPrepProfiles).set({ plan }).where(eq(jobPrepProfiles.id, id)).returning();
    return p || undefined;
  }

  async deleteJobPrepProfile(id: number): Promise<boolean> {
    const result = await db.delete(jobPrepProfiles).where(eq(jobPrepProfiles.id, id)).returning({ id: jobPrepProfiles.id });
    return result.length > 0;
  }

  async createInterviewSession(session: { userId: string; profileId: number; targetJob: string; transcript: InterviewMessage[] }): Promise<InterviewSession> {
    const [s] = await db.insert(interviewSessions).values(session).returning();
    return s;
  }

  async getInterviewSession(id: number): Promise<InterviewSession | undefined> {
    const [s] = await db.select().from(interviewSessions).where(eq(interviewSessions.id, id));
    return s || undefined;
  }

  async getInterviewSessionsForUser(userId: string): Promise<InterviewSession[]> {
    return db.select().from(interviewSessions).where(eq(interviewSessions.userId, userId)).orderBy(desc(interviewSessions.createdAt));
  }

  async updateInterviewSession(
    id: number,
    updates: Partial<Pick<InterviewSession, "status" | "transcript" | "overallRating" | "scores" | "feedback" | "completedAt">>,
  ): Promise<InterviewSession | undefined> {
    const [s] = await db.update(interviewSessions).set(updates).where(eq(interviewSessions.id, id)).returning();
    return s || undefined;
  }

  // ---- Skill Development Journey ----

  async getPublishedCourses(): Promise<Course[]> {
    return db.select().from(courses).where(eq(courses.published, true)).orderBy(asc(courses.orderIndex), asc(courses.id));
  }

  async getCourseBySlug(slug: string): Promise<Course | undefined> {
    const [c] = await db.select().from(courses).where(eq(courses.slug, slug));
    return c || undefined;
  }

  async getCourseById(id: number): Promise<Course | undefined> {
    const [c] = await db.select().from(courses).where(eq(courses.id, id));
    return c || undefined;
  }

  async getCourseLessons(courseId: number): Promise<CourseLesson[]> {
    return db.select().from(courseLessons).where(eq(courseLessons.courseId, courseId)).orderBy(asc(courseLessons.orderIndex), asc(courseLessons.id));
  }

  async getLesson(id: number): Promise<CourseLesson | undefined> {
    const [l] = await db.select().from(courseLessons).where(eq(courseLessons.id, id));
    return l || undefined;
  }

  async getLessonCountsByCourse(): Promise<Map<number, number>> {
    const rows = await db
      .select({ courseId: courseLessons.courseId, count: sql<number>`count(*)::int` })
      .from(courseLessons)
      .groupBy(courseLessons.courseId);
    return new Map(rows.map((r) => [r.courseId, r.count]));
  }

  // Marks a lesson complete and, if that finishes the course, issues the
  // certificate — all in one transaction so concurrent final-lesson
  // completions can't both miss the certificate.
  async completeLessonAndMaybeCertify(entry: { userId: string; lessonId: number; courseId: number; quizScore: number | null; quizTotal: number | null; certificateCode: string }): Promise<CourseCertificate | null> {
    return db.transaction(async (tx) => {
      await tx
        .insert(lessonProgress)
        .values(entry)
        .onConflictDoUpdate({
          target: [lessonProgress.userId, lessonProgress.lessonId],
          set: {
            quizScore: sql`GREATEST(COALESCE(${lessonProgress.quizScore}, 0), COALESCE(EXCLUDED.quiz_score, 0))`,
            quizTotal: sql`COALESCE(EXCLUDED.quiz_total, ${lessonProgress.quizTotal})`,
          },
        });
      const [remaining] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(courseLessons)
        .where(
          and(
            eq(courseLessons.courseId, entry.courseId),
            sql`${courseLessons.id} NOT IN (SELECT lesson_id FROM lesson_progress WHERE user_id = ${entry.userId} AND course_id = ${entry.courseId})`,
          ),
        );
      if (remaining.count > 0) return null;
      const [row] = await tx
        .insert(courseCertificates)
        .values({ userId: entry.userId, courseId: entry.courseId, certificateCode: entry.certificateCode })
        .onConflictDoNothing({ target: [courseCertificates.userId, courseCertificates.courseId] })
        .returning();
      if (row) return row;
      const [existing] = await tx
        .select()
        .from(courseCertificates)
        .where(and(eq(courseCertificates.userId, entry.userId), eq(courseCertificates.courseId, entry.courseId)));
      return existing ?? null;
    });
  }

  async getLessonProgressForUser(userId: string): Promise<LessonProgress[]> {
    return db.select().from(lessonProgress).where(eq(lessonProgress.userId, userId));
  }

  async upsertLessonProgress(entry: { userId: string; lessonId: number; courseId: number; quizScore: number | null; quizTotal: number | null }): Promise<LessonProgress> {
    const [row] = await db
      .insert(lessonProgress)
      .values(entry)
      .onConflictDoUpdate({
        target: [lessonProgress.userId, lessonProgress.lessonId],
        set: {
          // Keep the best quiz score across attempts.
          quizScore: sql`GREATEST(COALESCE(${lessonProgress.quizScore}, 0), COALESCE(EXCLUDED.quiz_score, 0))`,
          quizTotal: sql`COALESCE(EXCLUDED.quiz_total, ${lessonProgress.quizTotal})`,
        },
      })
      .returning();
    return row;
  }

  async getCertificatesForUser(userId: string): Promise<CourseCertificate[]> {
    return db.select().from(courseCertificates).where(eq(courseCertificates.userId, userId)).orderBy(desc(courseCertificates.issuedAt));
  }

  async logActivity(entry: { userId: string; action: string; detail?: string | null }): Promise<void> {
    try {
      await db.insert(activityLog).values({ userId: entry.userId, action: entry.action, detail: entry.detail ?? null });
    } catch (err) {
      console.error("Failed to log activity:", err);
    }
  }

  async getActivityLog(userId?: string, limit = 100): Promise<(ActivityEntry & { userEmail: string | null; userName: string | null })[]> {
    const rows = await db
      .select({
        id: activityLog.id,
        userId: activityLog.userId,
        action: activityLog.action,
        detail: activityLog.detail,
        createdAt: activityLog.createdAt,
        userEmail: users.email,
        userFirst: users.firstName,
        userLast: users.lastName,
        userUsername: users.username,
      })
      .from(activityLog)
      .leftJoin(users, eq(users.id, activityLog.userId))
      .where(userId ? eq(activityLog.userId, userId) : undefined)
      .orderBy(desc(activityLog.createdAt))
      .limit(Math.min(limit, 500));
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      action: r.action,
      detail: r.detail,
      createdAt: r.createdAt,
      userEmail: r.userEmail ?? null,
      userName: [r.userFirst, r.userLast].filter(Boolean).join(" ") || r.userUsername || null,
    }));
  }

  async touchLastSeen(userId: string): Promise<void> {
    try {
      await db.update(users).set({ lastSeenAt: sql`CURRENT_TIMESTAMP` }).where(eq(users.id, userId));
    } catch (err) {
      console.error("Failed to update last seen:", err);
    }
  }

  async getCertificateByCode(code: string): Promise<CourseCertificate | undefined> {
    const [c] = await db.select().from(courseCertificates).where(eq(courseCertificates.certificateCode, code));
    return c || undefined;
  }

  async createCertificate(entry: { userId: string; courseId: number; certificateCode: string }): Promise<CourseCertificate> {
    const [row] = await db
      .insert(courseCertificates)
      .values(entry)
      .onConflictDoNothing({ target: [courseCertificates.userId, courseCertificates.courseId] })
      .returning();
    if (row) return row;
    const [existing] = await db
      .select()
      .from(courseCertificates)
      .where(and(eq(courseCertificates.userId, entry.userId), eq(courseCertificates.courseId, entry.courseId)));
    return existing;
  }

  async createCourseWithLessons(course: InsertCourse, lessons: Omit<InsertCourseLesson, "courseId">[]): Promise<Course> {
    return db.transaction(async (tx) => {
      const [c] = await tx.insert(courses).values(course).returning();
      if (lessons.length > 0) {
        await tx.insert(courseLessons).values(lessons.map((l) => ({ ...l, courseId: c.id })));
      }
      return c;
    });
  }
}

export const storage = new DatabaseStorage();
