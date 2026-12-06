import { db } from "./db";
import { eq, sql, asc } from "drizzle-orm";
import { upcomingDecisions, resources, budgetData, businessGuides, votingRecords, civicEvents, contractAwards, appMeta, courses, courseLessons } from "@shared/schema";
import { SEED_COURSES, COURSES_SEED_VERSION } from "./course-content";

const CURATED_SEED_VERSION = "6";
const CURATED_SEED_KEY = "curated_seed_version";

type Dbx = Pick<typeof db, "select" | "insert" | "delete">;

async function getCuratedSeedVersion(): Promise<string | null> {
  try {
    const rows = await db.select().from(appMeta).where(eq(appMeta.key, CURATED_SEED_KEY));
    return rows[0]?.value ?? null;
  } catch (err: any) {
    if (err?.code === "42P01" || /does not exist/i.test(String(err?.message))) {
      return null;
    }
    throw err;
  }
}

async function setCuratedSeedVersion(dbx: Dbx, version: string) {
  await dbx
    .insert(appMeta)
    .values({ key: CURATED_SEED_KEY, value: version })
    .onConflictDoUpdate({ target: appMeta.key, set: { value: version } });
}

const MONTHS: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
};

export function parseDecisionDate(dateText: string): Date | null {
  const match = /^\s*([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})\s*$/.exec(dateText);
  if (!match) return null;
  const month = MONTHS[match[1].toLowerCase()];
  if (month === undefined) return null;
  const day = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);
  if (day < 1 || day > 31) return null;
  return new Date(year, month, day);
}

export async function runDailyMaintenance(): Promise<number> {
  const decisions = await db.select().from(upcomingDecisions);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let updated = 0;
  for (const decision of decisions) {
    if (decision.status !== "upcoming") continue;
    const decisionDate = parseDecisionDate(decision.date);
    if (decisionDate && decisionDate < today) {
      await db
        .update(upcomingDecisions)
        .set({ status: "completed", processStage: "implementation" })
        .where(eq(upcomingDecisions.id, decision.id));
      updated++;
    }
  }
  return updated;
}

async function ensureCalendarSyncTable() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS calendar_synced_events (
      id serial PRIMARY KEY,
      google_event_id text NOT NULL UNIQUE,
      civic_event_id integer NOT NULL REFERENCES civic_events(id) ON DELETE CASCADE,
      created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function ensureRecordedMeetingsTable() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS recorded_meetings (
      id serial PRIMARY KEY,
      title text NOT NULL,
      meeting_date text NOT NULL,
      status text NOT NULL DEFAULT 'processing',
      transcript text,
      summary text,
      notes jsonb,
      error_message text,
      published boolean NOT NULL DEFAULT false,
      created_by varchar REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

export async function seedDatabase() {
  await ensureCalendarSyncTable();
  await ensureRecordedMeetingsTable();
  const currentVersion = await getCuratedSeedVersion();

  if (currentVersion !== CURATED_SEED_VERSION) {
    console.log(`Refreshing curated data (version ${currentVersion ?? "none"} -> ${CURATED_SEED_VERSION})...`);
    await db.transaction(async (tx) => {
      await tx.delete(upcomingDecisions);
      await tx.delete(civicEvents);
      await tx.delete(votingRecords);
      await tx.delete(contractAwards);
      await tx.delete(resources);
      await seedCore(tx);
      await setCuratedSeedVersion(tx, CURATED_SEED_VERSION);
    });
    console.log("Curated data refresh complete!");
    await seedCourses();
    return;
  }

  await seedCore(db);
  await seedCourses();
}

const COURSES_SEED_KEY = "courses_seed_version";

// Idempotent, versioned seeding of the Skill Development Journey courses.
// Only replaces course content when COURSES_SEED_VERSION changes; user progress
// and certificates are preserved (courses are updated in place by slug).
async function seedCourses() {
  try {
    const rows = await db.select().from(appMeta).where(eq(appMeta.key, COURSES_SEED_KEY));
    if (rows[0]?.value === COURSES_SEED_VERSION) return;

    console.log(`Seeding skill development courses (version ${COURSES_SEED_VERSION})...`);
    await db.transaction(async (tx) => {
      for (const c of SEED_COURSES) {
        const [existing] = await tx.select().from(courses).where(eq(courses.slug, c.slug));
        let courseId: number;
        if (existing) {
          const [updated] = await tx
            .update(courses)
            .set({ title: c.title, description: c.description, level: c.level, orderIndex: c.orderIndex, estimatedMinutes: c.estimatedMinutes, published: true })
            .where(eq(courses.id, existing.id))
            .returning();
          courseId = updated.id;
          // Update lessons in place by orderIndex so lesson IDs are stable and
          // learner progress/certificates survive content revisions.
          const existingLessons = await tx
            .select()
            .from(courseLessons)
            .where(eq(courseLessons.courseId, courseId))
            .orderBy(asc(courseLessons.orderIndex), asc(courseLessons.id));
          for (let i = 0; i < c.lessons.length; i++) {
            const l = c.lessons[i];
            if (existingLessons[i]) {
              await tx
                .update(courseLessons)
                .set({ orderIndex: i + 1, title: l.title, content: l.content, quiz: l.quiz })
                .where(eq(courseLessons.id, existingLessons[i].id));
            } else {
              await tx.insert(courseLessons).values({ courseId, orderIndex: i + 1, title: l.title, content: l.content, quiz: l.quiz });
            }
          }
          // Remove surplus lessons only if the new version has fewer.
          for (const extra of existingLessons.slice(c.lessons.length)) {
            await tx.delete(courseLessons).where(eq(courseLessons.id, extra.id));
          }
          continue;
        } else {
          const [created] = await tx
            .insert(courses)
            .values({ slug: c.slug, title: c.title, description: c.description, level: c.level, orderIndex: c.orderIndex, estimatedMinutes: c.estimatedMinutes })
            .returning();
          courseId = created.id;
        }
        await tx.insert(courseLessons).values(
          c.lessons.map((l, i) => ({ courseId, orderIndex: i + 1, title: l.title, content: l.content, quiz: l.quiz })),
        );
      }
      await tx
        .insert(appMeta)
        .values({ key: COURSES_SEED_KEY, value: COURSES_SEED_VERSION })
        .onConflictDoUpdate({ target: appMeta.key, set: { value: COURSES_SEED_VERSION } });
    });
    console.log("Course seeding complete!");
  } catch (err: any) {
    // Missing tables (fresh env before db:push) shouldn't crash startup.
    if (err?.code === "42P01" || /does not exist/i.test(String(err?.message))) {
      console.warn("Course tables not found yet; skipping course seed until schema is pushed.");
      return;
    }
    throw err;
  }
}

async function seedCore(dbx: Dbx) {
  const existingResources = await dbx.select().from(resources);
  const existingBudget = await dbx.select().from(budgetData);
  const existingGuides = await dbx.select().from(businessGuides);


  const needsSeeding = existingResources.length === 0 ||
      existingBudget.length === 0 || existingGuides.length === 0;

  if (!needsSeeding) return;

  console.log("Seeding database with Gadsden County data...");

  if (existingResources.length === 0) {
    await dbx.insert(resources).values([
      {
        title: "USDA Rural Business Development Grant",
        type: "Federal Grant",
        description: "Funding for rural business development projects including technical assistance, training, and feasibility studies for small businesses in rural areas.",
        eligibility: "Small businesses in rural areas with populations under 50,000. Gadsden County qualifies.",
        deadline: "April 30, 2026",
        amount: "Up to $500,000",
        url: "https://www.rd.usda.gov/programs-services/business-programs",
        category: "grant",
        tags: ["small business", "rural", "federal"],
        actionSteps: [
          "Download the application at rd.usda.gov",
          "Contact the USDA Rural Development FL office at (352) 338-3415",
          "Prepare a business plan and financial projections",
          "Get free help from FAMU SBDC with the application",
        ],
      },
      {
        title: "Florida Small Business Emergency Bridge Loan",
        type: "State Loan",
        description: "Short-term, interest-free working capital loans to small businesses affected by natural disasters or economic disruptions.",
        eligibility: "Florida small businesses with 2-100 employees that have been impacted by a declared emergency.",
        deadline: "Rolling applications",
        amount: "Up to $50,000",
        url: "https://floridadisasterloan.org",
        category: "program",
        tags: ["small business", "emergency", "state"],
        actionSteps: [
          "Apply at floridadisasterloan.org",
          "Gather documentation of business impact",
          "Contact FloridaCommerce at 1-800-352-3671",
          "Ask your SBDC advisor for application assistance",
        ],
      },
      {
        title: "Gadsden County Vendor Registration",
        type: "Vendor Opportunity",
        description: "Register as an approved vendor to bid on county contracts for goods and services. The county spends over $15M annually on procurement.",
        eligibility: "Any licensed business operating in Florida. Local preference given to Gadsden County businesses.",
        deadline: "Open year-round",
        amount: "Varies by contract",
        url: "https://www.gadsdencountyfl.gov",
        category: "vendor",
        tags: ["procurement", "county", "contracts"],
        actionSteps: [
          "Visit the Gadsden County Purchasing Department in Quincy",
          "Complete the Vendor Registration Application",
          "Provide a copy of your business license and W-9",
          "Sign up for bid notifications on DemandStar.com",
          "Register on MyFloridaMarketPlace.com for state opportunities",
        ],
      },
      {
        title: "CareerSource Capital Region - Workforce Training",
        type: "Workforce Program",
        description: "Free job training, career counseling, and job placement services. Includes On-the-Job Training (OJT) programs where employers receive wage reimbursement.",
        eligibility: "Gadsden County residents seeking employment or career advancement. Employers hiring and training new workers.",
        deadline: "Open enrollment",
        amount: "Free services; OJT reimbursement up to $8,000",
        url: "https://www.careersourcecapitalregion.com",
        category: "workforce",
        tags: ["training", "jobs", "free"],
        actionSteps: [
          "Visit the CareerSource center in Quincy",
          "Register on Employ Florida (employflorida.com)",
          "Schedule a career assessment appointment",
          "Ask about industry-specific training programs",
        ],
      },
      {
        title: "SHIP - State Housing Initiatives Partnership",
        type: "State Program",
        description: "Housing rehabilitation assistance for income-eligible homeowners. Covers repairs to roof, plumbing, electrical, and structural issues.",
        eligibility: "Gadsden County homeowners at or below 120% Area Median Income. Property must be primary residence.",
        deadline: "Applications open March 2026",
        amount: "Up to $40,000 per home",
        url: "https://www.floridahousing.org/programs/ship",
        category: "housing",
        tags: ["housing", "repair", "homeowner"],
        actionSteps: [
          "Contact Gadsden County Community Development at (850) 875-8659",
          "Gather proof of income and homeownership",
          "Schedule a home inspection through the county",
          "Apply when the application window opens in March 2026",
        ],
      },
      {
        title: "SBA 8(a) Business Development Program",
        type: "Federal Program",
        description: "Nine-year business development program for small disadvantaged businesses. Includes access to sole-source federal contracts, mentoring, and technical assistance.",
        eligibility: "Small businesses owned by socially and economically disadvantaged individuals. Must meet SBA size standards.",
        deadline: "Rolling applications",
        amount: "Access to sole-source contracts up to $4M",
        url: "https://www.sba.gov/federal-contracting/contracting-assistance-programs/8a-business-development-program",
        category: "business",
        tags: ["federal", "minority", "contracts"],
        actionSteps: [
          "Check eligibility at sba.gov/8a",
          "Register on SAM.gov (required for all federal contracting)",
          "Contact the SBA North Florida District Office",
          "Get free 8(a) application assistance from FAMU SBDC",
        ],
      },
      {
        title: "Florida Minority Business Enterprise Certification",
        type: "State Certification",
        description: "Certification that opens access to state contracting opportunities with minority business goals. Many state agencies target 15-21% of spend to certified MBEs.",
        eligibility: "Florida businesses that are at least 51% owned and operated by a minority individual.",
        deadline: "Open year-round",
        amount: "Access to state contracting preferences",
        url: "https://osd.dms.myflorida.com",
        category: "business",
        tags: ["minority", "certification", "state"],
        actionSteps: [
          "Apply through the FL Office of Supplier Diversity",
          "Prepare ownership and financial documentation",
          "Attend a free OSD certification workshop",
          "Once certified, register on MyFloridaMarketPlace.com",
        ],
      },
      {
        title: "FAMU Small Business Development Center",
        type: "Free Assistance",
        description: "Free one-on-one business consulting, workshops, and training for entrepreneurs and small business owners in the Big Bend region including Gadsden County.",
        eligibility: "Any current or aspiring business owner. No cost for services.",
        deadline: "Open year-round",
        amount: "Free consulting services",
        url: "https://www.famu.edu/sbdc",
        category: "business",
        tags: ["free", "consulting", "FAMU"],
        actionSteps: [
          "Schedule a free consultation at americassbdc.org",
          "Attend FAMU SBDC workshops (check schedule online)",
          "Request specialized help with government contracting",
          "Ask about the Growth Acceleration Program",
        ],
      },
    ]);
  }

  if (existingBudget.length === 0) {
    const years = [2021, 2022, 2023, 2024, 2025];
    const spendingData = [
      { category: "Public Safety", base: 8200000, growth: 0.04 },
      { category: "Infrastructure", base: 6500000, growth: 0.06 },
      { category: "Education", base: 5800000, growth: 0.03 },
      { category: "Health Services", base: 4100000, growth: 0.05 },
      { category: "Administration", base: 3200000, growth: 0.02 },
    ];

    const revenueData = [
      { category: "Property Tax", base: 14000000, growth: 0.035 },
      { category: "Sales Tax", base: 5500000, growth: 0.04 },
      { category: "State Revenue", base: 4800000, growth: 0.025 },
      { category: "Federal Grants", base: 3200000, growth: 0.06 },
      { category: "Fees & Charges", base: 1800000, growth: 0.02 },
    ];

    const budgetRecords: any[] = [];

    for (const year of years) {
      const yearIndex = year - 2021;
      for (const sp of spendingData) {
        budgetRecords.push({
          year,
          category: sp.category,
          amount: Math.round(sp.base * Math.pow(1 + sp.growth, yearIndex)),
          type: "spending",
          department: sp.category,
        });
      }
      for (const rv of revenueData) {
        budgetRecords.push({
          year,
          category: rv.category,
          amount: Math.round(rv.base * Math.pow(1 + rv.growth, yearIndex)),
          type: "revenue",
          department: "Revenue",
        });
      }
    }

    await dbx.insert(budgetData).values(budgetRecords);
  }

  if (existingGuides.length === 0) {
    await dbx.insert(businessGuides).values([
      {
        step: 1,
        title: "Market Research",
        description: "Validate your business idea in the Gadsden County market",
        items: [
          "Identify your target customers in the Gadsden County area (population ~44,000)",
          "Research existing competition in Quincy and surrounding areas",
          "Check county demographics and spending patterns",
          "Estimate startup costs specific to your industry",
          "Talk to potential customers at local events and markets",
        ],
        category: "validation",
      },
      {
        step: 2,
        title: "Local Demand Assessment",
        description: "Understand what Gadsden County needs",
        items: [
          "Review county RFPs and procurement needs for service gaps",
          "Check CareerSource data for workforce availability",
          "Visit local business districts to assess foot traffic",
          "Attend Chamber of Commerce meetings for market insights",
          "Review county development plans for growth areas",
        ],
        category: "validation",
      },
      {
        step: 1,
        title: "Choose Your Business Structure",
        description: "Select and register the right entity type",
        items: [
          "LLC is recommended for most small businesses (limited liability + flexibility)",
          "Register with Florida Division of Corporations at sunbiz.org ($125 filing fee)",
          "Choose a registered agent (can be yourself at your FL address)",
          "File Articles of Organization online",
          "Create an Operating Agreement (required for multi-member LLCs)",
        ],
        category: "formation",
      },
      {
        step: 2,
        title: "Get Licensed and Registered",
        description: "Complete all required permits and registrations",
        items: [
          "Apply for an EIN (free) at irs.gov - takes 5 minutes online",
          "Obtain Gadsden County Business Tax Receipt from Tax Collector's office",
          "Check if your business type requires a state professional license",
          "Register for Florida sales tax at floridarevenue.com if selling goods",
          "Check local zoning requirements with Gadsden County Planning & Zoning",
        ],
        category: "formation",
      },
      {
        step: 3,
        title: "Set Up Business Operations",
        description: "Get your business ready to operate",
        items: [
          "Open a business bank account (Centennial Bank and Capital City Bank have local branches)",
          "Get business insurance (General Liability at minimum, ~$500-1,500/year)",
          "Set up basic bookkeeping (Wave or QuickBooks Self-Employed)",
          "Create a simple business plan (SBA.gov has free templates)",
          "Get a business phone number and professional email",
        ],
        category: "formation",
      },
      {
        step: 1,
        title: "County Vendor Registration",
        description: "Register to bid on county and government contracts",
        items: [
          "Register as a vendor with Gadsden County Purchasing Department",
          "Sign up on MyFloridaMarketPlace.com for state contracts",
          "Register on SAM.gov for federal contracting opportunities",
          "Get certified as a Small/Minority Business Enterprise if eligible",
          "Monitor DemandStar.com for local government bid notifications",
        ],
        category: "revenue",
      },
      {
        step: 2,
        title: "Revenue Growth Strategies",
        description: "Expand your income through multiple channels",
        items: [
          "Apply for USDA Rural Business grants (Gadsden County qualifies)",
          "Partner with FAMU SBDC for free business growth consulting",
          "Join Gadsden County Chamber of Commerce for networking and referrals",
          "Explore e-commerce to reach customers beyond the county",
          "Consider SBA microloan program (up to $50,000 at favorable rates)",
        ],
        category: "revenue",
      },
      {
        step: 1,
        title: "Free AI Tools for Your Business",
        description: "Use technology to work smarter, not harder",
        items: [
          "Use this platform's Research Engine to find county opportunities",
          "Create professional invoices with free tools like Wave or Invoice Ninja",
          "Build a free business website with Google Sites or Carrd.co",
          "Use Canva (free) for creating marketing materials and social media posts",
          "Set up Google Business Profile for local search visibility",
        ],
        category: "tools",
      },
      {
        step: 2,
        title: "Marketing on a Budget",
        description: "Reach local customers without breaking the bank",
        items: [
          "Claim and optimize your Google Business Profile (free, shows up in local searches)",
          "Join local Facebook groups and community boards",
          "Partner with other local businesses for cross-promotion",
          "Attend Gadsden County Farmers Market and community events",
          "Use Nextdoor app to reach nearby residents",
        ],
        category: "tools",
      },
    ]);
  }

  await setCuratedSeedVersion(dbx, CURATED_SEED_VERSION);

  console.log("Database seeded successfully!");
}
