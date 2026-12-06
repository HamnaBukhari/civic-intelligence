import { useQuery } from "@tanstack/react-query";
import { MarkdownText } from "@/components/markdown-text";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Landmark,
  Calendar,
  MapPin,
  Clock,
  Users,
  FileText,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  HandHelping,
  Wifi,
  ExternalLink,
  Sparkles,
  Loader2,
  X,
} from "lucide-react";
import { useState } from "react";
import { ProcessTimeline, ProcessExplainerFull } from "@/components/process-explainer";
import type { Decision } from "@shared/schema";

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
  lastUpdated: number;
  source: string;
}

const typeColors: Record<string, string> = {
  vote: "bg-chart-1/10 text-chart-1 dark:bg-chart-1/15",
  ordinance: "bg-chart-4/10 text-chart-4 dark:bg-chart-4/15",
  hearing: "bg-chart-3/10 text-chart-3 dark:bg-chart-3/15",
  zoning: "bg-chart-2/10 text-chart-2 dark:bg-chart-2/15",
  budget: "bg-chart-5/10 text-chart-5 dark:bg-chart-5/15",
};

const typeIcons: Record<string, typeof Landmark> = {
  vote: Users,
  ordinance: FileText,
  hearing: Landmark,
  zoning: MapPin,
  budget: AlertCircle,
};

function DecisionCard({ decision }: { decision: Decision }) {
  const [showActions, setShowActions] = useState(false);
  const Icon = typeIcons[decision.type] || Landmark;
  const colorClass = typeColors[decision.type] || typeColors.vote;
  const actions = (decision.actionSteps as string[] | null) || [];

  return (
    <Card className="p-4 hover-elevate" data-testid={`card-decision-${decision.id}`}>
      <div className="flex gap-3">
        <div className={`w-10 h-10 rounded-md flex-shrink-0 flex items-center justify-center ${colorClass}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 space-y-2 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <h3 className="font-semibold text-sm">{decision.title}</h3>
            <Badge variant="secondary" className="text-xs flex-shrink-0">
              {decision.type}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {decision.description}
          </p>

          {decision.processStage && (
            <ProcessTimeline currentStage={decision.processStage} />
          )}

          <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {decision.date}
            </span>
            {decision.department && (
              <span className="flex items-center gap-1">
                <Landmark className="w-3 h-3" />
                {decision.department}
              </span>
            )}
            {decision.location && (
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {decision.location}
              </span>
            )}
          </div>
          {decision.publicCommentDeadline && (
            <div className="flex items-center gap-1 text-sm text-chart-3">
              <Clock className="w-3 h-3" />
              Public comment by: {decision.publicCommentDeadline}
            </div>
          )}
          {decision.impact && (
            <div className="bg-muted/50 rounded-md p-2 mt-1">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Impact:</span> {decision.impact}
              </p>
            </div>
          )}

          {actions.length > 0 && (
            <div className="mt-1">
              <button
                onClick={() => setShowActions(!showActions)}
                className="flex items-center gap-1 text-sm font-medium text-chart-1 hover:underline min-h-[48px]"
                data-testid={`button-actions-${decision.id}`}
              >
                <HandHelping className="w-3 h-3" />
                What You Can Do
                {showActions ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              {showActions && (
                <div className="mt-2 bg-chart-1/5 dark:bg-chart-1/10 rounded-md p-3 space-y-1.5">
                  {actions.map((action, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="text-xs font-bold text-chart-1 mt-0.5 flex-shrink-0">
                        {i + 1}.
                      </span>
                      <p className="text-sm text-foreground/80 leading-relaxed">
                        {action}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function MeetingCard({ meeting }: { meeting: ScrapedMeeting }) {
  const [summary, setSummary] = useState("");
  const [summarizing, setSummarizing] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  const handleSummarize = async () => {
    if (summary) { setShowSummary(!showSummary); return; }
    setSummarizing(true);
    setShowSummary(true);
    setSummary("");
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
    } catch { setSummary("Unable to summarize this meeting. Please try again."); }
    finally { setSummarizing(false); }
  };

  return (
    <Card className="p-4 hover-elevate" data-testid={`card-meeting-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}>
      <div className="flex gap-3">
        <div className="w-10 h-10 rounded-md flex-shrink-0 flex items-center justify-center bg-chart-1/10 text-chart-1 dark:bg-chart-1/15">
          <Landmark className="w-5 h-5" />
        </div>
        <div className="flex-1 space-y-2 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <h3 className="font-semibold text-sm">{meeting.body}</h3>
            <Badge variant="outline" className="text-xs flex-shrink-0 gap-1 border-green-300 text-green-700 dark:text-green-400">
              <Wifi className="w-2.5 h-2.5" />
              Live
            </Badge>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {meeting.date}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {meeting.agendaUrl && (
              <a
                href={meeting.agendaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-chart-1 hover:underline min-h-[48px]"
                data-testid={`link-agenda-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}
              >
                <FileText className="w-3 h-3" />
                View Agenda
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="min-h-[48px] px-3 text-sm gap-1"
              onClick={handleSummarize}
              disabled={summarizing}
              data-testid={`button-summarize-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}
            >
              {summarizing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              {summary ? (showSummary ? "Hide Summary" : "Show Summary") : "AI Summary"}
            </Button>
          </div>
          {showSummary && summary && (
            <div className="bg-chart-4/5 dark:bg-chart-4/10 border border-chart-4/20 rounded-md p-3 mt-2">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1 text-sm font-medium text-chart-4">
                  <Sparkles className="w-3 h-3" />
                  AI Meeting Summary
                </div>
                <button onClick={() => setShowSummary(false)} className="text-muted-foreground hover:text-foreground" data-testid={`button-close-summary-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}>
                  <X className="w-3 h-3" />
                </button>
              </div>
              <MarkdownText className="text-xs leading-relaxed text-foreground/80">{summary}</MarkdownText>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function Decisions() {
  const { data: decisions, isLoading: decisionsLoading } = useQuery<Decision[]>({
    queryKey: ["/api/decisions"],
  });

  const { data: meetings, isLoading: meetingsLoading } = useQuery<MeetingsResult>({
    queryKey: ["/api/scraped-meetings"],
  });

  const upcoming = decisions?.filter((d) => d.status === "upcoming") || [];
  const inProgress = decisions?.filter((d) => d.status === "in_progress") || [];
  const completed = decisions?.filter((d) => d.status === "completed") || [];

  const upcomingMeetings = meetings?.upcomingMeetings || [];
  const recentMeetings = meetings?.recentMeetings || [];

  const isLoading = decisionsLoading || meetingsLoading;

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold" data-testid="text-decisions-title">
            Decisions
          </h1>
          <p className="text-sm text-muted-foreground">
            Track upcoming votes, ordinances, hearings, and zoning changes.
            See where each decision is in the process and how you can participate.
          </p>
          {meetings && meetings.totalParsed > 0 && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Badge variant="outline" className="gap-1 text-xs border-green-300 text-green-700 dark:text-green-400">
                <Wifi className="w-2.5 h-2.5" />
                Live Data
              </Badge>
              <span>
                {meetings.totalParsed} meetings from Granicus
                {meetings.lastUpdated && (
                  <> &middot; Updated {new Date(meetings.lastUpdated).toLocaleTimeString()}</>
                )}
              </span>
            </div>
          )}
        </div>

        <ProcessExplainerFull />

        <Tabs defaultValue="upcoming">
          <TabsList className="h-auto flex-wrap" data-testid="tabs-decisions">
            <TabsTrigger value="upcoming" className="min-h-[48px]" data-testid="tab-upcoming">
              Upcoming ({upcoming.length + upcomingMeetings.length})
            </TabsTrigger>
            <TabsTrigger value="meetings" className="min-h-[48px]" data-testid="tab-meetings">
              Recent ({recentMeetings.length})
            </TabsTrigger>
            <TabsTrigger value="in_progress" className="min-h-[48px]" data-testid="tab-in-progress">
              In Progress ({inProgress.length})
            </TabsTrigger>
            <TabsTrigger value="completed" className="min-h-[48px]" data-testid="tab-completed">
              Done ({completed.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="mt-4 space-y-3">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Card key={i} className="p-4">
                  <div className="flex gap-3">
                    <Skeleton className="w-10 h-10 rounded-md" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                </Card>
              ))
            ) : (
              <>
                {upcomingMeetings.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                      <Wifi className="w-3 h-3 text-green-500" />
                      Upcoming Meetings (Live from Granicus)
                    </h3>
                    {upcomingMeetings.map((m, i) => (
                      <MeetingCard key={`meeting-${i}`} meeting={m} />
                    ))}
                  </div>
                )}
                {upcoming.length > 0 && (
                  <div className="space-y-3">
                    {upcomingMeetings.length > 0 && (
                      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mt-4">
                        Tracked Decisions
                      </h3>
                    )}
                    {upcoming.map((d) => <DecisionCard key={d.id} decision={d} />)}
                  </div>
                )}
                {upcoming.length === 0 && upcomingMeetings.length === 0 && (
                  <Card className="p-8 text-center">
                    <Landmark className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      No upcoming decisions at this time.
                    </p>
                  </Card>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="meetings" className="mt-4 space-y-3">
            {meetingsLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Card key={i} className="p-4">
                  <div className="flex gap-3">
                    <Skeleton className="w-10 h-10 rounded-md" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-full" />
                    </div>
                  </div>
                </Card>
              ))
            ) : recentMeetings.length > 0 ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Recent county meetings with agenda links from Granicus. Click "View Agenda" to see full meeting details.
                </p>
                {recentMeetings.map((m, i) => (
                  <MeetingCard key={`recent-${i}`} meeting={m} />
                ))}
              </>
            ) : (
              <Card className="p-8 text-center">
                <p className="text-sm text-muted-foreground">No recent meeting data available.</p>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="in_progress" className="mt-4 space-y-3">
            {inProgress.length > 0 ? (
              inProgress.map((d) => <DecisionCard key={d.id} decision={d} />)
            ) : (
              <Card className="p-8 text-center">
                <p className="text-sm text-muted-foreground">No items currently in progress.</p>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="completed" className="mt-4 space-y-3">
            {completed.length > 0 ? (
              completed.map((d) => <DecisionCard key={d.id} decision={d} />)
            ) : (
              <Card className="p-8 text-center">
                <p className="text-sm text-muted-foreground">No completed decisions yet.</p>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
