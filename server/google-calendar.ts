// Google Calendar access connected by an admin from the admin portal.
// Uses the app's existing Google OAuth credentials (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET)
// with a read-only calendar scope. Tokens are stored in app_meta and refreshed automatically.

import { db } from "./db";
import { appMeta } from "@shared/schema";
import { eq } from "drizzle-orm";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;

export const CALENDAR_CALLBACK_PATH = "/api/auth/google/calendar-callback";
const TOKENS_KEY = "google_calendar_tokens";
const SCOPE = "https://www.googleapis.com/auth/calendar.readonly openid email";

export class CalendarNotConnectedError extends Error {}

// Distinguish real Google API errors (e.g. Calendar API disabled in the Google
// Cloud project) from "not connected" so the admin UI can show the actual cause.
async function throwCalendarApiError(res: Response): Promise<never> {
  let message = "";
  let reason = "";
  try {
    const body: any = await res.json();
    message = body?.error?.message || "";
    reason = body?.error?.errors?.[0]?.reason || body?.error?.status || "";
  } catch {
    // ignore body parse failures
  }
  if (res.status === 403 && (reason === "accessNotConfigured" || message.includes("has not been used in project"))) {
    throw new Error(
      "The Google Calendar API is disabled in the Google Cloud project that owns your OAuth credentials. " +
        "Enable it at https://console.cloud.google.com/apis/library/calendar-json.googleapis.com and try again a few minutes later. " +
        `(Google said: ${message})`,
    );
  }
  if (res.status === 401 || res.status === 403) {
    throw new CalendarNotConnectedError(`Google Calendar authorization failed (${res.status}): ${message}`);
  }
  throw new Error(`Google Calendar API error (${res.status})${message ? `: ${message}` : ""}`);
}

interface StoredTokens {
  refreshToken: string;
  accessToken: string;
  expiresAt: number; // epoch ms
  email: string | null;
  calendarId?: string; // selected calendar; defaults to "primary"
}

export function isCalendarOAuthConfigured(): boolean {
  return Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
}

async function readTokens(): Promise<StoredTokens | null> {
  const [row] = await db.select().from(appMeta).where(eq(appMeta.key, TOKENS_KEY));
  if (!row) return null;
  try {
    return JSON.parse(row.value) as StoredTokens;
  } catch {
    return null;
  }
}

async function writeTokens(tokens: StoredTokens): Promise<void> {
  await db
    .insert(appMeta)
    .values({ key: TOKENS_KEY, value: JSON.stringify(tokens) })
    .onConflictDoUpdate({ target: appMeta.key, set: { value: JSON.stringify(tokens) } });
}

export async function deleteCalendarConnection(): Promise<void> {
  const tokens = await readTokens();
  if (tokens?.refreshToken) {
    // Best-effort revoke; ignore failures.
    try {
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: tokens.refreshToken }),
      });
    } catch {
      // ignore
    }
  }
  await db.delete(appMeta).where(eq(appMeta.key, TOKENS_KEY));
}

export function buildCalendarAuthUrl(redirectUri: string, state: string): string {
  if (!isCalendarOAuthConfigured()) {
    throw new CalendarNotConnectedError("Google OAuth credentials are not configured");
  }
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeCalendarCode(code: string, redirectUri: string): Promise<void> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: GOOGLE_CLIENT_ID!,
      client_secret: GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(`Token exchange failed (${res.status}): ${data.error || "unknown error"}`);
  }
  if (!data.refresh_token) {
    throw new Error("Google did not return a refresh token — try disconnecting and reconnecting");
  }

  let email: string | null = null;
  if (data.id_token) {
    try {
      const payload = JSON.parse(
        Buffer.from(String(data.id_token).split(".")[1], "base64url").toString("utf8"),
      );
      email = payload.email || null;
    } catch {
      // ignore
    }
  }

  await writeTokens({
    refreshToken: data.refresh_token,
    accessToken: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    email,
  });
}

async function getAccessToken(): Promise<string> {
  if (!isCalendarOAuthConfigured()) {
    throw new CalendarNotConnectedError("Google OAuth credentials are not configured");
  }
  const tokens = await readTokens();
  if (!tokens) {
    throw new CalendarNotConnectedError("Google Calendar is not connected");
  }
  if (tokens.expiresAt > Date.now() + 60_000) {
    return tokens.accessToken;
  }
  // Refresh
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: tokens.refreshToken,
      client_id: GOOGLE_CLIENT_ID!,
      client_secret: GOOGLE_CLIENT_SECRET!,
      grant_type: "refresh_token",
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    if (data.error === "invalid_grant") {
      // Refresh token revoked — connection is dead.
      await db.delete(appMeta).where(eq(appMeta.key, TOKENS_KEY));
      throw new CalendarNotConnectedError("Google Calendar access was revoked — reconnect");
    }
    throw new Error(`Token refresh failed (${res.status}): ${data.error || "unknown error"}`);
  }
  await writeTokens({
    ...tokens,
    accessToken: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  });
  return data.access_token;
}

export async function getCalendarConnectionStatus(): Promise<{
  configured: boolean;
  connected: boolean;
  email: string | null;
  calendarId: string;
}> {
  if (!isCalendarOAuthConfigured()) {
    return { configured: false, connected: false, email: null, calendarId: "primary" };
  }
  const tokens = await readTokens();
  return {
    configured: true,
    connected: Boolean(tokens),
    email: tokens?.email ?? null,
    calendarId: tokens?.calendarId ?? "primary",
  };
}

export async function setSelectedCalendar(calendarId: string): Promise<void> {
  const tokens = await readTokens();
  if (!tokens) {
    throw new CalendarNotConnectedError("Google Calendar is not connected");
  }
  await writeTokens({ ...tokens, calendarId });
}

export interface CalendarListEntry {
  id: string;
  summary: string;
  primary: boolean;
}

export async function listCalendars(): Promise<CalendarListEntry[]> {
  const token = await getAccessToken();
  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=100",
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) {
    await throwCalendarApiError(res);
  }
  const data = await res.json();
  return (data.items || [])
    .filter((c: any) => c?.id && c?.summary)
    .map((c: any) => ({ id: c.id, summary: c.summary, primary: Boolean(c.primary) }));
}

async function getSelectedCalendarId(): Promise<string> {
  const tokens = await readTokens();
  return tokens?.calendarId ?? "primary";
}

export interface GoogleCalendarEvent {
  googleEventId: string;
  title: string;
  description: string | null;
  location: string | null;
  date: string; // "Month D, YYYY"
  time: string | null; // "6:00 PM" or null for all-day
  startIso: string;
  htmlLink: string | null;
}

const TZ = "America/New_York";

function formatEvent(item: any): GoogleCalendarEvent | null {
  if (!item?.id || !item?.summary) return null;
  const startRaw: string | undefined = item.start?.dateTime || item.start?.date;
  if (!startRaw) return null;
  const allDay = !item.start?.dateTime;
  const start = allDay ? new Date(startRaw + "T00:00:00") : new Date(startRaw);
  if (isNaN(start.getTime())) return null;

  const date = start.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    ...(allDay ? {} : { timeZone: TZ }),
  });
  const time = allDay
    ? null
    : start.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: TZ,
      });

  return {
    googleEventId: item.id,
    title: item.summary,
    description: item.description ? String(item.description).slice(0, 2000) : null,
    location: item.location || null,
    date,
    time,
    startIso: start.toISOString(),
    htmlLink: item.htmlLink || null,
  };
}

// Upcoming events from the selected calendar (next 180 days, max 100).
export async function fetchUpcomingCalendarEvents(): Promise<GoogleCalendarEvent[]> {
  const token = await getAccessToken();
  const calendarId = await getSelectedCalendarId();
  const timeMin = new Date().toISOString();
  const timeMax = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "100",
  });
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) {
    await throwCalendarApiError(res);
  }
  const data = await res.json();
  return (data.items || [])
    .map(formatEvent)
    .filter((e: GoogleCalendarEvent | null): e is GoogleCalendarEvent => e !== null);
}

export async function fetchCalendarEventById(eventId: string): Promise<GoogleCalendarEvent | null> {
  const token = await getAccessToken();
  const calendarId = await getSelectedCalendarId();
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (res.status === 404 || res.status === 410) return null;
  if (!res.ok) {
    await throwCalendarApiError(res);
  }
  const item = await res.json();
  if (item.status === "cancelled") return null;
  return formatEvent(item);
}
