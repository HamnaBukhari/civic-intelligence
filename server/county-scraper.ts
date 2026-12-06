import * as cheerio from "cheerio";

const CACHE_DURATION_MS = 60 * 60 * 1000;

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const scraperCache: Record<string, CacheEntry<any>> = {};

function getCached<T>(key: string): T | null {
  const entry = scraperCache[key];
  if (entry && Date.now() - entry.timestamp < CACHE_DURATION_MS) {
    return entry.data;
  }
  return null;
}

function setCache<T>(key: string, data: T): void {
  scraperCache[key] = { data, timestamp: Date.now() };
}

export function getScraperCacheTimestamp(key: string): number | null {
  return scraperCache[key]?.timestamp || null;
}

export interface ScrapedMeeting {
  name: string;
  date: string;
  rawDate: string;
  agendaUrl: string | null;
  body: string;
  source: "granicus";
}

export interface MeetingsResult {
  recentMeetings: ScrapedMeeting[];
  upcomingMeetings: ScrapedMeeting[];
  totalParsed: number;
  lastUpdated: number;
  source: "granicus_rss";
}

export interface ScrapedBid {
  rfpNumber: string;
  title: string;
  startDate: string;
  closeDate: string;
  status: string;
  detailUrl: string;
  source: "county_website" | "sam_gov";
}

export interface BidsResult {
  bids: ScrapedBid[];
  lastUpdated: number;
  scraperBlocked: boolean;
}

export async function scrapeGranicusMeetings(): Promise<MeetingsResult> {
  const cacheKey = "granicus_meetings";
  const cached = getCached<MeetingsResult>(cacheKey);
  if (cached) return cached;

  try {
    const rssUrl = "https://gadsdencountyfl.granicus.com/ViewPublisherRSS.php?view_id=1&mode=agendas";
    const response = await fetch(rssUrl, {
      headers: { "Accept": "application/rss+xml, application/xml, text/xml" },
    });
    if (!response.ok) throw new Error(`RSS fetch failed: ${response.status}`);

    const xml = await response.text();
    const allMeetings = parseGranicusRSS(xml);

    const now = new Date();
    const recentMeetings: ScrapedMeeting[] = [];
    const upcomingMeetings: ScrapedMeeting[] = [];

    for (const meeting of allMeetings) {
      const meetingDate = new Date(meeting.rawDate);
      if (meetingDate > now) {
        upcomingMeetings.push(meeting);
      } else {
        recentMeetings.push(meeting);
      }
    }

    upcomingMeetings.sort((a, b) => new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime());
    recentMeetings.sort((a, b) => new Date(b.rawDate).getTime() - new Date(a.rawDate).getTime());

    const result: MeetingsResult = {
      recentMeetings: recentMeetings.slice(0, 25),
      upcomingMeetings: upcomingMeetings.slice(0, 15),
      totalParsed: allMeetings.length,
      lastUpdated: Date.now(),
      source: "granicus_rss",
    };

    setCache(cacheKey, result);
    return result;
  } catch (error) {
    console.error("Error scraping Granicus meetings:", error);
    return {
      recentMeetings: [],
      upcomingMeetings: [],
      totalParsed: 0,
      lastUpdated: Date.now(),
      source: "granicus_rss",
    };
  }
}

function parseGranicusRSS(xml: string): ScrapedMeeting[] {
  const meetings: ScrapedMeeting[] = [];
  const $ = cheerio.load(xml, { xml: true });

  $("item").each((_, item) => {
    const title = $(item).find("title").text().trim();
    const link = $(item).find("link").text().trim();
    const pubDate = $(item).find("pubDate").text().trim();

    if (!title) return;

    const titleParts = title.split(" - ");
    const body = titleParts[0]?.trim() || title;

    meetings.push({
      name: title,
      date: pubDate ? formatRSSDate(pubDate) : "",
      rawDate: pubDate,
      agendaUrl: link || null,
      body,
      source: "granicus",
    });
  });

  return meetings;
}

function formatRSSDate(rssDate: string): string {
  try {
    const d = new Date(rssDate);
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return rssDate;
  }
}

export async function scrapeCountyBids(): Promise<BidsResult> {
  const cacheKey = "county_bids";
  const cached = getCached<BidsResult>(cacheKey);
  if (cached) return cached;

  try {
    const url = "https://www.gadsdencountyfl.gov/business/find-a-document/documents/bids-rfps";
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GadsdenCivicBot/1.0)",
        "Accept": "text/html",
      },
    });

    if (!response.ok || response.status === 403) {
      console.log("County bids page blocked by CDN, returning empty result");
      const result: BidsResult = { bids: [], lastUpdated: Date.now(), scraperBlocked: true };
      setCache(cacheKey, result);
      return result;
    }

    const html = await response.text();
    if (html.includes("Access Denied") || html.length < 1000) {
      console.log("County bids page returned access denied or minimal content");
      const result: BidsResult = { bids: [], lastUpdated: Date.now(), scraperBlocked: true };
      setCache(cacheKey, result);
      return result;
    }

    const $ = cheerio.load(html);
    const bids: ScrapedBid[] = [];

    $("table").find("tr").each((_, row) => {
      const cells = $(row).find("td");
      if (cells.length < 4) return;

      const rfpNumber = $(cells[0]).text().trim();
      if (!rfpNumber || rfpNumber.toLowerCase().includes("rfp number")) return;

      const titleLink = $(cells[1]).find("a");
      const title = titleLink.text().trim() || $(cells[1]).text().trim();
      const detailPath = titleLink.attr("href") || "";
      const startDate = $(cells[2]).text().trim();
      const closeDate = $(cells[3]).text().trim();
      const status = cells.length >= 5 ? $(cells[4]).text().trim() : "Open";

      if (!title) return;

      const detailUrl = detailPath.startsWith("http")
        ? detailPath
        : `https://www.gadsdencountyfl.gov${detailPath}`;

      bids.push({
        rfpNumber,
        title: title.replace(/NEW!/g, "").trim(),
        startDate: startDate.split(" ")[0] || startDate,
        closeDate: closeDate.split(" ")[0] || closeDate,
        status,
        detailUrl,
        source: "county_website",
      });
    });

    const result: BidsResult = {
      bids,
      lastUpdated: Date.now(),
      scraperBlocked: false,
    };

    setCache(cacheKey, result);
    return result;
  } catch (error) {
    console.error("Error scraping county bids:", error);
    return { bids: [], lastUpdated: Date.now(), scraperBlocked: true };
  }
}

export function clearScraperCache(): void {
  Object.keys(scraperCache).forEach((key) => delete scraperCache[key]);
}
