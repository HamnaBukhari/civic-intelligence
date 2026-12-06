const GADSDEN_STATE = "FL";
const GADSDEN_COUNTY_FIPS = "039";
const CACHE_DURATION_MS = 60 * 60 * 1000; // 1 hour cache

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const cache: Record<string, CacheEntry<any>> = {};

function getCached<T>(key: string): T | null {
  const entry = cache[key];
  if (entry && Date.now() - entry.timestamp < CACHE_DURATION_MS) {
    return entry.data;
  }
  return null;
}

function setCache<T>(key: string, data: T): void {
  cache[key] = { data, timestamp: Date.now() };
}

export function getCacheTimestamp(key: string): number | null {
  return cache[key]?.timestamp || null;
}

export interface FederalSpendingByYear {
  fiscalYear: number;
  totalAmount: number;
  perCapita: number;
  population: number;
}

export interface FederalSpendingByAgency {
  name: string;
  code: string;
  amount: number;
}

export interface FederalSpendingDetail {
  byYear: FederalSpendingByYear[];
  byAgency: FederalSpendingByAgency[];
  lastUpdated: number;
}

export interface SamOpportunity {
  title: string;
  solicitationNumber: string;
  department: string;
  subTier: string;
  type: string;
  postedDate: string;
  responseDeadline: string;
  naicsCode: string;
  description: string;
  link: string;
  setAside: string;
  placeOfPerformance: string;
}

export interface LiveContractsResult {
  opportunities: SamOpportunity[];
  lastUpdated: number;
  source: "sam_gov" | "fallback";
}

export async function fetchFederalSpending(): Promise<FederalSpendingDetail | null> {
  const cacheKey = "federal_spending";
  const cached = getCached<FederalSpendingDetail>(cacheKey);
  if (cached) return cached;

  try {
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;
    const currentFY = currentMonth >= 10 ? currentYear + 1 : currentYear;

    const yearPromises: Promise<FederalSpendingByYear | null>[] = [];
    for (let fy = currentFY - 4; fy <= currentFY; fy++) {
      yearPromises.push(fetchSpendingForYear(fy));
    }

    const agencyPromise = fetchSpendingByAgency(currentFY);

    const [yearResults, agencyResults] = await Promise.all([
      Promise.all(yearPromises),
      agencyPromise,
    ]);

    const byYear = yearResults.filter((r): r is FederalSpendingByYear => r !== null);
    const byAgency = agencyResults || [];

    if (byYear.length === 0) return null;

    const result: FederalSpendingDetail = {
      byYear,
      byAgency,
      lastUpdated: Date.now(),
    };

    setCache(cacheKey, result);
    return result;
  } catch (error) {
    console.error("Error fetching federal spending:", error);
    return null;
  }
}

async function fetchSpendingForYear(fiscalYear: number): Promise<FederalSpendingByYear | null> {
  try {
    const startDate = `${fiscalYear - 1}-10-01`;
    const endDate = `${fiscalYear}-09-30`;

    const response = await fetch("https://api.usaspending.gov/api/v2/search/spending_by_geography/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope: "place_of_performance",
        geo_layer: "county",
        spending_type: "obligation",
        filters: {
          time_period: [{ start_date: startDate, end_date: endDate }],
          place_of_performance_locations: [
            { country: "USA", state: GADSDEN_STATE, county: GADSDEN_COUNTY_FIPS },
          ],
        },
      }),
    });

    if (!response.ok) return null;
    const data = (await response.json()) as any;
    const result = data.results?.[0];
    if (!result) return null;

    return {
      fiscalYear,
      totalAmount: result.aggregated_amount || 0,
      perCapita: result.per_capita || 0,
      population: result.population || 0,
    };
  } catch {
    return null;
  }
}

async function fetchSpendingByAgency(fiscalYear: number): Promise<FederalSpendingByAgency[]> {
  try {
    const startDate = `${fiscalYear - 1}-10-01`;
    const endDate = `${fiscalYear}-09-30`;

    const response = await fetch("https://api.usaspending.gov/api/v2/search/spending_by_category/awarding_agency/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filters: {
          time_period: [{ start_date: startDate, end_date: endDate }],
          place_of_performance_locations: [
            { country: "USA", state: GADSDEN_STATE, county: GADSDEN_COUNTY_FIPS },
          ],
        },
        limit: 10,
        page: 1,
      }),
    });

    if (!response.ok) return [];
    const data = (await response.json()) as any;

    return (data.results || []).map((r: any) => ({
      name: r.name,
      code: r.code,
      amount: r.amount,
    }));
  } catch {
    return [];
  }
}

export async function fetchSamOpportunities(): Promise<LiveContractsResult> {
  const cacheKey = "sam_opportunities";
  const cached = getCached<LiveContractsResult>(cacheKey);
  if (cached) return cached;

  const apiKey = process.env.SAM_GOV_API_KEY;
  if (!apiKey) {
    return { opportunities: [], lastUpdated: Date.now(), source: "fallback" };
  }

  try {
    const today = new Date();
    const threeMonthsAgo = new Date(today);
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const postedFrom = `${String(threeMonthsAgo.getMonth() + 1).padStart(2, "0")}/${String(threeMonthsAgo.getDate()).padStart(2, "0")}/${threeMonthsAgo.getFullYear()}`;
    const postedTo = `${String(today.getMonth() + 1).padStart(2, "0")}/${String(today.getDate()).padStart(2, "0")}/${today.getFullYear()}`;

    const url = `https://api.sam.gov/prod/opportunities/v2/search?api_key=${apiKey}&limit=20&postedFrom=${postedFrom}&postedTo=${postedTo}&ptype=o&state=FL`;

    const response = await fetch(url, {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      console.error("SAM.gov API error:", response.status);
      return { opportunities: [], lastUpdated: Date.now(), source: "fallback" };
    }

    const data = (await response.json()) as any;
    const opportunities: SamOpportunity[] = (data.opportunitiesData || [])
      .slice(0, 15)
      .map((opp: any) => ({
        title: opp.title || "Untitled",
        solicitationNumber: opp.solicitationNumber || "",
        department: opp.department || opp.fullParentPathName?.split(".")?.pop() || "",
        subTier: opp.subTier || "",
        type: opp.type || "Solicitation",
        postedDate: opp.postedDate || "",
        responseDeadline: opp.responseDeadLine || "",
        naicsCode: opp.naicsCode || "",
        description: (opp.description || "").substring(0, 300),
        link: opp.uiLink || `https://sam.gov/opp/${opp.noticeId}/view`,
        setAside: opp.typeOfSetAsideDescription || "",
        placeOfPerformance: opp.placeOfPerformance?.state?.name || "Florida",
      }));

    const result: LiveContractsResult = {
      opportunities,
      lastUpdated: Date.now(),
      source: "sam_gov",
    };

    setCache(cacheKey, result);
    return result;
  } catch (error) {
    console.error("Error fetching SAM.gov opportunities:", error);
    return { opportunities: [], lastUpdated: Date.now(), source: "fallback" };
  }
}

export interface LiveContractAward {
  id: number;
  title: string;
  vendor: string;
  amount: string;
  awardDate: string;
  department: string;
  category: string;
  description: string;
  term: string;
}

export interface LiveAwardsResult {
  awards: LiveContractAward[];
  available: boolean;
  lastUpdated: number;
}

const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function formatMonthYear(iso: string | null): string {
  if (!iso) return "";
  const [y, m] = iso.split("-").map((n) => parseInt(n, 10));
  if (!y || !m) return iso;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

function titleCase(text: string): string {
  return text.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export async function fetchContractAwards(): Promise<LiveAwardsResult> {
  const cacheKey = "contract_awards";
  const cached = getCached<LiveAwardsResult>(cacheKey);
  if (cached) return cached;

  try {
    const now = new Date();
    const start = new Date(now.getFullYear() - 3, now.getMonth(), 1);
    const response = await fetch("https://api.usaspending.gov/api/v2/search/spending_by_award/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filters: {
          time_period: [{ start_date: start.toISOString().slice(0, 10), end_date: now.toISOString().slice(0, 10) }],
          place_of_performance_locations: [{ country: "USA", state: GADSDEN_STATE, county: GADSDEN_COUNTY_FIPS }],
          award_type_codes: ["A", "B", "C", "D"],
        },
        fields: ["Award ID", "Recipient Name", "Award Amount", "Start Date", "End Date", "Awarding Agency", "Awarding Sub Agency", "Description"],
        sort: "Start Date",
        order: "desc",
        limit: 50,
        page: 1,
      }),
    });

    if (!response.ok) {
      throw new Error(`USAspending awards API returned ${response.status}`);
    }

    const data = await response.json();
    const awards: LiveContractAward[] = (data.results || []).map((r: any, i: number) => ({
      id: i + 1,
      title: titleCase((r["Description"] || "Federal Contract").slice(0, 120)),
      vendor: titleCase(r["Recipient Name"] || "Unknown Vendor"),
      amount: `$${Math.round(r["Award Amount"] || 0).toLocaleString("en-US")}`,
      awardDate: formatMonthYear(r["Start Date"]),
      department: r["Awarding Agency"] || "Federal Agency",
      category: "federal",
      description: `${titleCase((r["Description"] || "").slice(0, 200))} (Award ID: ${r["Award ID"] || "N/A"}${r["End Date"] ? `, performance through ${formatMonthYear(r["End Date"])}` : ""})`,
      term: r["Start Date"] && r["End Date"] ? `${formatMonthYear(r["Start Date"])} – ${formatMonthYear(r["End Date"])}` : "",
    }));

    const result: LiveAwardsResult = { awards, available: true, lastUpdated: Date.now() };
    setCache(cacheKey, result);
    return result;
  } catch (error) {
    console.error("Error fetching contract awards:", error);
    return { awards: [], available: false, lastUpdated: Date.now() };
  }
}
