import type { Express, Request, Response, NextFunction } from "express";
import passport from "passport";
import { Strategy as GoogleStrategy, type Profile } from "passport-google-oauth20";
import { storage } from "./storage";
import type { User } from "@shared/schema";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;

const CALLBACK_PATH = "/api/auth/google/callback";

function getCallbackURL(req: Request): string {
  const proto = (req.get("x-forwarded-proto") || req.protocol || "https").split(",")[0];
  const host = req.get("host");
  return `${proto}://${host}${CALLBACK_PATH}`;
}

async function generateUniqueUsername(base: string): Promise<string> {
  const cleaned = (base || "user")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 20) || "user";
  let candidate = cleaned;
  let attempts = 0;
  while (await storage.getUserByUsername(candidate)) {
    attempts += 1;
    candidate = `${cleaned}${Math.floor(1000 + Math.random() * 9000)}`;
    if (attempts > 10) {
      candidate = `${cleaned}${Date.now()}`;
      break;
    }
  }
  return candidate;
}

async function findOrCreateGoogleUser(profile: Profile): Promise<User> {
  const googleId = profile.id;
  const email = profile.emails?.[0]?.value?.toLowerCase();
  const emailVerified = (profile as any)._json?.email_verified === true;
  const avatarUrl = profile.photos?.[0]?.value ?? null;
  const firstName = profile.name?.givenName ?? null;
  const lastName = profile.name?.familyName ?? null;

  const existingByGoogle = await storage.getUserByGoogleId(googleId);
  if (existingByGoogle) {
    return existingByGoogle;
  }

  if (email && emailVerified) {
    const existingByEmail = await storage.getUserByEmail(email);
    if (existingByEmail) {
      const updated = await storage.updateUser(existingByEmail.id, {
        googleId,
        avatarUrl: existingByEmail.avatarUrl ?? avatarUrl,
        firstName: existingByEmail.firstName ?? firstName,
        lastName: existingByEmail.lastName ?? lastName,
      });
      return updated ?? existingByEmail;
    }
  }

  if (!email) {
    throw new Error("Google account did not provide an email address");
  }
  if (!emailVerified) {
    throw new Error("Google account email is not verified");
  }

  const username = await generateUniqueUsername(email.split("@")[0]);
  const now = new Date();

  const user = await storage.createUser({
    username,
    email,
    password: null,
    googleId,
    avatarUrl,
    firstName,
    lastName,
    country: null,
    role: "user",
    trialStart: now,
    trialEnd: now,
    subscriptionStatus: "active",
    stripeCustomerId: null,
    subscriptionId: null,
  });

  return user;
}

export function isGoogleAuthConfigured(): boolean {
  return Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
}

export function registerGoogleAuth(app: Express): void {
  if (!isGoogleAuthConfigured()) {
    console.warn(
      "[google-auth] GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not set — Sign in with Google is disabled.",
    );
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_CLIENT_ID!,
        clientSecret: GOOGLE_CLIENT_SECRET!,
        callbackURL: CALLBACK_PATH,
        scope: ["profile", "email"],
        state: true,
      } as any,
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const user = await findOrCreateGoogleUser(profile);
          done(null, user);
        } catch (err) {
          done(err as Error);
        }
      },
    ),
  );

  app.use(passport.initialize());

  app.get("/api/auth/google", (req: Request, res: Response, next: NextFunction) => {
    passport.authenticate("google", {
      session: false,
      callbackURL: getCallbackURL(req),
      prompt: "select_account",
    } as any)(req, res, next);
  });

  app.get(
    CALLBACK_PATH,
    (req: Request, res: Response, next: NextFunction) => {
      passport.authenticate("google", {
        session: false,
        callbackURL: getCallbackURL(req),
        failureRedirect: "/login?error=google",
      } as any, (err: Error | null, user: User | false) => {
        if (err || !user) {
          console.error("[google-auth] callback error:", err);
          return res.redirect("/login?error=google");
        }
        req.session.regenerate((regenErr) => {
          if (regenErr) {
            console.error("[google-auth] session regenerate error:", regenErr);
            return res.redirect("/login?error=google");
          }
          req.session.userId = user.id;
          storage.logActivity({ userId: user.id, action: "login", detail: "Google sign-in" });
          req.session.save((saveErr) => {
            if (saveErr) {
              console.error("[google-auth] session save error:", saveErr);
              return res.redirect("/login?error=google");
            }
            res.redirect("/feed");
          });
        });
      })(req, res, next);
    },
  );
}
