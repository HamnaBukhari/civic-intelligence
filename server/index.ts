import express from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { seedDatabase, runDailyMaintenance } from "./seed";
import cron from "node-cron";
import { scrapeGranicusMeetings, scrapeCountyBids } from "./county-scraper";
import { fetchFederalSpending } from "./live-data";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";
import { applySecurityHeaders, csrfProtection } from "./security";
import { registerHealthRoutes } from "./health";
import { registerErrorHandler } from "./error-handler";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

declare module "express-session" {
  interface SessionData {
    userId: string;
    calendarOAuthState?: string;
  }
}

const PgSession = connectPgSimple(session);

app.set("trust proxy", 1);

app.use(applySecurityHeaders);
registerHealthRoutes(app, () => pool.query("SELECT 1"));

app.use(
  session({
    store: new PgSession({
      pool,
      tableName: "user_sessions",
      createTableIfMissing: true,
    }),
    secret: (() => {
      const secret = process.env.SESSION_SECRET;
      if (!secret) {
        throw new Error("SESSION_SECRET environment variable is required");
      }
      return secret;
    })(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 30 * 24 * 60 * 60 * 1000,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    },
  })
);

const standardJson = express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  },
});
const largeJson = express.json({
  limit: "15mb",
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  },
});
app.use((req, res, next) => {
  if (/^\/api\/recorded-meetings\/\d+\/ask$/.test(req.path)) {
    return largeJson(req, res, next);
  }
  return standardJson(req, res, next);
});

app.use(express.urlencoded({ extended: false }));
app.use(csrfProtection);

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      log(logLine);
    }
  });

  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  try {
    await seedDatabase();
  } catch (error) {
    console.error("Seed error:", error);
  }

  registerErrorHandler(app);

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: process.platform !== "win32",
    },
    () => {
      log(`serving on port ${port}`);

      cron.schedule("0 */2 * * *", async () => {
        log("Running scheduled scrape: meetings & bids", "cron");
        try {
          await scrapeGranicusMeetings();
          await scrapeCountyBids();
          log("Scheduled scrape complete", "cron");
        } catch (error) {
          console.error("Scheduled scrape error:", error);
        }
      });

      cron.schedule("0 */4 * * *", async () => {
        log("Running scheduled fetch: federal spending", "cron");
        try {
          await fetchFederalSpending();
          log("Federal spending refresh complete", "cron");
        } catch (error) {
          console.error("Federal spending refresh error:", error);
        }
      });

      cron.schedule("0 5 * * *", async () => {
        log("Running daily data update...", "cron");
        let updated = 0;
        try {
          updated = await runDailyMaintenance();
        } catch (error) {
          console.error("Daily maintenance error:", error);
        }
        const results = await Promise.allSettled([
          scrapeGranicusMeetings(),
          scrapeCountyBids(),
          fetchFederalSpending(),
        ]);
        results.forEach((r, i) => {
          if (r.status === "rejected") {
            console.error(`Daily refresh step ${i} failed:`, r.reason);
          }
        });
        log(`Daily data update complete (${updated} decision(s) marked completed)`, "cron");
      }, { timezone: "America/New_York" });

      setTimeout(async () => {
        log("Initial data warm-up: scraping county data...", "cron");
        try {
          const updated = await runDailyMaintenance();
          if (updated > 0) log(`Marked ${updated} past decision(s) as completed`, "cron");
          await Promise.all([
            scrapeGranicusMeetings(),
            scrapeCountyBids(),
          ]);
          log("Initial scrape complete", "cron");
        } catch (error) {
          console.error("Initial scrape error:", error);
        }
      }, 5000);
    },
  );
})();
