import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CalendarDays,
  Clock,
  MapPin,
  AlertCircle,
  Landmark,
  FileText,
  ExternalLink,
  Wifi,
  Filter,
  Bell,
} from "lucide-react";
import type { CivicEvent } from "@shared/schema";

interface ScrapedMeeting {
  name: string;
  date: string;
  rawDate: string;
  agendaUrl: string | null;
  body: string;
  source: "granicus";
}

interface ScrapedMeetingsResult {
  recentMeetings: ScrapedMeeting[];
  upcomingMeetings: ScrapedMeeting[];
  totalParsed: number;
}

const typeColors: Record<string, { bg: string; text: string; border: string }> = {
  commission: { bg: "bg-chart-1/10", text: "text-chart-1", border: "border-chart-1/20" },
  planning: { bg: "bg-chart-2/10", text: "text-chart-2", border: "border-chart-2/20" },
  workshop: { bg: "bg-chart-3/10", text: "text-chart-3", border: "border-chart-3/20" },
  town_hall: { bg: "bg-chart-4/10", text: "text-chart-4", border: "border-chart-4/20" },
  deadline: { bg: "bg-chart-5/10", text: "text-chart-5", border: "border-chart-5/20" },
};

const typeIcons: Record<string, typeof Landmark> = {
  commission: Landmark,
  planning: Landmark,
  workshop: Landmark,
  town_hall: Landmark,
  deadline: AlertCircle,
};

const typeLabels: Record<string, string> = {
  commission: "Commission",
  planning: "Planning & Zoning",
  workshop: "Workshop",
  town_hall: "Town Hall",
  deadline: "Deadline",
};

function parseDate(dateStr: string): Date | null {
  try {
    // Try YYYY-MM-DD format (civic events)
    if (dateStr.includes("-") && !dateStr.includes(",")) {
      return new Date(dateStr + "T00:00:00");
    }
    // Try "Tue, Feb 17, 2026, 11:00 AM" format (scraped meetings)
    return new Date(dateStr);
  } catch {
    return null;
  }
}

function formatDate(dateStr: string): string {
  const date = parseDate(dateStr);
  if (!date || isNaN(date.getTime())) {
    return dateStr;
  }
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getMonthYear(dateStr: string): string {
  const date = parseDate(dateStr);
  if (!date || isNaN(date.getTime())) {
    return dateStr;
  }
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function groupByMonth(events: (CivicEvent | (ScrapedMeeting & { isScraped: true }))[]) {
  const grouped: Record<
    string,
    (CivicEvent | (ScrapedMeeting & { isScraped: true }))[]
  > = {};

  events.forEach((event) => {
    const date = event.date;
    const month = getMonthYear(date);
    if (!grouped[month]) {
      grouped[month] = [];
    }
    grouped[month].push(event);
  });

  // Sort events within each month by date
  Object.keys(grouped).forEach((month) => {
    grouped[month].sort((a, b) => {
      const dateA = parseDate(a.date);
      const dateB = parseDate(b.date);
      if (!dateA || !dateB) return 0;
      return dateA.getTime() - dateB.getTime();
    });
  });

  return grouped;
}

function EventCard({ event }: { event: CivicEvent }) {
  const colorClass = typeColors[event.type] || typeColors.commission;
  const Icon = typeIcons[event.type] || Landmark;

  return (
    <Card
      className={`p-4 hover-elevate ${colorClass.bg}`}
      data-testid={`card-event-${event.id}`}
    >
      <div className="flex gap-3">
        <div
          className={`w-10 h-10 rounded-md flex-shrink-0 flex items-center justify-center ${colorClass.bg} ${colorClass.text}`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 space-y-2 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <h3 className="font-semibold text-sm">{event.title}</h3>
            <Badge
              variant="secondary"
              className="text-xs flex-shrink-0"
              data-testid={`badge-type-${event.id}`}
            >
              {typeLabels[event.type] || event.type}
            </Badge>
          </div>

          {event.description && (
            <p className="text-sm text-muted-foreground leading-relaxed">
              {event.description}
            </p>
          )}

          {event.reminderNote && (
            <div className="bg-chart-5/10 text-chart-5 rounded-md p-2 mt-2 flex gap-2">
              <Bell className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <p className="text-sm font-medium leading-relaxed">
                {event.reminderNote}
              </p>
            </div>
          )}

          <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
            <span className="flex items-center gap-1" data-testid={`text-date-${event.id}`}>
              <CalendarDays className="w-3 h-3" />
              {formatDate(event.date)}
            </span>
            {event.time && (
              <span className="flex items-center gap-1" data-testid={`text-time-${event.id}`}>
                <Clock className="w-3 h-3" />
                {event.time}
              </span>
            )}
            {event.location && (
              <span className="flex items-center gap-1" data-testid={`text-location-${event.id}`}>
                <MapPin className="w-3 h-3" />
                {event.location}
              </span>
            )}
          </div>

          {event.agendaUrl && (
            <a
              href={event.agendaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-chart-1 hover:underline min-h-[48px]"
              data-testid={`link-agenda-${event.id}`}
            >
              <FileText className="w-3 h-3" />
              View Agenda
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}

function ScrapedMeetingCard({ meeting }: { meeting: ScrapedMeeting }) {
  return (
    <Card
      className="p-4 hover-elevate bg-chart-2/10"
      data-testid={`card-scraped-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}
    >
      <div className="flex gap-3">
        <div className="w-10 h-10 rounded-md flex-shrink-0 flex items-center justify-center bg-chart-2/10 text-chart-2">
          <Wifi className="w-5 h-5" />
        </div>
        <div className="flex-1 space-y-2 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <h3 className="font-semibold text-sm">{meeting.body || meeting.name}</h3>
            <Badge
              variant="outline"
              className="text-xs flex-shrink-0 gap-1 border-chart-2 text-chart-2"
              data-testid={`badge-live-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}
            >
              <Wifi className="w-2.5 h-2.5" />
              Live
            </Badge>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
            <span
              className="flex items-center gap-1"
              data-testid={`text-meeting-date-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}
            >
              <CalendarDays className="w-3 h-3" />
              {formatDate(meeting.date)}
            </span>
          </div>
          {meeting.agendaUrl && (
            <a
              href={meeting.agendaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-chart-1 hover:underline min-h-[48px]"
              data-testid={`link-meeting-agenda-${meeting.name.replace(/\s+/g, "-").toLowerCase()}`}
            >
              <FileText className="w-3 h-3" />
              View Agenda
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function Calendar() {
  const [selectedType, setSelectedType] = useState<string>("all");

  const { data: civicEvents, isLoading: eventsLoading } = useQuery<CivicEvent[]>({
    queryKey: ["/api/civic-events"],
  });

  const { data: scrapedMeetings, isLoading: meetingsLoading } =
    useQuery<ScrapedMeetingsResult>({
      queryKey: ["/api/scraped-meetings"],
    });

  const isLoading = eventsLoading || meetingsLoading;

  // Filter events by type
  const filteredEvents = civicEvents?.filter((event) => {
    if (selectedType === "all") return true;
    return event.type === selectedType;
  }) || [];

  // Merge and sort all events
  const allEvents = [
    ...filteredEvents,
    ...(scrapedMeetings?.upcomingMeetings.map((m) => ({
      ...m,
      isScraped: true as const,
    })) || []),
  ].sort((a, b) => {
    const dateA = parseDate(a.date);
    const dateB = parseDate(b.date);
    if (!dateA || !dateB) return 0;
    return dateA.getTime() - dateB.getTime();
  });

  const recentMeetings = scrapedMeetings?.recentMeetings.slice(0, 10) || [];

  const groupedEvents = groupByMonth(allEvents);
  const monthKeys = Object.keys(groupedEvents).sort((a, b) => {
    // Parse month-year strings and compare
    const dateA = new Date(a);
    const dateB = new Date(b);
    return dateA.getTime() - dateB.getTime();
  });

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold" data-testid="text-calendar-title">
            Calendar
          </h1>
          <p className="text-sm text-muted-foreground">
            All upcoming meetings, deadlines, and events in one place. Never miss
            a chance to participate.
          </p>
          {scrapedMeetings && scrapedMeetings.totalParsed > 0 && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Badge
                variant="outline"
                className="gap-1 text-xs border-chart-2 text-chart-2"
              >
                <Wifi className="w-2.5 h-2.5" />
                Live Data
              </Badge>
              <span>
                {scrapedMeetings.totalParsed} meetings from Granicus
              </span>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <Select value={selectedType} onValueChange={setSelectedType}>
            <SelectTrigger className="w-[220px] min-h-[48px]" data-testid="select-filter">
              <Filter className="w-4 h-4 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Events</SelectItem>
              <SelectItem value="commission">Commission Meetings</SelectItem>
              <SelectItem value="planning">Planning & Zoning</SelectItem>
              <SelectItem value="workshop">Workshops</SelectItem>
              <SelectItem value="town_hall">Town Halls</SelectItem>
              <SelectItem value="deadline">Deadlines</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-8">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="p-4">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-1/4" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </Card>
            ))
          ) : monthKeys.length > 0 ? (
            monthKeys.map((monthKey) => (
              <div key={monthKey} className="space-y-3">
                <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  <CalendarDays className="w-4 h-4" />
                  {monthKey}
                </h2>
                <div className="space-y-3 pl-6 border-l-2 border-muted">
                  {groupedEvents[monthKey].map((event) => (
                    <div key={`${event.date}-${"body" in event ? event.body : ""}${"title" in event ? event.title : ""}`}>
                      {"isScraped" in event ? (
                        <ScrapedMeetingCard meeting={event as ScrapedMeeting} />
                      ) : (
                        <EventCard event={event as CivicEvent} />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <Card className="p-8 text-center">
              <CalendarDays className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">
                {selectedType !== "all"
                  ? `No ${typeLabels[selectedType]?.toLowerCase() || "events"} scheduled.`
                  : "The county hasn't posted any upcoming meetings yet. New meetings appear here automatically as soon as they're published."}
              </p>
            </Card>
          )}

          {!isLoading && recentMeetings.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Recent Meetings
              </h2>
              <p className="text-sm text-muted-foreground -mt-1">
                Meetings that already happened — view the agenda to see what was discussed.
              </p>
              <div className="space-y-3 pl-6 border-l-2 border-muted">
                {recentMeetings.map((meeting) => (
                  <ScrapedMeetingCard
                    key={`${meeting.date}-${meeting.agendaUrl}`}
                    meeting={meeting}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
