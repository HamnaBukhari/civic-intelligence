import { useState, useCallback, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  useVoiceRecorder,
  useVoiceStream,
  useAudioPlayback,
} from "../../replit_integrations/audio";
import type { RecordedMeeting, MeetingNotes } from "@shared/schema";
import {
  ArrowLeft,
  Mic,
  Square,
  Volume2,
  Loader2,
  NotebookPen,
  CalendarDays,
  ListChecks,
  Landmark,
  MessageCircleQuestion,
  Search,
  Sparkles,
  FileText,
  Pause,
  Play,
} from "lucide-react";

type MeetingListItem = Omit<RecordedMeeting, "transcript" | "errorMessage" | "createdBy">;
type MeetingRecord = Omit<RecordedMeeting, "errorMessage" | "createdBy" | "progress">;

function ListenButton({ meetingId, source, label }: { meetingId: number; source: "record" | "summary"; label: string }) {
  const { toast } = useToast();
  const playback = useAudioPlayback();
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const isPlaying = playback.state === "playing";
  const isPaused = playback.state === "paused";
  const isActive = isPlaying || isPaused;

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleListen = useCallback(async () => {
    if (isActive) {
      abortRef.current?.abort();
      abortRef.current = null;
      playback.clear();
      return;
    }
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await playback.init();
      playback.clear();
      const response = await fetch(`/api/recorded-meetings/${meetingId}/listen`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Audio unavailable");
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No stream");
      const decoder = new TextDecoder();
      let buffer = "";
      let firstChunk = true;
      while (true) {
        const { done, value } = await reader.read();
        if (done || controller.signal.aborted) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (controller.signal.aborted) break;
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === "audio") {
              playback.pushAudio(event.data);
              if (firstChunk) {
                firstChunk = false;
                setLoading(false);
              }
            } else if (event.type === "done") {
              playback.signalComplete();
            } else if (event.type === "error") {
              throw new Error(event.error);
            }
          } catch (e) {
            if (!(e instanceof SyntaxError)) throw e;
          }
        }
      }
    } catch (e: any) {
      if (e?.name !== "AbortError") {
        toast({ title: "Could not play audio", description: "Please try again.", variant: "destructive" });
      }
    } finally {
      setLoading(false);
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, [isActive, meetingId, source, playback, toast]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        onClick={handleListen}
        disabled={loading}
        variant={isActive ? "destructive" : "outline"}
        className="gap-2 h-11"
        data-testid={`button-listen-${source}-${meetingId}`}
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : isActive ? <Square className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        {loading ? "Preparing audio…" : isActive ? "Stop" : label}
      </Button>
      {isActive && (
        <Button
          onClick={() => (isPaused ? playback.resume() : playback.pause())}
          variant="outline"
          className="gap-2 h-11"
          data-testid={`button-pause-${source}-${meetingId}`}
        >
          {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          {isPaused ? "Resume" : "Pause"}
        </Button>
      )}
    </div>
  );
}

function OnDemandSummary({ meeting }: { meeting: MeetingRecord }) {
  const { toast } = useToast();
  const cached = meeting.summary && meeting.notes
    ? { summary: meeting.summary, notes: meeting.notes as MeetingNotes }
    : null;
  const [result, setResult] = useState<{ summary: string; notes: MeetingNotes } | null>(cached);

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/recorded-meetings/${meeting.id}/summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Summary failed");
      }
      return res.json() as Promise<{ summary: string; notes: MeetingNotes }>;
    },
    onSuccess: (data) => {
      setResult(data);
      queryClient.invalidateQueries({
        predicate: (query) => String(query.queryKey[0]).startsWith("/api/recorded-meetings"),
      });
    },
    onError: (e: any) => toast({ title: "Could not generate summary", description: e.message, variant: "destructive" }),
  });

  if (!result) {
    return (
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h3 className="font-bold text-base">AI summary & action items</h3>
            <p className="text-xs text-muted-foreground">Generated on demand from the official record when you ask for it.</p>
          </div>
        </div>
        <Button
          onClick={() => generateMutation.mutate()}
          disabled={generateMutation.isPending}
          className="w-full h-12 gap-2"
          data-testid={`button-generate-summary-${meeting.id}`}
        >
          {generateMutation.isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Summarizing the record…
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" /> Generate AI summary
            </>
          )}
        </Button>
      </Card>
    );
  }

  const notes = result.notes;
  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" /> AI summary
          </h3>
          <ListenButton meetingId={meeting.id} source="summary" label="Listen to summary" />
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground" data-testid="text-meeting-summary">{result.summary}</p>
      </Card>

      {notes.actionItems.length > 0 && (
        <Card className="p-5 space-y-3">
          <h3 className="font-bold text-base flex items-center gap-2"><ListChecks className="w-4 h-4 text-emerald-600" /> Action items</h3>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted-foreground">
            {notes.actionItems.map((a, i) => <li key={i} data-testid={`text-action-${i}`}>{a}</li>)}
          </ul>
        </Card>
      )}

      {notes.decisions.length > 0 && (
        <Card className="p-5 space-y-3">
          <h3 className="font-bold text-base flex items-center gap-2"><Landmark className="w-4 h-4 text-amber-600" /> Decisions made</h3>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted-foreground">
            {notes.decisions.map((d, i) => <li key={i} data-testid={`text-decision-${i}`}>{d}</li>)}
          </ul>
        </Card>
      )}

      {notes.keyTopics.length > 0 && (
        <Card className="p-5 space-y-3">
          <h3 className="font-bold text-base flex items-center gap-2"><NotebookPen className="w-4 h-4 text-primary" /> Key topics</h3>
          <ul className="space-y-2">
            {notes.keyTopics.map((t, i) => (
              <li key={i} className="text-sm leading-relaxed" data-testid={`text-topic-${i}`}>
                <span className="font-semibold">{t.topic}:</span>{" "}
                <span className="text-muted-foreground">{t.details}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {notes.publicImpact && (
        <Card className="p-5 space-y-2 border-primary/20 bg-primary/5">
          <h3 className="font-bold text-base">What this means for you</h3>
          <p className="text-sm leading-relaxed text-muted-foreground" data-testid="text-public-impact">{notes.publicImpact}</p>
        </Card>
      )}
    </div>
  );
}

function VoiceQA({ meetingId }: { meetingId: number }) {
  const { toast } = useToast();
  const recorder = useVoiceRecorder();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);

  const stream = useVoiceStream({
    onUserTranscript: (text) => setQuestion(text),
    onTranscript: (_chunk, full) => setAnswer(full),
    onComplete: () => setBusy(false),
    onError: () => {
      setBusy(false);
      toast({ title: "Question failed", description: "Please try asking again.", variant: "destructive" });
    },
  });

  const isRecording = recorder.state === "recording";

  const handleMic = async () => {
    if (busy) return;
    if (isRecording) {
      const blob = await recorder.stopRecording();
      if (blob.size < 2000) {
        toast({ title: "Too short", description: "Hold the button and ask your full question.", variant: "destructive" });
        return;
      }
      setBusy(true);
      setQuestion("");
      setAnswer("");
      try {
        await stream.streamVoiceResponse(`/api/recorded-meetings/${meetingId}/ask`, blob);
      } catch {
        setBusy(false);
        toast({ title: "Question failed", description: "Please try again.", variant: "destructive" });
      }
    } else {
      try {
        await recorder.startRecording();
      } catch {
        toast({ title: "Microphone unavailable", description: "Allow microphone access to ask questions.", variant: "destructive" });
      }
    }
  };

  return (
    <Card className="p-5 space-y-4" data-testid={`card-voice-qa-${meetingId}`}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
          <MessageCircleQuestion className="w-5 h-5 text-violet-600 dark:text-violet-400" />
        </div>
        <div>
          <h3 className="font-bold text-base">Ask about this meeting</h3>
          <p className="text-xs text-muted-foreground">Tap the mic, ask out loud, and get a spoken answer from this meeting's record only.</p>
        </div>
      </div>

      <Button
        onClick={handleMic}
        disabled={busy}
        variant={isRecording ? "destructive" : "outline"}
        className="w-full h-14 text-base gap-2"
        data-testid={`button-ask-mic-${meetingId}`}
      >
        {busy ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" /> Thinking…
          </>
        ) : isRecording ? (
          <>
            <Square className="w-5 h-5" /> Stop & get answer
          </>
        ) : (
          <>
            <Mic className="w-5 h-5" /> Ask a question
          </>
        )}
      </Button>
      {isRecording && (
        <p className="text-center text-sm text-red-500 flex items-center justify-center gap-2" data-testid="text-qa-recording">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" /> Listening… tap stop when done
        </p>
      )}

      {question && (
        <div className="rounded-xl bg-muted/40 p-3">
          <p className="text-xs font-medium text-muted-foreground mb-1">You asked</p>
          <p className="text-sm" data-testid="text-qa-question">{question}</p>
        </div>
      )}
      {answer && (
        <div className="rounded-xl bg-primary/5 border border-primary/10 p-3">
          <p className="text-xs font-medium text-muted-foreground mb-1">Answer</p>
          <p className="text-sm leading-relaxed" data-testid="text-qa-answer">{answer}</p>
        </div>
      )}
    </Card>
  );
}

function MeetingDetail({ meetingId, onBack }: { meetingId: number; onBack: () => void }) {
  const { data: meeting, isLoading } = useQuery<MeetingRecord>({
    queryKey: ["/api/recorded-meetings", String(meetingId)],
  });
  const [showFullRecord, setShowFullRecord] = useState(false);

  if (isLoading || !meeting) {
    return (
      <div className="space-y-4">
        <button onClick={onBack} className="flex items-center gap-2 text-sm font-medium text-muted-foreground min-h-[48px]" data-testid="button-back-meetings">
          <ArrowLeft className="w-5 h-5" /> All meeting records
        </button>
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-medium text-muted-foreground min-h-[48px]" data-testid="button-back-meetings">
        <ArrowLeft className="w-5 h-5" />
        All meeting records
      </button>

      <div className="space-y-1">
        <h2 className="text-xl font-bold" data-testid="text-meeting-title">{meeting.title}</h2>
        <p className="text-sm text-muted-foreground flex items-center gap-1.5">
          <CalendarDays className="w-4 h-4" /> {meeting.meetingDate}
        </p>
      </div>

      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-base flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" /> Official meeting record
          </h3>
          <ListenButton meetingId={meeting.id} source="record" label="Read it to me" />
        </div>
        <p className="text-xs text-muted-foreground">
          Word-for-word transcript of the meeting recording. Use the button above to have it read aloud.
        </p>
        {meeting.transcript && (
          <>
            <div
              className={`rounded-md bg-muted/40 p-3 text-sm whitespace-pre-wrap leading-relaxed text-muted-foreground ${showFullRecord ? "max-h-[28rem] overflow-y-auto" : "line-clamp-6"}`}
              data-testid="text-meeting-transcript"
            >
              {meeting.transcript}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setShowFullRecord(!showFullRecord)} data-testid="button-toggle-transcript">
              {showFullRecord ? "Show less" : "Read the full record"}
            </Button>
          </>
        )}
      </Card>

      <OnDemandSummary meeting={meeting} />

      <VoiceQA meetingId={meeting.id} />

      <p className="text-xs text-muted-foreground text-center pb-2">
        The transcript is the official record. Summaries and answers are AI-generated from it — check official county records for anything critical.
      </p>
    </div>
  );
}

export default function MeetingNotesPage() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const listUrl = search.trim().length >= 2
    ? `/api/recorded-meetings?q=${encodeURIComponent(search.trim())}`
    : "/api/recorded-meetings";
  const { data: meetings, isLoading } = useQuery<MeetingListItem[]>({
    queryKey: [listUrl],
  });

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
  };

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {selectedId !== null ? (
          <MeetingDetail meetingId={selectedId} onBack={() => setSelectedId(null)} />
        ) : (
          <>
            <div className="space-y-1 px-1">
              <h1 className="text-2xl font-bold" data-testid="text-meeting-notes-title">Meeting Records</h1>
              <p className="text-sm text-muted-foreground">
                Searchable word-for-word records of public meetings, with a voice reader, on-demand AI summaries, and voice Q&A.
              </p>
            </div>

            <form onSubmit={submitSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    if (e.target.value.trim() === "") setSearch("");
                  }}
                  placeholder="Search meeting records…"
                  className="pl-9 h-11"
                  data-testid="input-search-records"
                />
              </div>
              <Button type="submit" variant="outline" className="h-11" data-testid="button-search-records">
                Search
              </Button>
            </form>

            {search.trim().length >= 2 && (
              <p className="text-xs text-muted-foreground px-1" data-testid="text-search-status">
                Showing meetings whose record mentions "{search.trim()}"
              </p>
            )}

            {isLoading ? (
              <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}</div>
            ) : !meetings || meetings.length === 0 ? (
              <Card className="p-8 text-center space-y-2" data-testid="card-no-meetings">
                <NotebookPen className="w-8 h-8 text-muted-foreground mx-auto" />
                <p className="font-semibold">{search.trim().length >= 2 ? "No matching records" : "No meeting records yet"}</p>
                <p className="text-sm text-muted-foreground">
                  {search.trim().length >= 2
                    ? "Try a different word or phrase."
                    : "Records appear here after public meetings are recorded and published."}
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {meetings.map((m) => (
                  <button key={m.id} onClick={() => setSelectedId(m.id)} className="w-full text-left" data-testid={`card-meeting-${m.id}`}>
                    <Card className="p-4 hover:shadow-md transition-all space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] gap-1 text-rose-600 border-rose-300">
                          <Mic className="w-3 h-3" /> Recorded
                        </Badge>
                        <span className="text-xs text-muted-foreground">{m.meetingDate}</span>
                      </div>
                      <p className="font-semibold text-sm leading-snug">{m.title}</p>
                      {m.summary ? (
                        <p className="text-xs text-muted-foreground line-clamp-2">{m.summary}</p>
                      ) : (
                        <p className="text-xs text-muted-foreground">Open to read the record or generate an AI summary.</p>
                      )}
                    </Card>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
