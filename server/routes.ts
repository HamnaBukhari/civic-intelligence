import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import OpenAI from "openai";
import { fetchFederalSpending, fetchSamOpportunities, fetchContractAwards, getCacheTimestamp } from "./live-data";
import multer from "multer";
import { scrapeGranicusMeetings, scrapeCountyBids } from "./county-scraper";
import bcrypt from "bcrypt";
import crypto from "crypto";
import {
  loginSchema,
  insertPublicCommentSchema,
  insertDecisionSchema,
  insertCivicEventSchema,
  insertMeetingSummarySchema,
  insertPollSchema,
  updatePollSchema,
  insertFeedPostSchema,
  insertFeedCommentSchema,
  reactionSchema,
} from "@shared/schema";
import { z } from "zod";
import { sendMail } from "./mailer";
import { registerChatRoutes } from "./replit_integrations/chat";
import { registerMeetingRecorderRoutes } from "./meeting-recorder";
import { registerJobPrepRoutes } from "./job-prep";
import { registerCourseRoutes } from "./courses";
import { registerGoogleAuth, isGoogleAuthConfigured } from "./google-auth";
import { createRequireAdmin, requireAuth } from "./auth-guards";
import { validatePollVote } from "./poll-rules";
import { AI_BUDGETS, consumeAiBudget, type AiBudgetScope } from "./ai-usage";
import {
  fetchUpcomingCalendarEvents,
  fetchCalendarEventById,
  CalendarNotConnectedError,
  buildCalendarAuthUrl,
  exchangeCalendarCode,
  deleteCalendarConnection,
  getCalendarConnectionStatus,
  isCalendarOAuthConfigured,
  listCalendars,
  setSelectedCalendar,
  CALENDAR_CALLBACK_PATH,
} from "./google-calendar";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

function sanitizeForPrompt(text: string): string {
  if (!text) return "";
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/```/g, "")
    .replace(/\b(SYSTEM|INSTRUCTION|IGNORE PREVIOUS|DISREGARD|YOU ARE NOW|ACT AS|PRETEND)\b/gi, "[filtered]")
    .trim()
    .slice(0, 500);
}

const ADMIN_EMAIL = "admin@ovai.com";

const requireAdmin = createRequireAdmin((userId) => storage.getUser(userId));

async function takeAiBudget(req: Request, res: Response, scope: AiBudgetScope): Promise<boolean> {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return false;
  }
  const result = await consumeAiBudget(userId, scope, AI_BUDGETS[scope]);
  if (!result.allowed) {
    res.status(result.status).json({ error: result.error });
    return false;
  }
  return true;
}

async function seedAdminUser() {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    // Public/read-only routes remain available. Admin bootstrap is disabled
    // until the operator configures the secret; no default is ever used.
    console.error("Admin bootstrap skipped: ADMIN_PASSWORD is not configured");
    return;
  }

  const existingAdmin = await storage.getUserByEmail(ADMIN_EMAIL);
  const hashedPassword = await bcrypt.hash(adminPassword, 10);
  if (!existingAdmin) {
    const trialEnd = new Date();
    trialEnd.setFullYear(trialEnd.getFullYear() + 100);
    await storage.createUser({
      username: "admin",
      email: ADMIN_EMAIL,
      password: hashedPassword,
      role: "admin",
      trialStart: new Date(),
      trialEnd,
      subscriptionStatus: "active",
      stripeCustomerId: null,
      subscriptionId: null,
    });
    console.log("Admin user created: admin@ovai.com");
  } else {
    const passwordMatch = existingAdmin.password
      ? await bcrypt.compare(adminPassword, existingAdmin.password)
      : false;
    if (!passwordMatch) {
      await storage.updateUser(existingAdmin.id, { password: hashedPassword });
      console.log("Admin password updated");
    }
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Track "last seen" for logged-in users (throttled to once per 5 minutes per user).
  const lastSeenTouched = new Map<string, number>();
  app.use((req, _res, next) => {
    const userId = req.session?.userId;
    if (userId && req.path.startsWith("/api")) {
      const now = Date.now();
      const last = lastSeenTouched.get(userId) ?? 0;
      if (now - last > 5 * 60 * 1000) {
        lastSeenTouched.set(userId, now);
        if (lastSeenTouched.size > 5000) lastSeenTouched.clear();
        storage.touchLastSeen(userId);
      }
    }
    next();
  });

  await seedAdminUser();
  registerChatRoutes(app);
  registerGoogleAuth(app);
  registerMeetingRecorderRoutes(app, requireAuth, requireAdmin, sanitizeForPrompt);
  registerJobPrepRoutes(app, requireAuth, sanitizeForPrompt);
  registerCourseRoutes(app, requireAuth, requireAdmin);

  app.get("/api/auth/providers", (_req, res) => {
    res.json({ google: isGoogleAuthConfigured() });
  });

  app.post("/api/auth/signup", (_req, res) => {
    res.status(403).json({ error: "Public sign-up is disabled. Please sign up with Google." });
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.errors[0].message });
      }
      const { email, password } = parsed.data;

      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      if (!user.password) {
        return res.status(401).json({ error: "This account uses Sign in with Google. Please continue with Google." });
      }

      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      if (user.role !== "admin") {
        return res.status(403).json({ error: "Password sign-in is for administrators only. Please continue with Google." });
      }

      const { password: _, ...safeUser } = user;
      req.session.regenerate((regenErr) => {
        if (regenErr) {
          console.error("Login session error:", regenErr);
          return res.status(500).json({ error: "Failed to log in" });
        }
        req.session.userId = user.id;
        req.session.save((saveErr) => {
          if (saveErr) {
            console.error("Login session error:", saveErr);
            return res.status(500).json({ error: "Failed to log in" });
          }
          res.json({ user: safeUser });
        });
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Failed to log in" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Failed to log out" });
      }
      res.clearCookie("connect.sid");
      res.json({ success: true });
    });
  });

  app.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email || typeof email !== "string") {
        return res.status(400).json({ error: "Email is required" });
      }

      const user = await storage.getUserByEmail(email);
      if (user) {
        const token = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
        await storage.createPasswordResetToken(user.id, token, expiresAt);

        const baseUrl = `${req.protocol}://${req.get("host")}`;
        const resetLink = `${baseUrl}/reset-password?token=${token}`;

        await sendMail({
          to: email,
          subject: "Reset your GadsdenOne AI password",
          text: `You requested a password reset. Click the link below to set a new password:\n\n${resetLink}\n\nThis link expires in 1 hour. If you didn't request this, you can safely ignore this email.`,
        });
      }

      res.json({ message: "If an account with that email exists, we've sent a password reset link." });
    } catch (error) {
      console.error("Forgot password error:", error);
      res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  });

  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const { token, password } = req.body;
      if (!token || typeof token !== "string") {
        return res.status(400).json({ error: "Reset token is required" });
      }
      if (!password || typeof password !== "string" || password.length < 7) {
        return res.status(400).json({ error: "Password must be more than 6 characters" });
      }

      const resetToken = await storage.getValidResetToken(token);
      if (!resetToken) {
        return res.status(400).json({ error: "This reset link is invalid or has expired. Please request a new one." });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      await storage.updateUser(resetToken.userId, { password: hashedPassword });
      await storage.markResetTokenUsed(resetToken.id);

      res.json({ message: "Your password has been reset successfully." });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  });

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }
    const { password: _, ...safeUser } = user;
    res.json({ user: safeUser });
  });

  app.get("/api/admin/users", requireAdmin, async (_req, res) => {
    try {
      const allUsers = await storage.getAllUsers();
      const safeUsers = allUsers.map(({ password: _, ...user }) => user);
      res.json(safeUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.get("/api/admin/activity", requireAdmin, async (req, res) => {
    try {
      const userId = typeof req.query.userId === "string" && req.query.userId ? req.query.userId : undefined;
      const entries = await storage.getActivityLog(userId, 200);
      res.json(entries);
    } catch (error) {
      console.error("Error fetching activity log:", error);
      res.status(500).json({ error: "Failed to fetch activity" });
    }
  });

  app.patch("/api/admin/users/:id/role", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const parsed = z.object({ role: z.enum(["user", "admin"]) }).safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Role must be 'user' or 'admin'" });
      }
      if (id === req.session.userId) {
        return res.status(400).json({ error: "You cannot change your own role" });
      }
      const target = await storage.getUser(id);
      if (!target) return res.status(404).json({ error: "User not found" });
      if (target.email === ADMIN_EMAIL) {
        return res.status(400).json({ error: "The primary admin account cannot be modified" });
      }
      const updated = await storage.updateUser(id, { role: parsed.data.role });
      const { password: _, ...safe } = updated!;
      res.json(safe);
    } catch (error) {
      console.error("Error updating user role:", error);
      res.status(500).json({ error: "Failed to update role" });
    }
  });

  app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      if (id === req.session.userId) {
        return res.status(400).json({ error: "You cannot delete your own account" });
      }
      const target = await storage.getUser(id);
      if (!target) return res.status(404).json({ error: "User not found" });
      if (target.email === ADMIN_EMAIL) {
        return res.status(400).json({ error: "The primary admin account cannot be deleted" });
      }
      await storage.deleteUser(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ error: "Failed to delete user" });
    }
  });

  app.post("/api/admin/purge-users", requireAdmin, async (req, res) => {
    try {
      const meId = String(req.session.userId);
      const deleted = await storage.purgeUsersExcept(meId);
      res.json({ success: true, deleted });
    } catch (error) {
      console.error("Error purging users:", error);
      res.status(500).json({ error: "Failed to purge users" });
    }
  });

  const idParam = (raw: string) => {
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
  };

  app.post("/api/admin/decisions", requireAdmin, async (req, res) => {
    try {
      const parsed = insertDecisionSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
      const d = await storage.createDecision(parsed.data);
      res.json(d);
    } catch (error) {
      console.error("Error creating decision:", error);
      res.status(500).json({ error: "Failed to create decision" });
    }
  });

  app.patch("/api/admin/decisions/:id", requireAdmin, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const parsed = insertDecisionSchema.partial().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
      const d = await storage.updateDecision(id, parsed.data);
      if (!d) return res.status(404).json({ error: "Decision not found" });
      res.json(d);
    } catch (error) {
      console.error("Error updating decision:", error);
      res.status(500).json({ error: "Failed to update decision" });
    }
  });

  app.delete("/api/admin/decisions/:id", requireAdmin, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const ok = await storage.deleteDecision(id);
      if (!ok) return res.status(404).json({ error: "Decision not found" });
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting decision:", error);
      res.status(500).json({ error: "Failed to delete decision" });
    }
  });

  app.post("/api/admin/events", requireAdmin, async (req, res) => {
    try {
      const parsed = insertCivicEventSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
      const e = await storage.createCivicEvent(parsed.data);
      res.json(e);
    } catch (error) {
      console.error("Error creating event:", error);
      res.status(500).json({ error: "Failed to create event" });
    }
  });

  app.patch("/api/admin/events/:id", requireAdmin, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const parsed = insertCivicEventSchema.partial().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
      const e = await storage.updateCivicEvent(id, parsed.data);
      if (!e) return res.status(404).json({ error: "Event not found" });
      res.json(e);
    } catch (error) {
      console.error("Error updating event:", error);
      res.status(500).json({ error: "Failed to update event" });
    }
  });

  app.delete("/api/admin/events/:id", requireAdmin, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const ok = await storage.deleteCivicEvent(id);
      if (!ok) return res.status(404).json({ error: "Event not found" });
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting event:", error);
      res.status(500).json({ error: "Failed to delete event" });
    }
  });

  // ---- Google Calendar sync (admin) ----

  const calendarRedirectUri = (req: Request) => {
    const proto = (req.get("x-forwarded-proto") || req.protocol || "https").split(",")[0];
    return `${proto}://${req.get("host")}${CALENDAR_CALLBACK_PATH}`;
  };

  app.get("/api/admin/calendar/connect", requireAdmin, (req, res) => {
    if (!isCalendarOAuthConfigured()) {
      return res.redirect("/admin/calendar?error=not_configured");
    }
    const state = crypto.randomBytes(24).toString("hex");
    req.session.calendarOAuthState = state;
    req.session.save((err) => {
      if (err) {
        console.error("Calendar connect: session save error:", err);
        return res.redirect("/admin/calendar?error=exchange");
      }
      res.redirect(buildCalendarAuthUrl(calendarRedirectUri(req), state));
    });
  });

  app.get(CALENDAR_CALLBACK_PATH, async (req, res) => {
    try {
      if (!req.session.userId) return res.redirect("/admin/login");
      const user = await storage.getUser(req.session.userId);
      if (!user || user.role !== "admin") return res.redirect("/dashboard");

      const expectedState = req.session.calendarOAuthState;
      delete req.session.calendarOAuthState;
      const state = String(req.query.state || "");
      const code = String(req.query.code || "");
      if (!expectedState || !state || state !== expectedState) {
        return res.redirect("/admin/calendar?error=state");
      }
      if (!code) {
        return res.redirect("/admin/calendar?error=denied");
      }
      await exchangeCalendarCode(code, calendarRedirectUri(req));
      res.redirect("/admin/calendar?connected=1");
    } catch (error) {
      console.error("Calendar OAuth callback error:", error);
      res.redirect("/admin/calendar?error=exchange");
    }
  });

  app.post("/api/admin/calendar/disconnect", requireAdmin, async (_req, res) => {
    try {
      await deleteCalendarConnection();
      res.json({ success: true });
    } catch (error) {
      console.error("Error disconnecting calendar:", error);
      res.status(500).json({ error: "Failed to disconnect" });
    }
  });

  app.get("/api/admin/calendar/calendars", requireAdmin, async (_req, res) => {
    try {
      const status = await getCalendarConnectionStatus();
      if (!status.connected) return res.json({ calendars: [], selected: "primary" });
      const calendars = await listCalendars();
      res.json({ calendars, selected: status.calendarId });
    } catch (error) {
      if (error instanceof CalendarNotConnectedError) {
        return res.json({ calendars: [], selected: "primary" });
      }
      console.error("Error listing calendars:", error);
      res.status(502).json({ error: "Could not list Google calendars" });
    }
  });

  app.post("/api/admin/calendar/select", requireAdmin, async (req, res) => {
    const parsed = z.object({ calendarId: z.string().min(1).max(512) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "calendarId is required" });
    try {
      await setSelectedCalendar(parsed.data.calendarId);
      res.json({ success: true });
    } catch (error) {
      if (error instanceof CalendarNotConnectedError) {
        return res.status(409).json({ error: "Google Calendar is not connected" });
      }
      console.error("Error selecting calendar:", error);
      res.status(500).json({ error: "Failed to select calendar" });
    }
  });

  // Refresh published civic_events from Google: update changed fields,
  // unpublish events that were deleted/cancelled in Google.
  async function syncPublishedEvents(googleEvents: Awaited<ReturnType<typeof fetchUpcomingCalendarEvents>>) {
    const synced = await storage.getCalendarSyncedEvents();
    if (synced.length === 0) return { synced, updated: 0, removed: 0 };
    const civic = await storage.getCivicEventsByIds(synced.map((s) => s.civicEventId));
    const civicById = new Map(civic.map((c) => [c.id, c]));
    const googleById = new Map(googleEvents.map((g) => [g.googleEventId, g]));
    let updated = 0;
    let removed = 0;

    for (const row of synced) {
      const civicEvent = civicById.get(row.civicEventId);
      if (!civicEvent) continue;
      let g = googleById.get(row.googleEventId);
      if (!g) {
        // Not in the upcoming window — could be past, moved, or deleted. Check directly.
        const fetched = await fetchCalendarEventById(row.googleEventId);
        if (fetched === null) {
          // Deleted or cancelled in Google → remove from the public calendar.
          await storage.unpublishCalendarEvent(row.googleEventId);
          removed += 1;
          continue;
        }
        g = fetched;
      }
      const changes: Record<string, string | null> = {};
      if (g.title !== civicEvent.title) changes.title = g.title;
      if (g.date !== civicEvent.date) changes.date = g.date;
      if (g.time !== civicEvent.time) changes.time = g.time;
      if (g.location !== civicEvent.location) changes.location = g.location;
      if (g.description !== civicEvent.description) changes.description = g.description;
      if (Object.keys(changes).length > 0) {
        await storage.updateCivicEvent(civicEvent.id, changes);
        updated += 1;
      }
    }
    return { synced: await storage.getCalendarSyncedEvents(), updated, removed };
  }

  app.get("/api/admin/calendar/events", requireAdmin, async (_req, res) => {
    try {
      const status = await getCalendarConnectionStatus();
      if (!status.connected) {
        return res.json({ ...status, events: [] });
      }
      const googleEvents = await fetchUpcomingCalendarEvents();
      const { synced, updated, removed } = await syncPublishedEvents(googleEvents);
      const syncedIds = new Set(synced.map((s) => s.googleEventId));
      res.json({
        ...status,
        syncUpdated: updated,
        syncRemoved: removed,
        events: googleEvents.map((e) => ({ ...e, published: syncedIds.has(e.googleEventId) })),
      });
    } catch (error: any) {
      if (error instanceof CalendarNotConnectedError) {
        return res.json({ configured: isCalendarOAuthConfigured(), connected: false, email: null, calendarId: "primary", events: [] });
      }
      console.error("Error fetching calendar events:", error);
      console.error("Google Calendar request failed:", error);
      res.status(502).json({ error: "Could not fetch Google Calendar events" });
    }
  });

  const publishCalendarSchema = z.object({
    eventId: z.string().min(1).max(1024),
    type: z.enum(["commission", "planning", "workshop", "town_hall", "deadline"]),
  });

  app.post("/api/admin/calendar/publish", requireAdmin, async (req, res) => {
    try {
      const parsed = publishCalendarSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
      const { eventId, type } = parsed.data;

      const synced = await storage.getCalendarSyncedEvents();
      if (synced.some((s) => s.googleEventId === eventId)) {
        return res.status(409).json({ error: "This event is already published" });
      }

      const gEvent = await fetchCalendarEventById(eventId);
      if (!gEvent) return res.status(404).json({ error: "Event not found on Google Calendar" });

      const civicEvent = await storage.publishCalendarEvent(eventId, {
        title: gEvent.title,
        date: gEvent.date,
        time: gEvent.time,
        location: gEvent.location,
        type,
        description: gEvent.description,
        body: null,
        agendaUrl: null,
        reminderNote: null,
      });
      res.json(civicEvent);
    } catch (error: any) {
      if (error instanceof CalendarNotConnectedError) {
        return res.status(409).json({ error: "Google Calendar is not connected" });
      }
      if (error?.code === "23505") {
        return res.status(409).json({ error: "This event is already published" });
      }
      console.error("Error publishing calendar event:", error);
      res.status(500).json({ error: "Failed to publish event" });
    }
  });

  app.delete("/api/admin/calendar/publish/:googleEventId", requireAdmin, async (req, res) => {
    try {
      const googleEventId = String(req.params.googleEventId);
      const ok = await storage.unpublishCalendarEvent(googleEventId);
      if (!ok) return res.status(404).json({ error: "Published event not found" });
      res.json({ success: true });
    } catch (error) {
      console.error("Error unpublishing calendar event:", error);
      res.status(500).json({ error: "Failed to unpublish event" });
    }
  });

  app.patch("/api/admin/meeting-summaries/:id", requireAdmin, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const parsed = insertMeetingSummarySchema.partial().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
      const s = await storage.updateMeetingSummary(id, parsed.data);
      if (!s) return res.status(404).json({ error: "Summary not found" });
      res.json(s);
    } catch (error) {
      console.error("Error updating meeting summary:", error);
      res.status(500).json({ error: "Failed to update summary" });
    }
  });

  app.delete("/api/admin/meeting-summaries/:id", requireAdmin, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const ok = await storage.deleteMeetingSummary(id);
      if (!ok) return res.status(404).json({ error: "Summary not found" });
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting meeting summary:", error);
      res.status(500).json({ error: "Failed to delete summary" });
    }
  });

  app.delete("/api/admin/public-comments/:id", requireAdmin, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const ok = await storage.deletePublicComment(id);
      if (!ok) return res.status(404).json({ error: "Comment not found" });
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting comment:", error);
      res.status(500).json({ error: "Failed to delete comment" });
    }
  });

  app.delete("/api/admin/voting-records/:id", requireAdmin, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const ok = await storage.deleteVotingRecord(id);
      if (!ok) return res.status(404).json({ error: "Voting record not found" });
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting voting record:", error);
      res.status(500).json({ error: "Failed to delete voting record" });
    }
  });

  app.get("/api/meeting-summaries", async (_req, res) => {
    try {
      const summaries = await storage.getAllMeetingSummaries();
      res.json(summaries);
    } catch (error) {
      console.error("Error fetching meeting summaries:", error);
      res.status(500).json({ error: "Failed to fetch meeting summaries" });
    }
  });

  const commentSubmissions = new Map<string, { count: number; resetAt: number }>();
  const COMMENT_LIMIT = 5;
  const COMMENT_WINDOW_MS = 10 * 60 * 1000;

  app.post("/api/public-comments", requireAuth, async (req, res) => {
    try {
      const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || "unknown";
      const now = Date.now();
      const entry = commentSubmissions.get(ip);
      if (entry && now < entry.resetAt) {
        if (entry.count >= COMMENT_LIMIT) {
          return res.status(429).json({ error: "Too many comments submitted. Please try again later." });
        }
        entry.count++;
      } else {
        commentSubmissions.set(ip, { count: 1, resetAt: now + COMMENT_WINDOW_MS });
      }
      if (commentSubmissions.size > 5000) {
        Array.from(commentSubmissions.entries()).forEach(([k, v]) => {
          if (now >= v.resetAt) commentSubmissions.delete(k);
        });
      }

      const parsed = insertPublicCommentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.errors[0].message });
      }
      const comment = await storage.createPublicComment({ ...parsed.data, userId: req.session.userId ?? null });
      storage.logActivity({ userId: req.session.userId!, action: "public_comment", detail: parsed.data.topic });
      res.json({ id: comment.id, message: "Thank you! Your comment has been recorded." });
    } catch (error) {
      console.error("Error creating public comment:", error);
      res.status(500).json({ error: "Failed to submit comment" });
    }
  });

  app.get("/api/admin/public-comments", requireAdmin, async (_req, res) => {
    try {
      const comments = await storage.getAllPublicComments();
      res.json(comments);
    } catch (error) {
      console.error("Error fetching public comments:", error);
      res.status(500).json({ error: "Failed to fetch comments" });
    }
  });

  app.get("/api/admin/polls", requireAdmin, async (_req, res) => {
    try {
      const results = await storage.getPollsWithResults();
      res.json(results);
    } catch (error) {
      console.error("Error fetching polls:", error);
      res.status(500).json({ error: "Failed to fetch polls" });
    }
  });

  app.post("/api/admin/polls", requireAdmin, async (req, res) => {
    try {
      const parsed = insertPollSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.errors[0].message });
      }
      const poll = await storage.createPoll(parsed.data, req.session.userId!);
      res.json(poll);
    } catch (error) {
      console.error("Error creating poll:", error);
      res.status(500).json({ error: "Failed to create poll" });
    }
  });

  app.patch("/api/admin/polls/:id", requireAdmin, async (req, res) => {
    try {
      const id = Number(String(req.params.id));
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid poll id" });
      }
      const parsed = updatePollSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.errors[0].message });
      }
      if (parsed.data.options !== undefined) {
        const existing = await storage.getPoll(id);
        if (!existing) return res.status(404).json({ error: "Poll not found" });
        const voteCount = await storage.countPollVotes(id);
        if (voteCount > 0) {
          const same =
            existing.options.length === parsed.data.options.length &&
            existing.options.every((o, i) => o === parsed.data.options![i]);
          if (!same) {
            return res.status(409).json({
              error:
                "This poll already has votes, so its options can no longer be changed. Delete the poll to start over.",
            });
          }
        }
      }
      const updated = await storage.updatePoll(id, parsed.data);
      if (!updated) return res.status(404).json({ error: "Poll not found" });
      res.json(updated);
    } catch (error) {
      console.error("Error updating poll:", error);
      res.status(500).json({ error: "Failed to update poll" });
    }
  });

  app.delete("/api/admin/polls/:id", requireAdmin, async (req, res) => {
    try {
      const id = Number(String(req.params.id));
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid poll id" });
      }
      const ok = await storage.deletePoll(id);
      if (!ok) return res.status(404).json({ error: "Poll not found" });
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting poll:", error);
      res.status(500).json({ error: "Failed to delete poll" });
    }
  });

  app.get("/api/polls", requireAuth, async (req, res) => {
    try {
      const polls = await storage.getPollsForUser(req.session.userId!);
      res.json(polls);
    } catch (error) {
      console.error("Error fetching polls:", error);
      res.status(500).json({ error: "Failed to fetch polls" });
    }
  });

  app.post("/api/polls/:id/vote", requireAuth, async (req, res) => {
    try {
      const id = Number(String(req.params.id));
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid poll id" });
      }
      const parsed = z.object({ optionIndex: z.number().int().min(0) }).safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "A valid option must be selected" });
      }
      const poll = await storage.getPoll(id);
      if (!poll) return res.status(404).json({ error: "Poll not found" });
      const voteValidation = validatePollVote(poll, parsed.data.optionIndex);
      if (!voteValidation.ok) {
        return res.status(voteValidation.status).json({ error: voteValidation.error });
      }
      const existing = await storage.getUserVote(id, req.session.userId!);
      if (existing) {
        return res.status(409).json({ error: "You have already voted on this poll" });
      }
      try {
        const vote = await storage.castVote(id, req.session.userId!, parsed.data.optionIndex);
        if (!vote) {
          return res
            .status(409)
            .json({ error: "This poll is closed and no longer accepting votes" });
        }
      } catch (err: any) {
        if (err?.code === "23505") {
          return res.status(409).json({ error: "You have already voted on this poll" });
        }
        throw err;
      }
      storage.logActivity({ userId: req.session.userId!, action: "poll_vote", detail: poll.question.slice(0, 120) });
      const [updated] = (await storage.getPollsForUser(req.session.userId!)).filter((p) => p.id === id);
      res.json(updated);
    } catch (error) {
      console.error("Error casting vote:", error);
      res.status(500).json({ error: "Failed to record your vote" });
    }
  });

  app.get("/api/feed", requireAuth, async (req, res) => {
    try {
      const rawCursor = Number(req.query.cursor);
      const cursor = Number.isInteger(rawCursor) && rawCursor > 0 ? rawCursor : undefined;
      const rawLimit = Number(req.query.limit);
      const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 20;
      const posts = await storage.getApprovedFeedPostsWithMeta(req.session.userId!, cursor, limit);
      const nextCursor = posts.length === limit ? posts[posts.length - 1].id : null;
      res.json({ posts, nextCursor });
    } catch (error) {
      console.error("Error fetching feed:", error);
      res.status(500).json({ error: "Failed to fetch the community feed" });
    }
  });

  app.post("/api/feed", requireAuth, async (req, res) => {
    try {
      const parsed = insertFeedPostSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.errors[0].message });
      }

      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const authorName =
        [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
        user.username;

      const content = parsed.data.content.trim();
      if (!(await takeAiBudget(req, res, "tool"))) return;

      let status = "pending";
      let aiReason: string | null = null;
      try {
        const completion = await openai.chat.completions.create({
          model: "gpt-5.2",
          max_completion_tokens: 300,
          messages: [
            {
              role: "system",
              content: `You moderate a community news feed for a Gadsden County, Florida civic platform. Every user here is a Gadsden County resident, so assume any local-government or community topic is about Gadsden County UNLESS the post clearly names a different place.

GIVE THE BENEFIT OF THE DOUBT. Approve posts about local government and community life even when they don't explicitly say "Gadsden County" — for example: county commissioners, commission votes, salaries or raises, the county budget, taxes, meetings, ordinances, schools, roads, utilities, permits, local businesses, events, elections, public services, or general local news and community discussion. If a reasonable person could read the post as being about local Gadsden County affairs, approve it.

Only REJECT a post if it is one of these:
- It clearly refers to a DIFFERENT city, county, state, or country (not Gadsden County, FL).
- It is spam or advertising (crypto, "buy now", promo links, unrelated products).
- It is hate speech, harassment, threats, or explicit/sexual content.
- It is pure gibberish or has no civic/community relevance at all.

When unsure, lean toward APPROVE.
Return ONLY valid JSON: {"related": true|false, "reason": "one short sentence explaining the decision"}.`,
            },
            {
              role: "user",
              content: `Community post to review:\n\n"""${sanitizeForPrompt(content)}"""`,
            },
          ],
        });
        const raw = completion.choices[0]?.message?.content || "";
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const verdict = JSON.parse(jsonMatch[0]) as { related?: boolean; reason?: string };
          aiReason = String(verdict.reason || "").slice(0, 300) || null;
          status = verdict.related === true ? "approved" : "rejected";
        }
      } catch (err) {
        console.error("Feed AI validation failed, holding for manual review:", err);
        status = "pending";
        aiReason = "Automatic review was unavailable; awaiting admin approval.";
      }

      const post = await storage.createFeedPost({
        userId: user.id,
        authorName,
        content,
        status,
        aiReason,
      });
      storage.logActivity({ userId: user.id, action: "feed_post", detail: content.slice(0, 120) });
      res.json(post);
    } catch (error) {
      console.error("Error creating feed post:", error);
      res.status(500).json({ error: "Failed to publish your post" });
    }
  });

  app.get("/api/feed/:id/comments", requireAuth, async (req, res) => {
    try {
      const id = Number(String(req.params.id));
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid post id" });
      }
      const post = await storage.getFeedPost(id);
      if (!post || post.status !== "approved") {
        return res.status(404).json({ error: "Post not found" });
      }
      const comments = await storage.getFeedComments(id);
      res.json(comments);
    } catch (error) {
      console.error("Error fetching comments:", error);
      res.status(500).json({ error: "Failed to fetch comments" });
    }
  });

  app.post("/api/feed/:id/comments", requireAuth, async (req, res) => {
    try {
      const id = Number(String(req.params.id));
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid post id" });
      }
      const parsed = insertFeedCommentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.errors[0].message });
      }
      const post = await storage.getFeedPost(id);
      if (!post || post.status !== "approved") {
        return res.status(404).json({ error: "Post not found" });
      }
      const user = await storage.getUser(req.session.userId!);
      if (!user) return res.status(401).json({ error: "Authentication required" });
      const authorName =
        [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || user.username;

      const comment = await storage.createFeedComment({
        postId: id,
        userId: user.id,
        authorName,
        content: parsed.data.content.trim(),
      });
      storage.logActivity({ userId: user.id, action: "feed_comment", detail: parsed.data.content.trim().slice(0, 120) });
      res.json(comment);
    } catch (error) {
      console.error("Error creating comment:", error);
      res.status(500).json({ error: "Failed to post your comment" });
    }
  });

  app.post("/api/feed/:id/react", requireAuth, async (req, res) => {
    try {
      const id = Number(String(req.params.id));
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid post id" });
      }
      const parsed = reactionSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid reaction" });
      }
      const post = await storage.getFeedPost(id);
      if (!post || post.status !== "approved") {
        return res.status(404).json({ error: "Post not found" });
      }
      await storage.toggleFeedReaction(id, req.session.userId!, parsed.data.type);
      res.json({ success: true });
    } catch (error) {
      console.error("Error reacting to post:", error);
      res.status(500).json({ error: "Failed to save your reaction" });
    }
  });

  app.get("/api/admin/feed-posts", requireAdmin, async (_req, res) => {
    try {
      const posts = await storage.getFeedPostsForReview();
      res.json(posts);
    } catch (error) {
      console.error("Error fetching feed posts for review:", error);
      res.status(500).json({ error: "Failed to fetch pending posts" });
    }
  });

  app.patch("/api/admin/feed-posts/:id/approve", requireAdmin, async (req, res) => {
    try {
      const id = Number(String(req.params.id));
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid post id" });
      }
      const updated = await storage.updateFeedPostStatus(id, "approved");
      if (!updated) return res.status(404).json({ error: "Post not found" });
      res.json(updated);
    } catch (error) {
      console.error("Error approving feed post:", error);
      res.status(500).json({ error: "Failed to approve post" });
    }
  });

  app.delete("/api/admin/feed-posts/:id", requireAdmin, async (req, res) => {
    try {
      const id = Number(String(req.params.id));
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid post id" });
      }
      const ok = await storage.deleteFeedPost(id);
      if (!ok) return res.status(404).json({ error: "Post not found" });
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting feed post:", error);
      res.status(500).json({ error: "Failed to delete post" });
    }
  });

  app.get("/api/admin/deflection-stats", requireAdmin, async (_req, res) => {
    try {
      const stats = await storage.getResearchQueryStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching deflection stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  app.post("/api/admin/comments-summary", requireAdmin, async (req, res) => {
    try {
      const { topic } = req.body;
      const allComments = await storage.getAllPublicComments();
      const comments = topic
        ? allComments.filter((c) => c.topic === topic)
        : allComments;

      if (comments.length === 0) {
        return res.status(404).json({ error: "No comments found for this topic" });
      }
      if (!(await takeAiBudget(req, res, "admin"))) return;

      const commentList = comments
        .slice(0, 100)
        .map(
          (c) =>
            `- [${c.position.toUpperCase()}] on "${sanitizeForPrompt(c.topic)}": ${sanitizeForPrompt(c.comment)}`
        )
        .join("\n");

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `You summarize citizen feedback for Gadsden County, Florida commissioners before votes. Be strictly neutral and factual.

RULES:
- Under 300 words. Plain language.
- Only summarize what citizens actually wrote. Never invent opinions or numbers.
- Group similar concerns together.

FORMAT:
1. THE NUMBERS — How many comments, and the split of support / oppose / neutral.
2. MAIN THEMES — The 3-5 most common points citizens raised (bullet points, note if from supporters or opponents).
3. NOTABLE CONCERNS — Any specific, actionable requests or warnings citizens mentioned.
4. BOTTOM LINE — 1-2 neutral sentences on the overall mood.`,
          },
          {
            role: "user",
            content: `Summarize these ${comments.length} citizen comments${topic ? ` about "${sanitizeForPrompt(topic)}"` : ""}:\n\n${commentList}`,
          },
        ],
        stream: true,
        max_completion_tokens: 1024,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error summarizing comments:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Summarization failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Summarization failed" });
      }
    }
  });

  app.get("/api/decisions", async (_req, res) => {
    try {
      const decisions = await storage.getAllDecisions();
      res.json(decisions);
    } catch (error) {
      console.error("Error fetching decisions:", error);
      res.status(500).json({ error: "Failed to fetch decisions" });
    }
  });

  app.get("/api/resources", async (_req, res) => {
    try {
      const resources = await storage.getAllResources();
      res.json(resources);
    } catch (error) {
      console.error("Error fetching resources:", error);
      res.status(500).json({ error: "Failed to fetch resources" });
    }
  });

  app.get("/api/budget-data", async (_req, res) => {
    try {
      const data = await storage.getAllBudgetData();
      res.json(data);
    } catch (error) {
      console.error("Error fetching budget data:", error);
      res.status(500).json({ error: "Failed to fetch budget data" });
    }
  });

  app.get("/api/business-guides", async (_req, res) => {
    try {
      const guides = await storage.getAllBusinessGuides();
      res.json(guides);
    } catch (error) {
      console.error("Error fetching business guides:", error);
      res.status(500).json({ error: "Failed to fetch business guides" });
    }
  });

  app.post("/api/research", requireAuth, async (req, res) => {
    try {
      const { query } = req.body;
      if (!query) {
        return res.status(400).json({ error: "Query is required" });
      }
      if (!(await takeAiBudget(req, res, "research"))) return;

      storage.createResearchQuery({ question: String(query).slice(0, 500), userId: req.session.userId ?? null }).catch((err) => {
        console.error("Failed to log research query:", err);
      });
      storage.logActivity({ userId: req.session.userId!, action: "research", detail: String(query).slice(0, 200) });

      const [decisions, events, meetings, contracts] = await Promise.all([
        storage.getAllDecisions().catch(() => []),
        storage.getAllCivicEvents().catch(() => []),
        scrapeGranicusMeetings().catch(() => ({ recentMeetings: [], upcomingMeetings: [] })),
        storage.getAllContractAwards().catch(() => []),
      ]);

      const upcomingMeetings = meetings.upcomingMeetings?.slice(0, 10) || [];
      const recentMeetings = meetings.recentMeetings?.slice(0, 5) || [];
      const recentDecisions = decisions.slice(0, 10);
      const upcomingEvents = events.filter((e: any) => new Date(e.date) >= new Date()).slice(0, 10);
      const recentContracts = contracts.slice(0, 5);

      const liveDataContext = `
LIVE COUNTY DATA (use this to answer questions — do NOT ask the user to look it up):

UPCOMING MEETINGS:
${upcomingMeetings.length > 0 ? upcomingMeetings.map((m: any) => `- ${sanitizeForPrompt(m.name || m.title)} | ${sanitizeForPrompt(m.date)} | ${sanitizeForPrompt(m.body || "")}`).join("\n") : "No upcoming meetings found."}

RECENT MEETINGS:
${recentMeetings.length > 0 ? recentMeetings.map((m: any) => `- ${sanitizeForPrompt(m.name || m.title)} | ${sanitizeForPrompt(m.date)} | ${sanitizeForPrompt(m.body || "")}`).join("\n") : "None."}

RECENT DECISIONS:
${recentDecisions.length > 0 ? recentDecisions.map((d: any) => `- ${sanitizeForPrompt(d.title)} (${sanitizeForPrompt(d.type)}) | ${sanitizeForPrompt(d.date)} | ${sanitizeForPrompt(d.description?.slice(0, 100) || "")}`).join("\n") : "None."}

UPCOMING EVENTS:
${upcomingEvents.length > 0 ? upcomingEvents.map((e: any) => `- ${sanitizeForPrompt(e.title)} | ${sanitizeForPrompt(e.date)} | ${sanitizeForPrompt(e.location || "")}`).join("\n") : "None."}

RECENT CONTRACTS:
${recentContracts.length > 0 ? recentContracts.map((c: any) => `- ${sanitizeForPrompt(c.title)} | $${c.amount} | ${sanitizeForPrompt(c.vendor)}`).join("\n") : "None."}
`.trim();

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `You are a friendly civic helper for Gadsden County, Florida. Answer in SHORT, SIMPLE language that anyone can understand — even someone who struggles with reading.

RULES:
- Keep your answer under 250 words. Be brief but complete.
- Use short sentences and everyday words (5th-grade reading level).
- No jargon. Say "property tax" not "millage." Say "county leaders" not "Board of County Commissioners."
- Stay neutral. No political opinions.
- ALWAYS use the live county data provided below to answer. Do NOT tell the user to go look things up if you already have the answer in the data.
- If the data does not have what's needed, say so honestly and suggest where to find it.

ALWAYS INCLUDE (when relevant):
- Who decides this (which office, board, or department)
- Key dates or deadlines
- How it affects people's money or daily life

ANSWER FORMAT:
1. THE SHORT ANSWER — 2-3 sentences answering the question directly, using the live data.
2. WHY IT MATTERS — 1-2 sentences on how it affects the person, including any budget or tax impact.
3. WHAT YOU CAN DO — 2-3 simple, specific actions (e.g. "Call the county office at..." or "Go to the next meeting on...").

${liveDataContext}`
          },
          {
            role: "user",
            content: sanitizeForPrompt(query),
          },
        ],
        stream: true,
        max_completion_tokens: 1024,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error in research:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Research failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Research failed" });
      }
    }
  });

  app.post("/api/tools/email-template", requireAuth, async (req, res) => {
    try {
      const { topic, recipient } = req.body;
      if (!topic) {
        return res.status(400).json({ error: "Topic is required" });
      }
      if (!(await takeAiBudget(req, res, "tool"))) return;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `You are a professional email drafting assistant for citizens of Gadsden County, Florida. Generate a clear, respectful, and neutral email template.

Rules:
- Professional and polite tone
- Neutral, not partisan or emotional
- Include a clear subject line
- State the citizen's concern clearly
- Request specific information or action
- Thank the recipient for their service
- Keep it SHORT — under 150 words total
- Use simple, everyday words
- Format: Subject line, then the email body
- No fancy language or big words`
          },
          {
            role: "user",
            content: `Draft an email to ${sanitizeForPrompt(recipient)} about: ${sanitizeForPrompt(topic)}`,
          },
        ],
        stream: true,
        max_completion_tokens: 1024,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error generating email:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Generation failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Generation failed" });
      }
    }
  });

  app.post("/api/tools/public-comment", requireAuth, async (req, res) => {
    try {
      const { topic, position } = req.body;
      if (!topic) {
        return res.status(400).json({ error: "Topic is required" });
      }
      if (!(await takeAiBudget(req, res, "tool"))) return;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `You are a friendly helper for citizens speaking at Gadsden County, Florida meetings. Write a short public comment they can read aloud.

Rules:
- Keep it under 200 words (about 1 minute to read)
- Use simple, everyday words anyone can understand
- Be polite and respectful
- State the point clearly: what you want and why
- The citizen's position is: ${sanitizeForPrompt(position)}`
          },
          {
            role: "user",
            content: `Draft a public comment about: ${sanitizeForPrompt(topic)}`,
          },
        ],
        stream: true,
        max_completion_tokens: 1024,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error generating comment:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Generation failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Generation failed" });
      }
    }
  });

  app.get("/api/voting-records", async (_req, res) => {
    try {
      const records = await storage.getAllVotingRecords();
      res.json(records);
    } catch (error) {
      console.error("Error fetching voting records:", error);
      res.status(500).json({ error: "Failed to fetch voting records" });
    }
  });

  app.get("/api/civic-events", async (_req, res) => {
    try {
      const events = await storage.getAllCivicEvents();
      res.json(events);
    } catch (error) {
      console.error("Error fetching civic events:", error);
      res.status(500).json({ error: "Failed to fetch civic events" });
    }
  });

  app.get("/api/contract-awards", async (_req, res) => {
    try {
      const result = await fetchContractAwards();
      res.json(result.awards);
    } catch (error) {
      console.error("Error fetching contract awards:", error);
      res.status(500).json({ error: "Failed to fetch contract awards" });
    }
  });

  const minutesUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (file.mimetype === "application/pdf") cb(null, true);
      else cb(new Error("Only PDF files are accepted"));
    },
  });

  app.post("/api/admin/upload-minutes", requireAdmin, minutesUpload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No PDF file uploaded" });
      }

      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: new Uint8Array(req.file.buffer) });
      const parsed = await parser.getText();
      await parser.destroy();
      const text = (parsed.text || "").trim();
      if (text.length < 200) {
        return res.status(422).json({ error: "Could not extract readable text from this PDF. It may be a scanned image." });
      }
      if (!(await takeAiBudget(req, res, "admin"))) return;

      const completion = await openai.chat.completions.create({
        model: "gpt-5.2",
        max_completion_tokens: 4096,
        messages: [
          {
            role: "system",
            content: `You extract commissioner voting records from official Gadsden County, FL Board of County Commissioners meeting minutes. Return ONLY valid JSON with this exact shape:
{"meetingDate":"Month D, YYYY","records":[{"commissioner":"Full Name","district":"District N","issueTitle":"short title","issueDescription":"1-2 sentence factual description","vote":"yes|no|absent|abstain","category":"budget|zoning|services|infrastructure|contracts|other","meetingType":"Regular Meeting|Special Meeting|Workshop","result":"Passed N-N|Failed N-N|Unanimous"}]}
Rules:
- Only include votes explicitly recorded in the minutes. Never invent or infer votes.
- One record per commissioner per motion/vote.
- If a commissioner's individual vote is not stated but the motion passed unanimously with all present, record "yes" for each commissioner listed as present.
- If no votes can be reliably extracted, return {"meetingDate":"","records":[]}.
- Current commissioners: Eric Hinson (District 1), Alonzetta Simpkins (District 2), Shawn Wood (District 3), Brenda Holt (District 4), Ronterious Green (District 5). Minutes from earlier years may include different commissioners; use the names in the document.`,
          },
          { role: "user", content: text.slice(0, 60000) },
        ],
      });

      const raw = completion.choices[0]?.message?.content || "";
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return res.status(422).json({ error: "AI could not extract structured votes from this document" });
      }

      let extracted: { meetingDate: string; records: any[] };
      try {
        extracted = JSON.parse(jsonMatch[0]);
      } catch {
        return res.status(422).json({ error: "AI returned invalid data; please try again" });
      }

      if (!Array.isArray(extracted.records) || extracted.records.length === 0) {
        return res.status(422).json({ error: "No recorded votes were found in this document" });
      }

      const extractedVoteSchema = z.object({
        commissioner: z.string().min(3).max(100),
        district: z.string().max(50).optional().default(""),
        issueTitle: z.string().min(3).max(200),
        issueDescription: z.string().max(500).optional().default(""),
        vote: z.enum(["yes", "no", "absent", "abstain"]),
        category: z.enum(["budget", "zoning", "services", "infrastructure", "contracts", "other"]).optional().default("other"),
        meetingType: z.string().max(50).optional().default("Regular Meeting"),
        result: z.string().max(50).optional().default(""),
      });

      const meetingDate = String(extracted.meetingDate || "").trim();
      if (!/^[A-Z][a-z]+ \d{1,2}, \d{4}$/.test(meetingDate)) {
        return res.status(422).json({ error: "Could not determine a valid meeting date from this document" });
      }

      const sourceText = text.toLowerCase();
      const existingRecords = await storage.getAllVotingRecords();
      if (existingRecords.some((r) => r.date === meetingDate)) {
        return res.status(409).json({
          error: `Voting records for ${meetingDate} already exist. Delete them first if you need to re-upload this meeting.`,
        });
      }
      const existingKeys = new Set(
        existingRecords.map((r) => `${r.date}|${r.issueTitle}|${r.commissioner}`.toLowerCase()),
      );

      const validated = [];
      const rejected: string[] = [];
      for (const r of extracted.records) {
        const parsedRecord = extractedVoteSchema.safeParse({
          ...r,
          vote: String(r?.vote || "").toLowerCase().trim(),
          category: String(r?.category || "other").toLowerCase().trim(),
        });
        if (!parsedRecord.success) {
          rejected.push(`invalid record: ${JSON.stringify(r).slice(0, 100)}`);
          continue;
        }
        const v = parsedRecord.data;
        const lastName = v.commissioner.trim().split(/\s+/).pop()?.toLowerCase() || "";
        if (lastName.length < 3 || !sourceText.includes(lastName)) {
          rejected.push(`commissioner "${v.commissioner}" not found in document text`);
          continue;
        }
        const dupKey = `${meetingDate}|${v.issueTitle}|${v.commissioner}`.toLowerCase();
        if (existingKeys.has(dupKey)) {
          rejected.push(`duplicate: ${v.commissioner} on "${v.issueTitle}"`);
          continue;
        }
        existingKeys.add(dupKey);
        validated.push(v);
      }

      if (validated.length === 0) {
        return res.status(422).json({
          error: "No verifiable votes could be extracted from this document",
          details: rejected.slice(0, 5),
        });
      }

      const inserted = [];
      for (const v of validated) {
        const record = await storage.createVotingRecord({
          commissioner: v.commissioner,
          district: v.district,
          issueTitle: v.issueTitle,
          issueDescription: v.issueDescription,
          vote: v.vote,
          date: meetingDate,
          category: v.category,
          meetingType: v.meetingType,
          result: v.result,
        });
        inserted.push(record);
      }

      res.json({
        success: true,
        meetingDate,
        insertedCount: inserted.length,
        skippedCount: rejected.length,
      });
    } catch (error: any) {
      console.error("Error processing minutes upload:", error);
      res.status(500).json({ error: "Failed to process minutes PDF" });
    }
  });

  app.post("/api/summarize-meeting", requireAuth, async (req, res) => {
    try {
      const { meetingTitle, meetingDate, agendaUrl } = req.body;
      if (!meetingTitle) {
        return res.status(400).json({ error: "Meeting title is required" });
      }
      if (!(await takeAiBudget(req, res, "meeting"))) return;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `You are a friendly civic helper for Gadsden County, Florida. Summarize meeting agendas so anyone can understand — even someone who struggles with reading.

RULES:
- Keep your answer under 200 words.
- Use short, simple sentences and everyday words.
- No jargon or government acronyms.

FORMAT:
1. WHAT'S HAPPENING — Who is meeting and when (1-2 sentences).
2. BIG TOPICS — The 3-5 most important items being discussed (short bullet points).
3. WHAT TO WATCH — Any key votes or decisions expected (1-2 sentences).
4. HOW TO JOIN — How to attend or submit a comment (1 sentence).

Always suggest checking the official agenda when relevant."`
          },
          {
            role: "user",
            content: `Summarize this Gadsden County meeting:\nTitle: ${sanitizeForPrompt(meetingTitle)}\nDate: ${sanitizeForPrompt(meetingDate || "Not specified")}\nAgenda URL: ${sanitizeForPrompt(agendaUrl || "Not available")}`,
          },
        ],
        stream: true,
        max_completion_tokens: 1024,
      });

      let fullSummary = "";
      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          fullSummary += content;
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();

      if (fullSummary.trim().length > 50) {
        try {
          const requester = req.session.userId ? await storage.getUser(req.session.userId) : undefined;
          const isAdmin = requester?.role === "admin";
          let isKnownMeeting = false;
          if (!isAdmin) {
            const scraped = await scrapeGranicusMeetings().catch(() => ({ recentMeetings: [], upcomingMeetings: [] }));
            const all = [...(scraped.recentMeetings || []), ...(scraped.upcomingMeetings || [])];
            const normalizedTitle = String(meetingTitle).trim().toLowerCase();
            isKnownMeeting = all.some(
              (m: any) => String(m.name || m.title || "").trim().toLowerCase() === normalizedTitle
            );
          }
          if (isAdmin || isKnownMeeting) {
            await storage.upsertMeetingSummary({
              meetingTitle: String(meetingTitle).slice(0, 300),
              meetingDate: String(meetingDate || "Date not specified").slice(0, 100),
              agendaUrl: agendaUrl ? String(agendaUrl).slice(0, 500) : null,
              summary: fullSummary.trim(),
            });
          }
        } catch (err) {
          console.error("Failed to publish meeting summary:", err);
        }
      }
    } catch (error) {
      console.error("Error summarizing meeting:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Summarization failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Summarization failed" });
      }
    }
  });

  app.post("/api/tools/grant-writer", requireAuth, async (req, res) => {
    try {
      const { grantName, businessDescription, projectDescription } = req.body;
      if (!businessDescription || !projectDescription) {
        return res.status(400).json({ error: "Business and project descriptions are required" });
      }
      if (!(await takeAiBudget(req, res, "tool"))) return;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `You are a grant writing helper for small businesses and groups in Gadsden County, Florida (population ~44,000, rural area).

Write a clear, professional grant narrative. Keep it under 400 words total. Include:
1. SUMMARY — Who you are and what you want to do (3-4 sentences)
2. WHY IT MATTERS — Why Gadsden County needs this (3-4 sentences)
3. THE PLAN — What you will do and when (3-4 sentences)
4. EXPECTED RESULTS — What will change for the better (2-3 sentences)

Use professional but simple language. Be specific and compelling.`
          },
          {
            role: "user",
            content: `Write a grant application narrative for:\nGrant: ${sanitizeForPrompt(grantName || "General grant application")}\nBusiness/Organization: ${sanitizeForPrompt(businessDescription)}\nProject: ${sanitizeForPrompt(projectDescription)}`,
          },
        ],
        stream: true,
        max_completion_tokens: 2048,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error in grant writer:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Grant writing failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Grant writing failed" });
      }
    }
  });

  app.post("/api/alerts/match", requireAuth, async (req, res) => {
    try {
      const { topics } = req.body;
      if (!topics || !Array.isArray(topics) || topics.length === 0) {
        return res.status(400).json({ error: "Topics array is required" });
      }
      if (!(await takeAiBudget(req, res, "tool"))) return;

      const [decisions, resources, meetings] = await Promise.all([
        storage.getAllDecisions(),
        storage.getAllResources(),
        scrapeGranicusMeetings(),
      ]);

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const dataContext = JSON.stringify({
        decisions: decisions.map(d => ({ title: d.title, type: d.type, date: d.date, description: d.description, status: d.status })),
        resources: resources.map(r => ({ title: r.title, type: r.type, description: r.description, deadline: r.deadline, category: r.category })),
        recentMeetings: meetings.recentMeetings.slice(0, 10).map(m => ({ name: m.name, date: m.date, body: m.body })),
      });

      const stream = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `You are a friendly civic alert helper for Gadsden County, Florida. Match the user's topics against current government activity.

RULES:
- Use simple, everyday language.
- Only show real matches — don't make things up.

For each match, include:
- MATCH: What it is (1 sentence)
- WHY IT MATTERS: How it affects the person (1 sentence)
- DEADLINE: Any relevant date or deadline (or "None")
- NEXT STEP: One specific action to take

If nothing matches a topic, say "Nothing happening right now on [topic]" in one sentence. Keep your total answer under 250 words.`
          },
          {
            role: "user",
            content: `My watchlist topics: ${topics.map((t: string) => sanitizeForPrompt(t)).join(", ")}\n\nCurrent county data:\n${dataContext}`,
          },
        ],
        stream: true,
        max_completion_tokens: 1024,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error in alerts matching:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Alert matching failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Alert matching failed" });
      }
    }
  });

  app.post("/api/bid-match", requireAuth, async (req, res) => {
    try {
      const { businessType, capabilities, pastWork } = req.body;
      if (!businessType) {
        return res.status(400).json({ error: "Business type is required" });
      }
      if (!(await takeAiBudget(req, res, "tool"))) return;

      const [resources, awards] = await Promise.all([
        storage.getAllResources(),
        storage.getAllContractAwards(),
      ]);

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const contractData = JSON.stringify({
        activeRFPs: resources.filter(r => r.category === "contract" && r.type?.includes("RFP")).map(r => ({ title: r.title, description: r.description, deadline: r.deadline, amount: r.amount })),
        pastAwards: awards.map(a => ({ title: a.title, vendor: a.vendor, amount: a.amount, department: a.department, category: a.category })),
      });

      const stream = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `You are a friendly bid matching helper for Gadsden County, Florida. Help businesses find contracts they can bid on.

Keep it under 300 words total. Use simple, everyday words. For each match:
- OPPORTUNITY: What it is in plain language (1 sentence)
- WHY YOU FIT: Why this business could be a good match (1-2 sentences)
- WHAT YOU NEED: Any qualifications or certifications required (1 sentence)
- NEXT STEP: One specific action to take (1 sentence)
- DEADLINE: When to apply by (if known)

Be honest if there are no good matches or if the business may need extra qualifications.`
          },
          {
            role: "user",
            content: `Match this business to opportunities:\nBusiness Type: ${sanitizeForPrompt(businessType)}\nCapabilities: ${sanitizeForPrompt(capabilities || "Not specified")}\nPast Work: ${sanitizeForPrompt(pastWork || "Not specified")}\n\nAvailable data:\n${contractData}`,
          },
        ],
        stream: true,
        max_completion_tokens: 1024,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error in bid matching:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Bid matching failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Bid matching failed" });
      }
    }
  });

  app.post("/api/property-impact", requireAuth, async (req, res) => {
    try {
      const { address, concerns } = req.body;
      if (!address) {
        return res.status(400).json({ error: "Address is required" });
      }
      if (!(await takeAiBudget(req, res, "tool"))) return;

      const decisions = await storage.getAllDecisions();

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const decisionData = JSON.stringify(decisions.map(d => ({ title: d.title, type: d.type, date: d.date, description: d.description, impact: d.impact, department: d.department })));

      const stream = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `You are a friendly property helper for Gadsden County, Florida. Help property owners understand what's happening near them.

Keep it under 250 words total. Use simple, everyday language.

Cover these things:
1. WHAT'S HAPPENING NEARBY — Any county decisions about roads, zoning, or building near this address (2-3 sentences).
2. YOUR PROPERTY TAXES — How recent budget decisions might affect what you pay (1-2 sentences).
3. OTHER CHANGES — Any infrastructure, development, or environmental issues to know about (1-2 sentences).
4. WHAT TO DO — 2-3 simple, specific actions to stay informed or speak up.

Gadsden County geography: Quincy is the main town. Other areas include Havana, Chattahoochee, Greensboro, Midway. Highway 90 runs east-west. Mostly rural and farmland.

Be honest if you can't tell exactly what affects this address. Point them to official sources when possible.`
          },
          {
            role: "user",
            content: `Analyze property impact for:\nAddress: ${sanitizeForPrompt(address)}\nSpecific Concerns: ${sanitizeForPrompt(concerns || "General property impact")}\n\nCurrent county decisions:\n${decisionData}`,
          },
        ],
        stream: true,
        max_completion_tokens: 1024,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error in property impact:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Property analysis failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Property analysis failed" });
      }
    }
  });

  app.get("/api/scraped-meetings", async (_req, res) => {
    try {
      const data = await scrapeGranicusMeetings();
      res.json(data);
    } catch (error) {
      console.error("Error fetching scraped meetings:", error);
      res.status(500).json({ error: "Failed to fetch meeting data" });
    }
  });

  app.get("/api/scraped-bids", async (_req, res) => {
    try {
      const data = await scrapeCountyBids();
      res.json(data);
    } catch (error) {
      console.error("Error fetching scraped bids:", error);
      res.status(500).json({ error: "Failed to fetch bid data" });
    }
  });

  app.get("/api/federal-spending", async (_req, res) => {
    try {
      const data = await fetchFederalSpending();
      if (!data) {
        return res.status(503).json({ error: "Federal spending data temporarily unavailable", source: "unavailable" });
      }
      res.json(data);
    } catch (error) {
      console.error("Error fetching federal spending:", error);
      res.status(500).json({ error: "Failed to fetch federal spending data" });
    }
  });

  app.get("/api/live-contracts", async (_req, res) => {
    try {
      const data = await fetchSamOpportunities();
      res.json(data);
    } catch (error) {
      console.error("Error fetching live contracts:", error);
      res.status(500).json({ error: "Failed to fetch live contracts" });
    }
  });

  return httpServer;
}
