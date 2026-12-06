import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { MarkdownText } from "@/components/markdown-text";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Search,
  Gavel,
  CalendarDays,
  Vote,
  DollarSign,
  Sparkles,
  Loader2,
  FileText,
  ExternalLink,
  MapPin,
  Clock,
  ArrowRight,
  Wifi,
  Users,
  CheckCircle,
  XCircle,
  Building,
  Bell,
  Send,
  TrendingUp,
  Landmark,
  BarChart3,
  Hash,
  Activity,
  Target,
  PenTool,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useIsDesktop } from "@/hooks/use-mobile";
import type { Decision, VotingRecord, CivicEvent } from "@shared/schema";

interface ScrapedMeeting {
  name: string;
  date: string;
  rawDate: string;
  agendaUrl: string | null;
  body: string;
  source: "granicus";
}

interface MeetingsResult {
  recentMeetings: ScrapedMeeting[];
  upcomingMeetings: ScrapedMeeting[];
  totalParsed: number;
}

interface ContractAward {
  id: number;
  title: string;
  vendor: string;
  amount: string;
  awardDate: string;
  department: string;
  category: string;
  description: string;
  term: string | null;
}

interface AlertItem {
  id: string;
  title: string;
  matchedTopics: string[];
  date: string;
}

type FeedItem =
  | { type: "event"; data: CivicEvent; sortDate: Date }
  | { type: "decision"; data: Decision; sortDate: Date }
  | { type: "meeting"; data: ScrapedMeeting; sortDate: Date }
  | { type: "contract"; data: ContractAward; sortDate: Date }
  | { type: "vote"; data: { issueTitle: string; records: VotingRecord[] }; sortDate: Date }
  | { type: "alert"; data: AlertItem; sortDate: Date };

function formatSimpleDate(dateStr: string): string {
  try {
    const d = dateStr.includes("-") && !dateStr.includes(",")
      ? new Date(dateStr + "T12:00:00")
      : new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const now = new Date();
    const diffDays = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Tomorrow";
    if (diffDays > 0 && diffDays <= 7) return `In ${diffDays} days`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return dateStr;
  }
}

function MeetingFeedCard({ meeting, compact }: { meeting: ScrapedMeeting; compact?: boolean }) {
  const [summary, setSummary] = useState("");
  const [summarizing, setSummarizing] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  const handleSummarize = async () => {
    if (summary) { setShowSummary(!showSummary); return; }
    setSummarizing(true);
    setShowSummary(true);
    try {
      const response = await fetch("/api/summarize-meeting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingTitle: `${meeting.body} - ${meeting.name}`, meetingDate: meeting.date, agendaUrl: meeting.agendaUrl }),
      });
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");
      const decoder = new TextDecoder();
      let fullText = "";
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.content) { fullText += event.content; setSummary(fullText); }
          } catch {}
        }
      }
    } catch { setSummary("Unable to summarize this meeting."); }
    finally { setSummarizing(false); }
  };

  return (
    <Card className="overflow-hidden h-full" data-testid={`feed-meeting-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}>
      <div className="h-1.5 bg-blue-500" />
      <div className={compact ? "p-4 space-y-2" : "p-5 space-y-3"}>
        <div className="flex items-start gap-4">
          <div className={`${compact ? "w-10 h-10 rounded-lg" : "w-12 h-12 rounded-xl"} bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0`}>
            <CalendarDays className={`${compact ? "w-5 h-5" : "w-6 h-6"} text-blue-600 dark:text-blue-400`} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 text-xs border-0 gap-1">
                <Wifi className="w-3 h-3" />
                Live Meeting
              </Badge>
              <span className="text-xs text-muted-foreground">{formatSimpleDate(meeting.date)}</span>
            </div>
            <h3 className={`font-bold ${compact ? "text-sm" : "text-base"} leading-snug`}>{meeting.body}</h3>
            <p className="text-sm text-muted-foreground mt-1">{meeting.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {meeting.agendaUrl && (
            <a
              href={meeting.agendaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-blue-600 dark:text-blue-400 font-medium min-h-[48px] lg:min-h-[36px] px-3 rounded-lg bg-blue-50 dark:bg-blue-900/20"
              data-testid={`link-agenda-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}
            >
              <FileText className="w-4 h-4" />
              View Agenda
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-11 lg:h-9 px-3 text-sm gap-1.5"
            onClick={handleSummarize}
            disabled={summarizing}
            data-testid={`button-summarize-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}
          >
            {summarizing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {summary ? (showSummary ? "Hide" : "Summary") : "Summarize"}
          </Button>
        </div>

        {showSummary && summary && (
          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 mt-2">
            <MarkdownText className="text-sm leading-relaxed">{summary}</MarkdownText>
          </div>
        )}
      </div>
    </Card>
  );
}

function DecisionFeedCard({ decision, compact }: { decision: Decision; compact?: boolean }) {
  return (
    <Link href="/decisions">
      <Card className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow h-full" data-testid={`feed-decision-${decision.id}`}>
        <div className="h-1.5 bg-amber-500" />
        <div className={compact ? "p-4" : "p-5"}>
          <div className="flex items-start gap-4">
            <div className={`${compact ? "w-10 h-10 rounded-lg" : "w-12 h-12 rounded-xl"} bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center flex-shrink-0`}>
              <Gavel className={`${compact ? "w-5 h-5" : "w-6 h-6"} text-amber-600 dark:text-amber-400`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 text-xs border-0">
                  {decision.type}
                </Badge>
                <span className="text-xs text-muted-foreground">{formatSimpleDate(decision.date)}</span>
              </div>
              <h3 className={`font-bold ${compact ? "text-sm" : "text-base"} leading-snug`}>{decision.title}</h3>
              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{decision.description}</p>
              {decision.publicCommentDeadline && (
                <div className="flex items-center gap-1.5 mt-2 text-sm text-amber-600 dark:text-amber-400">
                  <Clock className="w-4 h-4" />
                  Comment by {decision.publicCommentDeadline}
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}

function EventFeedCard({ event, compact }: { event: CivicEvent; compact?: boolean }) {
  return (
    <Link href="/calendar">
      <Card className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow h-full" data-testid={`feed-event-${event.id}`}>
        <div className="h-1.5 bg-green-500" />
        <div className={compact ? "p-4" : "p-5"}>
          <div className="flex items-start gap-4">
            <div className={`${compact ? "w-10 h-10 rounded-lg" : "w-12 h-12 rounded-xl"} bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0`}>
              <CalendarDays className={`${compact ? "w-5 h-5" : "w-6 h-6"} text-green-600 dark:text-green-400`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 text-xs border-0">
                  {event.type}
                </Badge>
                <span className="text-xs text-muted-foreground">{formatSimpleDate(event.date)}</span>
              </div>
              <h3 className={`font-bold ${compact ? "text-sm" : "text-base"} leading-snug`}>{event.title}</h3>
              {event.description && !compact && (
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{event.description}</p>
              )}
              <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground flex-wrap">
                {event.time && (
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {event.time}
                  </span>
                )}
                {event.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {event.location}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}

function ContractFeedCard({ award, compact }: { award: ContractAward; compact?: boolean }) {
  return (
    <Link href="/resources">
      <Card className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow h-full" data-testid={`feed-contract-${award.id}`}>
        <div className="h-1.5 bg-teal-500" />
        <div className={compact ? "p-4" : "p-5"}>
          <div className="flex items-start gap-4">
            <div className={`${compact ? "w-10 h-10 rounded-lg" : "w-12 h-12 rounded-xl"} bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center flex-shrink-0`}>
              <DollarSign className={`${compact ? "w-5 h-5" : "w-6 h-6"} text-teal-600 dark:text-teal-400`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge className="bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400 text-xs border-0">
                  Contract Award
                </Badge>
                <span className="text-sm font-bold text-teal-600 dark:text-teal-400">{award.amount}</span>
              </div>
              <h3 className={`font-bold ${compact ? "text-sm" : "text-base"} leading-snug`}>{award.title}</h3>
              <p className="text-sm text-muted-foreground mt-1">
                <Building className="w-3.5 h-3.5 inline mr-1" />
                {award.vendor} &middot; {award.department}
              </p>
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}

function VoteFeedCard({ issueTitle, records, compact }: { issueTitle: string; records: VotingRecord[]; compact?: boolean }) {
  const firstRecord = records[0];
  if (!firstRecord) return null;

  return (
    <Link href="/voting">
      <Card className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow h-full" data-testid={`feed-vote-${firstRecord.id}`}>
        <div className="h-1.5 bg-purple-500" />
        <div className={compact ? "p-4" : "p-5"}>
          <div className="flex items-start gap-4">
            <div className={`${compact ? "w-10 h-10 rounded-lg" : "w-12 h-12 rounded-xl"} bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center flex-shrink-0`}>
              <Vote className={`${compact ? "w-5 h-5" : "w-6 h-6"} text-purple-600 dark:text-purple-400`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 text-xs border-0">
                  Vote Result
                </Badge>
                <span className="text-xs text-muted-foreground">{firstRecord.date}</span>
              </div>
              <h3 className={`font-bold ${compact ? "text-sm" : "text-base"} leading-snug`}>{issueTitle}</h3>
              <p className="text-sm font-medium mt-2">{firstRecord.result}</p>
              <div className="flex items-center gap-3 mt-2 flex-wrap">
                {records.slice(0, compact ? 3 : 5).map((r) => (
                  <span key={r.id} className="inline-flex items-center gap-1 text-xs">
                    {r.vote.toLowerCase() === "yes" ? (
                      <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-500" />
                    )}
                    {r.commissioner.split(" ").pop()}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}

function AlertFeedCard({ alert, compact }: { alert: AlertItem; compact?: boolean }) {
  return (
    <Link href="/alerts">
      <Card className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow h-full" data-testid={`feed-alert-${alert.id}`}>
        <div className="h-1.5 bg-red-500" />
        <div className={compact ? "p-4" : "p-5"}>
          <div className="flex items-start gap-4">
            <div className={`${compact ? "w-10 h-10 rounded-lg" : "w-12 h-12 rounded-xl"} bg-red-100 dark:bg-red-900/30 flex items-center justify-center flex-shrink-0`}>
              <Bell className={`${compact ? "w-5 h-5" : "w-6 h-6"} text-red-600 dark:text-red-400`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 text-xs border-0 gap-1">
                  <Bell className="w-3 h-3" />
                  Alert
                </Badge>
                <span className="text-xs text-muted-foreground">{formatSimpleDate(alert.date)}</span>
              </div>
              <h3 className={`font-bold ${compact ? "text-sm" : "text-base"} leading-snug`}>{alert.title}</h3>
              {alert.matchedTopics.length > 0 && (
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  {alert.matchedTopics.map((topic) => (
                    <Badge key={topic} variant="outline" className="text-xs">
                      {topic}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}

const civicTools = [
  { title: "AI Research Engine", icon: Search, color: "bg-blue-100 dark:bg-blue-900/30", iconColor: "text-blue-600 dark:text-blue-400", href: "/research" },
  { title: "Smart Alerts", icon: Bell, color: "bg-amber-100 dark:bg-amber-900/30", iconColor: "text-amber-600 dark:text-amber-400", href: "/alerts" },
  { title: "Meeting Summarizer", icon: Landmark, color: "bg-green-100 dark:bg-green-900/30", iconColor: "text-green-600 dark:text-green-400", href: "/decisions" },
  { title: "Property Impact", icon: Building, color: "bg-purple-100 dark:bg-purple-900/30", iconColor: "text-purple-600 dark:text-purple-400", href: "/property" },
  { title: "Bid Match Pro", icon: Target, color: "bg-red-100 dark:bg-red-900/30", iconColor: "text-red-600 dark:text-red-400", href: "/business" },
  { title: "AI Grant Writer", icon: PenTool, color: "bg-teal-100 dark:bg-teal-900/30", iconColor: "text-teal-600 dark:text-teal-400", href: "/tools" },
  { title: "Voting Records", icon: Vote, color: "bg-indigo-100 dark:bg-indigo-900/30", iconColor: "text-indigo-600 dark:text-indigo-400", href: "/voting" },
  { title: "Civic Calendar", icon: CalendarDays, color: "bg-pink-100 dark:bg-pink-900/30", iconColor: "text-pink-600 dark:text-pink-400", href: "/calendar" },
  { title: "Budget Trends", icon: TrendingUp, color: "bg-orange-100 dark:bg-orange-900/30", iconColor: "text-orange-600 dark:text-orange-400", href: "/trends" },
  { title: "Email & Comment Writer", icon: PenTool, color: "bg-cyan-100 dark:bg-cyan-900/30", iconColor: "text-cyan-600 dark:text-cyan-400", href: "/tools" },
];

function CivicToolsRow() {
  return (
    <div data-testid="civic-tools-row">
      <div className="flex items-center justify-between px-1 mb-2">
        <h2 className="text-sm font-bold flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-primary" />
          AI Civic Tools
        </h2>
        <span className="text-xs text-muted-foreground">10 tools</span>
      </div>
      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
        {civicTools.map((tool) => (
          <Link key={tool.title} href={tool.href}>
            <div
              className="flex flex-col items-center gap-2 min-w-[80px] w-20 cursor-pointer group"
              data-testid={`tool-card-${tool.title.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <div className={`w-14 h-14 rounded-2xl ${tool.color} flex items-center justify-center group-hover:scale-105 transition-transform`}>
                <tool.icon className={`w-6 h-6 ${tool.iconColor}`} />
              </div>
              <span className="text-[11px] font-medium text-center leading-tight line-clamp-2">{tool.title}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function CommentCtaCard() {
  return (
    <Link href="/comment">
      <Card className="p-4 rounded-2xl hover-elevate cursor-pointer bg-primary/5 border-primary/20" data-testid="card-comment-cta">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
            <PenTool className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm">Share Your Voice</h3>
            <p className="text-sm text-muted-foreground">
              Comment on county decisions — summarized for commissioners before they vote.
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-primary flex-shrink-0" />
        </div>
      </Card>
    </Link>
  );
}

function CivicToolsGrid() {
  return (
    <div data-testid="civic-tools-grid">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="w-5 h-5 text-primary" />
        <h2 className="font-serif text-lg font-bold">AI Civic Tools</h2>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
        {civicTools.map((tool) => (
          <Link key={tool.title} href={tool.href}>
            <Card
              className="p-3 flex items-center gap-3 cursor-pointer hover:shadow-md hover:border-primary/30 transition-all h-full overflow-hidden"
              data-testid={`tool-card-${tool.title.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <div className={`w-10 h-10 rounded-xl ${tool.color} flex items-center justify-center flex-shrink-0`}>
                <tool.icon className={`w-5 h-5 ${tool.iconColor}`} />
              </div>
              <span className="text-sm font-medium leading-tight break-words min-w-0">{tool.title}</span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

function DesktopRightSidebar({ events, feedItems }: {
  events: CivicEvent[];
  feedItems: FeedItem[];
}) {
  const upcomingEvents = events.slice(0, 4);
  const alertItems = feedItems.filter(f => f.type === "alert").slice(0, 3);

  const trendingTopics = [
    { label: "County Budget FY2026", count: 14 },
    { label: "Water Infrastructure", count: 9 },
    { label: "School Board Zoning", count: 7 },
    { label: "Solar Farm Proposal", count: 5 },
    { label: "Road Resurfacing Plan", count: 4 },
  ];

  const totalMeetings = feedItems.filter(f => f.type === "meeting").length;
  const totalDecisions = feedItems.filter(f => f.type === "decision").length;
  const totalAlerts = feedItems.filter(f => f.type === "alert").length;

  return (
    <div className="hidden lg:block w-72 flex-shrink-0 space-y-4" data-testid="desktop-right-sidebar">
      <Card className="overflow-hidden">
        <div className="p-4 border-b">
          <h3 className="font-serif font-bold text-sm flex items-center gap-2">
            <Hash className="w-4 h-4 text-purple-600" />
            Trending Topics
          </h3>
        </div>
        <div className="p-3 space-y-1">
          {trendingTopics.map((topic) => (
            <Link key={topic.label} href={`/research?q=${encodeURIComponent(topic.label)}`}>
              <div className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors" data-testid={`sidebar-trending-${topic.label.toLowerCase().replace(/\s+/g, "-")}`}>
                <span className="text-sm truncate">{topic.label}</span>
                <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">{topic.count} items</span>
              </div>
            </Link>
          ))}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="p-4 border-b">
          <h3 className="font-serif font-bold text-sm flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-green-600" />
            Calendar Preview
          </h3>
        </div>
        <div className="divide-y">
          {upcomingEvents.length > 0 ? upcomingEvents.map((event) => (
            <Link key={event.id} href="/calendar">
              <div className="p-3 hover:bg-muted/50 cursor-pointer transition-colors" data-testid={`sidebar-event-${event.id}`}>
                <p className="text-xs font-semibold text-green-600 dark:text-green-400">{formatSimpleDate(event.date)}</p>
                <p className="text-sm font-medium mt-0.5 line-clamp-2">{event.title}</p>
                {event.time && (
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {event.time}
                  </p>
                )}
              </div>
            </Link>
          )) : (
            <div className="p-4 text-sm text-muted-foreground text-center">No upcoming events</div>
          )}
        </div>
        <Link href="/calendar">
          <div className="p-3 text-center border-t hover:bg-muted/50 cursor-pointer transition-colors">
            <span className="text-xs font-medium text-primary flex items-center justify-center gap-1">
              View Full Calendar <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </Link>
      </Card>

      <Card className="overflow-hidden">
        <div className="p-4 border-b">
          <h3 className="font-serif font-bold text-sm flex items-center gap-2">
            <Activity className="w-4 h-4 text-amber-600" />
            Your Civic Pulse
          </h3>
        </div>
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Meetings tracked</span>
            <span className="text-sm font-semibold" data-testid="text-pulse-meetings">{totalMeetings}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Decisions monitored</span>
            <span className="text-sm font-semibold" data-testid="text-pulse-decisions">{totalDecisions}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Active alerts</span>
            <span className="text-sm font-semibold" data-testid="text-pulse-alerts">{totalAlerts}</span>
          </div>
          <Link href="/trends">
            <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary cursor-pointer hover:underline" data-testid="sidebar-pulse-trends">
              <BarChart3 className="w-3.5 h-3.5" />
              View Budget Trends
            </div>
          </Link>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="p-4 border-b">
          <h3 className="font-serif font-bold text-sm flex items-center gap-2">
            <Bell className="w-4 h-4 text-red-500" />
            Active Alerts
          </h3>
        </div>
        {alertItems.length > 0 ? (
          <div className="divide-y">
            {alertItems.map((item) => {
              const alert = item.data as AlertItem;
              return (
                <Link key={alert.id} href="/alerts">
                  <div className="p-3 hover:bg-muted/50 cursor-pointer transition-colors" data-testid={`sidebar-alert-${alert.id}`}>
                    <p className="text-sm font-medium line-clamp-2">{alert.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{formatSimpleDate(alert.date)}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="p-4 text-sm text-muted-foreground text-center" data-testid="text-no-active-alerts">No active alerts</div>
        )}
        <Link href="/alerts">
          <div className="p-3 text-center border-t hover:bg-muted/50 cursor-pointer transition-colors">
            <span className="text-xs font-medium text-primary flex items-center justify-center gap-1">
              Manage Alerts <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </Link>
      </Card>

      <div className="text-center py-3">
        <p className="text-xs text-muted-foreground">
          Nonpartisan civic platform
        </p>
        <p className="text-xs text-muted-foreground">
          Facts over opinions
        </p>
      </div>
    </div>
  );
}

export default function Home() {
  const { data: decisions, isLoading: decisionsLoading } = useQuery<Decision[]>({ queryKey: ["/api/decisions"] });
  const { data: events, isLoading: eventsLoading } = useQuery<CivicEvent[]>({ queryKey: ["/api/civic-events"] });
  const { data: meetings, isLoading: meetingsLoading } = useQuery<MeetingsResult>({ queryKey: ["/api/scraped-meetings"] });
  const { data: awards } = useQuery<ContractAward[]>({ queryKey: ["/api/contract-awards"] });
  const { data: votingRecords } = useQuery<VotingRecord[]>({ queryKey: ["/api/voting-records"] });

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResult, setSearchResult] = useState("");
  const [searching, setSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isDesktop = useIsDesktop();

  const isLoading = decisionsLoading || eventsLoading || meetingsLoading;

  const feedItems: FeedItem[] = [];

  const upcomingEvents = events?.filter(e => new Date(e.date) >= new Date()) || [];
  upcomingEvents.forEach(e => {
    feedItems.push({ type: "event", data: e, sortDate: new Date(e.date + "T12:00:00") });
  });

  const upcomingDecisions = decisions?.filter(d => d.status === "upcoming") || [];
  upcomingDecisions.forEach(d => {
    const dt = new Date(d.date);
    feedItems.push({ type: "decision", data: d, sortDate: isNaN(dt.getTime()) ? new Date() : dt });
  });

  const upcomingMeetings = meetings?.upcomingMeetings || [];
  upcomingMeetings.forEach(m => {
    const d = new Date(m.date);
    feedItems.push({ type: "meeting", data: m, sortDate: isNaN(d.getTime()) ? new Date() : d });
  });

  awards?.slice(0, 3).forEach(a => {
    const d = new Date(a.awardDate);
    feedItems.push({ type: "contract", data: a, sortDate: isNaN(d.getTime()) ? new Date() : d });
  });

  if (votingRecords && votingRecords.length > 0) {
    const grouped: Record<string, VotingRecord[]> = {};
    votingRecords.forEach(r => {
      if (!grouped[r.issueTitle]) grouped[r.issueTitle] = [];
      grouped[r.issueTitle].push(r);
    });
    Object.entries(grouped).slice(0, 3).forEach(([title, records]) => {
      const d = new Date(records[0].date);
      feedItems.push({ type: "vote", data: { issueTitle: title, records }, sortDate: isNaN(d.getTime()) ? new Date() : d });
    });
  }

  const alertsFromDecisions: AlertItem[] = (decisions || [])
    .filter(d => d.publicCommentDeadline)
    .slice(0, 3)
    .map(d => ({
      id: `alert-decision-${d.id}`,
      title: `Comment deadline approaching: ${d.title}`,
      matchedTopics: [d.type],
      date: d.publicCommentDeadline || d.date,
    }));

  alertsFromDecisions.forEach(a => {
    const d = new Date(a.date);
    feedItems.push({ type: "alert", data: a, sortDate: isNaN(d.getTime()) ? new Date() : d });
  });

  feedItems.sort((a, b) => b.sortDate.getTime() - a.sortDate.getTime());

  const suggestedChips = [
    "Budget spending",
    "Next meeting",
    "Road projects",
    "Property taxes",
    "Contracts",
  ];

  const handleSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) return;
    setSearchQuery("");
    setSearchResult("");
    setSearching(true);
    setShowSearch(true);
    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery }),
      });
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");
      const decoder = new TextDecoder();
      let fullText = "";
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.content) { fullText += event.content; setSearchResult(fullText); }
          } catch {}
        }
      }
    } catch { setSearchResult("Unable to process your question right now. Please try again."); }
    finally { setSearching(false); }
  };

  const headlineItem = feedItems[0];
  const secondaryHeadlines = feedItems.slice(1, 3);
  const topStoryKeys = new Set([headlineItem, ...secondaryHeadlines].filter(Boolean).map(getFeedItemKey));

  const meetingItems = feedItems.filter(f => (f.type === "meeting" || f.type === "decision") && !topStoryKeys.has(getFeedItemKey(f)));
  const communityItems = feedItems.filter(f => (f.type === "event" || f.type === "alert") && !topStoryKeys.has(getFeedItemKey(f)));
  const businessItems = feedItems.filter(f => (f.type === "contract" || f.type === "vote") && !topStoryKeys.has(getFeedItemKey(f)));

  if (isDesktop) {
    return (
      <div className="h-full overflow-y-auto" ref={scrollRef} data-scroll-container>
        <div className="flex gap-6 px-6 py-5 max-w-[1400px] mx-auto">
          <div className="flex-1 min-w-0 space-y-6">
            <div className="newspaper-divider-double pt-4">
              <div className="flex items-center justify-between mb-1">
                <h1 className="font-serif text-3xl font-bold tracking-tight desktop-masthead" data-testid="text-masthead">
                  The GadsdenOne Record
                </h1>
                <div className="flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-primary" />
                  <span className="text-sm text-muted-foreground font-medium">Gadsden County, Florida</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground italic border-b pb-3 mb-4">
                Your AI-powered civic companion — Nonpartisan. Factual. Community-first.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2" data-testid="search-bar-desktop">
                <div className="flex-1 flex items-center gap-3 bg-muted/60 dark:bg-muted/30 rounded-xl px-4 h-12">
                  <Search className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") handleSearch(searchQuery); }}
                    placeholder="Ask about Gadsden County..."
                    className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    data-testid="input-home-search"
                    aria-label="Search Gadsden County civic information"
                  />
                </div>
                <Button
                  onClick={() => handleSearch(searchQuery)}
                  disabled={!searchQuery.trim() || searching}
                  className="h-12 w-12 rounded-xl flex-shrink-0"
                  data-testid="button-home-search"
                  aria-label="Submit search"
                >
                  {searching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                </Button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar" data-testid="search-chips">
                {suggestedChips.map((chip) => (
                  <button
                    key={chip}
                    onClick={() => handleSearch(chip)}
                    className="flex-shrink-0 px-3 py-1.5 rounded-full bg-muted/60 dark:bg-muted/30 text-xs font-medium hover:bg-muted transition-colors"
                    data-testid={`chip-${chip.replace(/\s+/g, "-").toLowerCase()}`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <CivicToolsGrid />

            <CommentCtaCard />

            {showSearch && (searchResult || searching) && (
              <Card className="p-5 rounded-xl" data-testid="card-search-result">
                {searching && !searchResult ? (
                  <div className="space-y-3">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-5/6" />
                  </div>
                ) : (
                  <div>
                    <MarkdownText className="text-sm leading-relaxed">{searchResult}</MarkdownText>
                    {searching && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground mt-3" />}
                  </div>
                )}
              </Card>
            )}

            {isLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Card key={i} className="p-5">
                    <div className="flex gap-4">
                      <Skeleton className="w-12 h-12 rounded-xl" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-5 w-3/4" />
                        <Skeleton className="h-4 w-full" />
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : feedItems.length > 0 ? (
              <>
                {headlineItem && (
                  <div className="newspaper-divider pt-4">
                    <h2 className="font-serif text-lg font-bold mb-3 flex items-center gap-2" data-testid="section-headline">
                      Top Stories
                    </h2>
                    <div className="space-y-4">
                      {renderFeedItem(headlineItem, false)}
                      {secondaryHeadlines.length > 0 && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          {secondaryHeadlines.map((item, i) => (
                            <div key={`secondary-${i}`}>
                              {renderFeedItem(item, true, `secondary-${i}`)}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {meetingItems.length > 0 && (
                  <div className="newspaper-divider pt-4">
                    <h2 className="font-serif text-lg font-bold mb-3 flex items-center gap-2" data-testid="section-meetings">
                      <Gavel className="w-5 h-5 text-amber-600" />
                      Meetings & Decisions
                    </h2>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {meetingItems.slice(0, 4).map((item, i) => (
                        <div key={`meeting-section-${i}`}>
                          {renderFeedItem(item, true)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {communityItems.length > 0 && (
                  <div className="newspaper-divider pt-4">
                    <h2 className="font-serif text-lg font-bold mb-3 flex items-center gap-2" data-testid="section-community">
                      <CalendarDays className="w-5 h-5 text-green-600" />
                      Community & Events
                    </h2>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {communityItems.slice(0, 4).map((item, i) => (
                        <div key={`community-section-${i}`}>
                          {renderFeedItem(item, true)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {businessItems.length > 0 && (
                  <div className="newspaper-divider pt-4">
                    <h2 className="font-serif text-lg font-bold mb-3 flex items-center gap-2" data-testid="section-business">
                      <DollarSign className="w-5 h-5 text-teal-600" />
                      Business & Contracts
                    </h2>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {businessItems.slice(0, 4).map((item, i) => (
                        <div key={`business-section-${i}`}>
                          {renderFeedItem(item, true)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <Card className="p-8 text-center">
                <CalendarDays className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-base text-muted-foreground">No updates yet. Check back soon!</p>
              </Card>
            )}
          </div>

          <DesktopRightSidebar
            events={upcomingEvents}
            feedItems={feedItems}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto pb-24" ref={scrollRef} data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2" data-testid="search-bar-link">
            <div className="flex-1 flex items-center gap-3 bg-muted/60 dark:bg-muted/30 rounded-2xl px-4 h-14">
              <Search className="w-5 h-5 text-muted-foreground flex-shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleSearch(searchQuery); }}
                placeholder="Ask about Gadsden County..."
                className="flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
                data-testid="input-home-search"
                aria-label="Search Gadsden County civic information"
              />
            </div>
            <Button
              onClick={() => handleSearch(searchQuery)}
              disabled={!searchQuery.trim() || searching}
              className="h-14 w-14 rounded-2xl flex-shrink-0"
              data-testid="button-home-search"
              aria-label="Submit search"
            >
              {searching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </Button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar" data-testid="search-chips">
            {suggestedChips.map((chip) => (
              <button
                key={chip}
                onClick={() => handleSearch(chip)}
                className="flex-shrink-0 px-4 py-2.5 rounded-full bg-muted/60 dark:bg-muted/30 text-sm font-medium hover:bg-muted transition-colors min-h-[48px]"
                data-testid={`chip-${chip.replace(/\s+/g, "-").toLowerCase()}`}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        <CivicToolsRow />

        <CommentCtaCard />

        {showSearch && (searchResult || searching) && (
          <Card className="p-5 rounded-2xl" data-testid="card-search-result">
            {searching && !searchResult ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ) : (
              <div>
                <MarkdownText className="text-sm leading-relaxed">{searchResult}</MarkdownText>
                {searching && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground mt-3" />}
              </div>
            )}
          </Card>
        )}

        <div className="flex items-center gap-2 px-1">
          <MapPin className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Gadsden County, Florida</span>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="p-5">
                <div className="flex gap-4">
                  <Skeleton className="w-12 h-12 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : feedItems.length > 0 ? (
          <div className="space-y-4">
            {feedItems.map((item, i) => {
              switch (item.type) {
                case "meeting":
                  return <MeetingFeedCard key={`meeting-${i}`} meeting={item.data} />;
                case "decision":
                  return <DecisionFeedCard key={`decision-${item.data.id}`} decision={item.data} />;
                case "event":
                  return <EventFeedCard key={`event-${item.data.id}`} event={item.data} />;
                case "contract":
                  return <ContractFeedCard key={`contract-${item.data.id}`} award={item.data} />;
                case "vote":
                  return <VoteFeedCard key={`vote-${item.data.issueTitle}`} issueTitle={item.data.issueTitle} records={item.data.records} />;
                case "alert":
                  return <AlertFeedCard key={`alert-${item.data.id}`} alert={item.data} />;
                default:
                  return null;
              }
            })}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <CalendarDays className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-base text-muted-foreground">No updates yet. Check back soon!</p>
          </Card>
        )}

        <p className="text-center text-xs text-muted-foreground pt-2 pb-4">
          Nonpartisan civic platform. Facts over opinions.
        </p>
      </div>
    </div>
  );
}

function getFeedItemKey(item: FeedItem): string {
  switch (item.type) {
    case "meeting":
      return `meeting-${item.data.name}-${item.data.date}`;
    case "decision":
      return `decision-${item.data.id}`;
    case "event":
      return `event-${item.data.id}`;
    case "contract":
      return `contract-${item.data.id}`;
    case "vote":
      return `vote-${item.data.issueTitle}`;
    case "alert":
      return `alert-${item.data.id}`;
    default:
      return `item-${String(Date.now())}`;
  }
}

function renderFeedItem(item: FeedItem, compact: boolean = false, keyPrefix?: string) {
  const key = keyPrefix ? `${keyPrefix}-${getFeedItemKey(item)}` : getFeedItemKey(item);
  switch (item.type) {
    case "meeting":
      return <MeetingFeedCard key={key} meeting={item.data} compact={compact} />;
    case "decision":
      return <DecisionFeedCard key={key} decision={item.data} compact={compact} />;
    case "event":
      return <EventFeedCard key={key} event={item.data} compact={compact} />;
    case "contract":
      return <ContractFeedCard key={key} award={item.data} compact={compact} />;
    case "vote":
      return <VoteFeedCard key={key} issueTitle={item.data.issueTitle} records={item.data.records} compact={compact} />;
    case "alert":
      return <AlertFeedCard key={key} alert={item.data} compact={compact} />;
    default:
      return null;
  }
}
