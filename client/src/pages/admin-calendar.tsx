import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  CalendarDays,
  Clock,
  MapPin,
  RefreshCw,
  CheckCircle2,
  CalendarX2,
  Loader2,
  Upload,
  ExternalLink,
} from "lucide-react";
import { SiGooglecalendar } from "react-icons/si";

interface CalendarEvent {
  googleEventId: string;
  title: string;
  description: string | null;
  location: string | null;
  date: string;
  time: string | null;
  startIso: string;
  htmlLink: string | null;
  published: boolean;
}

interface CalendarEventsResponse {
  configured: boolean;
  connected: boolean;
  email: string | null;
  calendarId?: string;
  syncUpdated?: number;
  syncRemoved?: number;
  events: CalendarEvent[];
}

interface CalendarListResponse {
  calendars: { id: string; summary: string; primary: boolean }[];
  selected: string;
}

const TYPE_OPTIONS = [
  { value: "commission", label: "Commission Meeting" },
  { value: "planning", label: "Planning & Zoning" },
  { value: "workshop", label: "Workshop" },
  { value: "town_hall", label: "Town Hall" },
  { value: "deadline", label: "Deadline" },
];

function EventRow({ event }: { event: CalendarEvent }) {
  const { toast } = useToast();
  const [type, setType] = useState("commission");

  const publishMutation = useMutation({
    mutationFn: async () =>
      apiRequest("POST", "/api/admin/calendar/publish", {
        eventId: event.googleEventId,
        type,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/calendar/events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/civic-events"] });
      toast({ title: "Event published", description: "Citizens can now see it on the Civic Calendar." });
    },
    onError: (e: any) =>
      toast({ title: "Could not publish", description: e.message, variant: "destructive" }),
  });

  const unpublishMutation = useMutation({
    mutationFn: async () =>
      apiRequest("DELETE", `/api/admin/calendar/publish/${encodeURIComponent(event.googleEventId)}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/calendar/events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/civic-events"] });
      toast({ title: "Event unpublished", description: "It was removed from the public Civic Calendar." });
    },
    onError: (e: any) =>
      toast({ title: "Could not unpublish", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="rounded-lg border p-4 space-y-3" data-testid={`card-gcal-event-${event.googleEventId}`}>
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <p className="font-semibold text-sm">{event.title}</p>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
            <span className="flex items-center gap-1">
              <CalendarDays className="w-3 h-3" />
              {event.date}
            </span>
            {event.time && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {event.time}
              </span>
            )}
            {event.location && (
              <span className="flex items-center gap-1 truncate max-w-[240px]">
                <MapPin className="w-3 h-3 shrink-0" />
                {event.location}
              </span>
            )}
          </div>
        </div>
        {event.published ? (
          <Badge className="bg-green-600 text-white shrink-0 gap-1" data-testid={`badge-published-${event.googleEventId}`}>
            <CheckCircle2 className="w-3 h-3" />
            Published
          </Badge>
        ) : (
          <Badge variant="secondary" className="shrink-0" data-testid={`badge-unpublished-${event.googleEventId}`}>
            Not published
          </Badge>
        )}
      </div>

      {event.description && (
        <p className="text-xs text-muted-foreground line-clamp-2">{event.description}</p>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        {event.published ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => unpublishMutation.mutate()}
            disabled={unpublishMutation.isPending}
            data-testid={`button-unpublish-${event.googleEventId}`}
          >
            {unpublishMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
            ) : (
              <CalendarX2 className="w-3.5 h-3.5 mr-1.5" />
            )}
            Unpublish
          </Button>
        ) : (
          <>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="w-[190px] h-9" data-testid={`select-type-${event.googleEventId}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPE_OPTIONS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              onClick={() => publishMutation.mutate()}
              disabled={publishMutation.isPending}
              data-testid={`button-publish-${event.googleEventId}`}
            >
              {publishMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5 mr-1.5" />
              )}
              Publish to Civic Calendar
            </Button>
          </>
        )}
        {event.htmlLink && (
          <a
            href={event.htmlLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline ml-auto"
            data-testid={`link-gcal-${event.googleEventId}`}
          >
            View in Google Calendar
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
}

export default function AdminCalendar() {
  const { toast } = useToast();
  const { data, isLoading, isFetching, refetch, error } = useQuery<CalendarEventsResponse>({
    queryKey: ["/api/admin/calendar/events"],
    // Google Calendar data should stay current: refetch when returning to the
    // page or window, and poll every 2 minutes while the page is open.
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchOnMount: "always",
    refetchInterval: 2 * 60_000,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("connected") === "1") {
      toast({ title: "Google Calendar connected", description: "Upcoming events are shown below." });
      window.history.replaceState({}, "", "/admin/calendar");
    } else if (params.get("error")) {
      const err = params.get("error");
      toast({
        title: "Could not connect Google Calendar",
        description:
          err === "not_configured"
            ? "Google OAuth credentials are not configured."
            : err === "denied"
              ? "Authorization was cancelled."
              : "Something went wrong during authorization. Try again.",
        variant: "destructive",
      });
      window.history.replaceState({}, "", "/admin/calendar");
    }
  }, [toast]);

  const disconnectMutation = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/admin/calendar/disconnect"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/calendar/events"] });
      toast({ title: "Google Calendar disconnected", description: "Published events remain on the Civic Calendar." });
    },
    onError: (e: any) =>
      toast({ title: "Could not disconnect", description: e.message, variant: "destructive" }),
  });

  const connected = data?.connected ?? false;
  const configured = data?.configured ?? false;
  const events = data?.events ?? [];

  const { data: calendarList } = useQuery<CalendarListResponse>({
    queryKey: ["/api/admin/calendar/calendars"],
    enabled: connected,
  });

  const selectCalendarMutation = useMutation({
    mutationFn: async (calendarId: string) =>
      apiRequest("POST", "/api/admin/calendar/select", { calendarId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/calendar/events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/calendar/calendars"] });
    },
    onError: (e: any) =>
      toast({ title: "Could not switch calendar", description: e.message, variant: "destructive" }),
  });

  useEffect(() => {
    const updated = data?.syncUpdated ?? 0;
    const removed = data?.syncRemoved ?? 0;
    if (updated > 0 || removed > 0) {
      queryClient.invalidateQueries({ queryKey: ["/api/civic-events"] });
      toast({
        title: "Published events synced with Google",
        description: [
          updated > 0 ? `${updated} updated` : null,
          removed > 0 ? `${removed} removed (deleted in Google)` : null,
        ]
          .filter(Boolean)
          .join(" • "),
      });
    }
  }, [data?.syncUpdated, data?.syncRemoved, toast]);
  const publishedCount = events.filter((e) => e.published).length;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <SiGooglecalendar className="w-5 h-5 text-primary" />
            Google Calendar Sync
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="space-y-2" data-testid="text-calendar-error">
              <p className="text-sm text-destructive">Could not load Google Calendar events.</p>
              {error instanceof Error && error.message && (
                <p className="text-xs text-muted-foreground max-w-lg break-words">
                  {(() => {
                    // Errors arrive as "502: {\"error\":\"...\"}" — extract the message.
                    const m = error.message.match(/^\d{3}:\s*([\s\S]*)$/);
                    const body = m ? m[1] : error.message;
                    try {
                      return JSON.parse(body).error || body;
                    } catch {
                      return body;
                    }
                  })()}
                </p>
              )}
            </div>
          ) : !connected ? (
            <div className="text-center py-8 space-y-4" data-testid="text-calendar-not-connected">
              <SiGooglecalendar className="w-10 h-10 mx-auto text-muted-foreground" />
              <p className="font-medium text-sm">Google Calendar is not connected</p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Connect a Google account to pull its upcoming events here for review. Nothing is
                shown to citizens until you explicitly publish an event to the Civic Calendar.
              </p>
              {configured ? (
                <Button asChild data-testid="button-connect-calendar">
                  <a href="/api/admin/calendar/connect">
                    <SiGooglecalendar className="w-4 h-4 mr-2" />
                    Connect Google Calendar
                  </a>
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  Google OAuth credentials (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) are not
                  configured on the server, so the connection cannot be started.
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Badge className="bg-green-600 text-white gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Connected
                  </Badge>
                  <span data-testid="text-event-counts">
                    {data?.email ? `${data.email} • ` : ""}
                    {events.length} upcoming event{events.length === 1 ? "" : "s"} • {publishedCount} published
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {calendarList && calendarList.calendars.length > 0 && (
                    <Select
                      value={calendarList.selected}
                      onValueChange={(v) => selectCalendarMutation.mutate(v)}
                      disabled={selectCalendarMutation.isPending}
                    >
                      <SelectTrigger className="h-8 w-[200px] text-xs" data-testid="select-calendar">
                        <SelectValue placeholder="Choose calendar" />
                      </SelectTrigger>
                      <SelectContent>
                        {calendarList.calendars.map((c) => (
                          <SelectItem key={c.id} value={c.id} data-testid={`option-calendar-${c.id}`}>
                            {c.summary}
                            {c.primary ? " (primary)" : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => refetch()}
                    disabled={isFetching}
                    data-testid="button-refresh-calendar"
                  >
                    {isFetching ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    )}
                    Refresh
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => disconnectMutation.mutate()}
                    disabled={disconnectMutation.isPending}
                    data-testid="button-disconnect-calendar"
                  >
                    {disconnectMutation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <CalendarX2 className="w-3.5 h-3.5 mr-1.5" />
                    )}
                    Disconnect
                  </Button>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Events come from the connected Google account's primary calendar (next 180 days).
                Only events you publish appear on the public Civic Calendar. Unpublishing removes
                the event from the citizen view.
              </p>

              {events.length === 0 ? (
                <div className="text-center py-8">
                  <CalendarDays className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    No upcoming events found on the connected Google Calendar.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {events.map((e) => (
                    <EventRow key={e.googleEventId} event={e} />
                  ))}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
