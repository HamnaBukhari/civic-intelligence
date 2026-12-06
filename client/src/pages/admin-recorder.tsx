import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useVoiceRecorder, useAudioPlayback } from "../../replit_integrations/audio";
import type { RecordedMeeting, MeetingNotes } from "@shared/schema";
import {
  Mic,
  Square,
  Upload,
  Loader2,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  FileAudio,
  ChevronDown,
  ChevronUp,
  Pencil,
  Sparkles,
  Volume2,
  Pause,
  Play,
} from "lucide-react";

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// Date picker value ("2026-07-24") ↔ stored friendly format ("July 24, 2026")
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function isoToFriendlyDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso.trim();
  return `${MONTHS[parseInt(m[2], 10) - 1]} ${parseInt(m[3], 10)}, ${m[1]}`;
}

function friendlyDateToIso(friendly: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(friendly.trim())) return friendly.trim();
  const m = friendly.trim().match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/);
  if (m) {
    const monthIdx = MONTHS.findIndex((name) => name.toLowerCase() === m[1].toLowerCase());
    if (monthIdx >= 0) return `${m[3]}-${String(monthIdx + 1).padStart(2, "0")}-${String(parseInt(m[2], 10)).padStart(2, "0")}`;
  }
  return "";
}

function StatusBadge({ status }: { status: string }) {
  if (status === "processing") {
    return (
      <Badge variant="outline" className="gap-1.5 text-amber-600 border-amber-300" data-testid="badge-status-processing">
        <Loader2 className="w-3 h-3 animate-spin" /> Processing
      </Badge>
    );
  }
  if (status === "ready") {
    return (
      <Badge variant="outline" className="gap-1.5 text-emerald-600 border-emerald-300" data-testid="badge-status-ready">
        <CheckCircle2 className="w-3 h-3" /> Ready
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1.5 text-destructive border-destructive/40" data-testid="badge-status-failed">
      <AlertCircle className="w-3 h-3" /> Failed
    </Badge>
  );
}

function AdminListenControls({ meetingId }: { meetingId: number }) {
  const { toast } = useToast();
  const playback = useAudioPlayback();
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const isPlaying = playback.state === "playing";
  const isPaused = playback.state === "paused";
  const isActive = isPlaying || isPaused;

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleListen = async () => {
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
      const response = await fetch(`/api/admin/recorded-meetings/${meetingId}/listen`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "summary" }),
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
  };

  return (
    <>
      <Button
        size="sm"
        variant={isActive ? "destructive" : "outline"}
        className="gap-1.5"
        disabled={loading}
        onClick={handleListen}
        data-testid={`button-admin-listen-${meetingId}`}
      >
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : isActive ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        {loading ? "Preparing…" : isActive ? "Stop" : "Read it to me"}
      </Button>
      {isActive && (
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => (isPaused ? playback.resume() : playback.pause())}
          data-testid={`button-admin-pause-${meetingId}`}
        >
          {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          {isPaused ? "Resume" : "Pause"}
        </Button>
      )}
    </>
  );
}

export default function AdminRecorder() {
  const { toast } = useToast();
  const recorder = useVoiceRecorder();
  const [title, setTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [pendingFileName, setPendingFileName] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecordedMeeting | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: meetings, isLoading } = useQuery<RecordedMeeting[]>({
    queryKey: ["/api/admin/recorded-meetings"],
    refetchInterval: (query) =>
      query.state.data?.some((m) => m.status === "processing") ? 4000 : false,
  });

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startRecording = async () => {
    try {
      await recorder.startRecording();
      setElapsed(0);
      setPendingBlob(null);
      setPendingFileName(null);
      timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    } catch {
      toast({ title: "Microphone unavailable", description: "Allow microphone access to record.", variant: "destructive" });
    }
  };

  const stopRecording = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    const blob = await recorder.stopRecording();
    if (blob.size < 2000) {
      toast({ title: "Recording too short", variant: "destructive" });
      return;
    }
    setPendingBlob(blob);
    setPendingFileName(null);
  };

  // Hosted deployments reject single requests over ~30MB, so the file is
  // uploaded in small chunks and reassembled on the server.
  const CHUNK_BYTES = 8 * 1024 * 1024;
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!pendingBlob) throw new Error("No recording");
      setUploadPercent(0);
      const startRes = await fetch("/api/admin/recorded-meetings/upload/start", { method: "POST" });
      if (!startRes.ok) throw new Error("Could not start upload");
      const { uploadId } = await startRes.json();

      try {
        const totalChunks = Math.max(1, Math.ceil(pendingBlob.size / CHUNK_BYTES));
        for (let i = 0; i < totalChunks; i++) {
          const chunk = pendingBlob.slice(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES);
          let ok = false;
          for (let attempt = 0; attempt < 3 && !ok; attempt++) {
            const formData = new FormData();
            formData.append("index", String(i));
            formData.append("chunk", chunk, pendingFileName || "recording.webm");
            const res = await fetch(`/api/admin/recorded-meetings/upload/${uploadId}/chunk`, { method: "POST", body: formData });
            if (res.ok) {
              ok = true;
            } else if (attempt === 2 || res.status === 404 || res.status === 413) {
              const body = await res.json().catch(() => ({}));
              throw new Error(body.error || "Upload failed partway through — please try again");
            } else {
              await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
            }
          }
          setUploadPercent(Math.round(((i + 1) / totalChunks) * 100));
        }

        const finishRes = await fetch(`/api/admin/recorded-meetings/upload/${uploadId}/finish`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: title.trim(), meetingDate: isoToFriendlyDate(meetingDate), totalChunks }),
        });
        if (!finishRes.ok) {
          const body = await finishRes.json().catch(() => ({}));
          throw new Error(body.error || "Upload failed");
        }
        return finishRes.json();
      } catch (err) {
        // Free the partial file on the server right away
        void fetch(`/api/admin/recorded-meetings/upload/${uploadId}`, { method: "DELETE" }).catch(() => {});
        throw err;
      }
    },
    onSettled: () => setUploadPercent(null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/recorded-meetings"] });
      setPendingBlob(null);
      setPendingFileName(null);
      setTitle("");
      setMeetingDate("");
      setElapsed(0);
      toast({ title: "Recording uploaded", description: "AI is transcribing and writing notes. This can take a few minutes." });
    },
    onError: (e: any) => toast({ title: "Upload failed", description: e.message, variant: "destructive" }),
  });

  const [summarizingId, setSummarizingId] = useState<number | null>(null);
  const summaryMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("POST", `/api/admin/recorded-meetings/${id}/summary`),
    onMutate: (id) => setSummarizingId(id),
    onSettled: () => setSummarizingId(null),
    onSuccess: (_d, id) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/recorded-meetings"] });
      setExpandedId(id);
      toast({ title: "AI summary ready" });
    },
    onError: (e: any) => toast({ title: "Could not generate summary", description: e.message, variant: "destructive" }),
  });

  const publishMutation = useMutation({
    mutationFn: async ({ id, published }: { id: number; published: boolean }) =>
      apiRequest("PATCH", `/api/admin/recorded-meetings/${id}`, { published }),
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/recorded-meetings"] });
      toast({ title: vars.published ? "Published — citizens can now see these notes" : "Unpublished" });
    },
    onError: (e: any) => toast({ title: "Could not update", description: e.message, variant: "destructive" }),
  });

  const editMutation = useMutation({
    mutationFn: async ({ id, title, meetingDate }: { id: number; title: string; meetingDate: string }) =>
      apiRequest("PATCH", `/api/admin/recorded-meetings/${id}`, { title, meetingDate }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/recorded-meetings"] });
      setEditingId(null);
      toast({ title: "Details updated" });
    },
    onError: (e: any) => toast({ title: "Could not update", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/admin/recorded-meetings/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/recorded-meetings"] });
      setDeleteTarget(null);
      toast({ title: "Recording deleted" });
    },
    onError: (e: any) => toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });

  const detailsReady = title.trim().length >= 3 && meetingDate.length > 0;
  const isRecording = recorder.state === "recording";

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Mic className="w-5 h-5 text-primary" />
            Record or Upload a Meeting
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Meeting title</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Board of County Commissioners — Regular Meeting"
                data-testid="input-recording-title"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Meeting date</label>
              <Input
                type="date"
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                data-testid="input-recording-date"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isRecording ? (
              <Button onClick={startRecording} variant="outline" className="gap-2" data-testid="button-start-recording">
                <Mic className="w-4 h-4 text-red-500" />
                Start recording
              </Button>
            ) : (
              <Button onClick={stopRecording} variant="destructive" className="gap-2" data-testid="button-stop-recording">
                <Square className="w-4 h-4" />
                Stop ({formatDuration(elapsed)})
              </Button>
            )}
            {isRecording && (
              <span className="flex items-center gap-2 text-sm text-red-500 font-medium" data-testid="text-recording-live">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                Recording live…
              </span>
            )}
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRecording}
              data-testid="button-choose-file"
            >
              <Upload className="w-4 h-4" />
              Upload audio/video file
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,video/*"
              className="hidden"
              data-testid="input-recording-file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (f.size > 1536 * 1024 * 1024) {
                  toast({ title: "File too large", description: "Maximum size is 1.5 GB.", variant: "destructive" });
                  return;
                }
                setPendingBlob(f);
                setPendingFileName(f.name);
                e.target.value = "";
              }}
            />
          </div>

          {pendingBlob && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/40 p-3" data-testid="card-pending-recording">
              <FileAudio className="w-5 h-5 text-primary shrink-0" />
              <div className="flex-1 min-w-0 text-sm">
                <p className="font-medium truncate">{pendingFileName || `Live recording (${formatDuration(elapsed)})`}</p>
                <p className="text-muted-foreground text-xs">{(pendingBlob.size / (1024 * 1024)).toFixed(1)} MB — ready to process</p>
              </div>
              <Button
                onClick={() => uploadMutation.mutate()}
                disabled={!detailsReady || uploadMutation.isPending}
                className="gap-2"
                data-testid="button-upload-recording"
              >
                {uploadMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploadPercent !== null ? `Uploading… ${uploadPercent}%` : "Process with AI"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { setPendingBlob(null); setPendingFileName(null); }} data-testid="button-discard-recording">
                Discard
              </Button>
              {!detailsReady && (
                <p className="w-full text-xs text-amber-600">Add a title and meeting date above before processing.</p>
              )}
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            The AI transcribes the audio into an accurate, searchable meeting record. Summaries and action items are generated on demand when a reader asks for them. Nothing is visible to citizens until you publish it.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recordings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <div className="space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
          ) : !meetings || meetings.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-testid="text-no-recordings">No recordings yet. Record or upload a meeting above.</p>
          ) : (
            meetings.map((m) => {
              const notes = m.notes as MeetingNotes | null;
              const expanded = expandedId === m.id;
              return (
                <div key={m.id} className="rounded-lg border p-4 space-y-3" data-testid={`card-recording-${m.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    {editingId === m.id ? (
                      <div className="flex-1 min-w-0 space-y-2">
                        <Input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Meeting title"
                          data-testid={`input-edit-title-${m.id}`}
                        />
                        <Input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          data-testid={`input-edit-date-${m.id}`}
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={editMutation.isPending || editTitle.trim().length < 3 || editDate.trim().length < 3}
                            onClick={() => editMutation.mutate({ id: m.id, title: editTitle.trim(), meetingDate: isoToFriendlyDate(editDate) })}
                            data-testid={`button-save-edit-${m.id}`}
                          >
                            {editMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} data-testid={`button-cancel-edit-${m.id}`}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <p className="font-semibold text-sm" data-testid={`text-recording-title-${m.id}`}>{m.title}</p>
                        <p className="text-xs text-muted-foreground">{m.meetingDate}</p>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <StatusBadge status={m.status} />
                      {m.published && (
                        <Badge className="bg-emerald-600 text-white gap-1" data-testid={`badge-published-${m.id}`}>
                          <Eye className="w-3 h-3" /> Published
                        </Badge>
                      )}
                    </div>
                  </div>

                  {m.status === "processing" && (
                    <p className="text-xs text-amber-600 flex items-center gap-1.5" data-testid={`text-progress-${m.id}`}>
                      <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                      {m.progress || "Starting processing…"}
                    </p>
                  )}

                  {m.status === "failed" && (
                    <p className="text-xs text-destructive">{m.errorMessage || "Processing failed."}</p>
                  )}

                  {m.status === "ready" && (
                    <>
                      {!expanded && (
                        <p className="text-sm text-muted-foreground line-clamp-3">
                          {m.summary || m.transcript?.slice(0, 300) || ""}
                        </p>
                      )}
                      {expanded && (
                        <div className="space-y-3 text-sm">
                          {m.summary && (
                            <div>
                              <p className="font-medium mb-1">Summary</p>
                              <p className="text-muted-foreground whitespace-pre-wrap" data-testid={`text-summary-${m.id}`}>{m.summary}</p>
                            </div>
                          )}
                          {notes?.keyTopics && notes.keyTopics.length > 0 && (
                            <div>
                              <p className="font-medium mb-1">Key topics</p>
                              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                                {notes.keyTopics.map((t, i) => (
                                  <li key={i}><span className="text-foreground font-medium">{t.topic}:</span> {t.details}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {notes?.decisions && notes.decisions.length > 0 && (
                            <div>
                              <p className="font-medium mb-1">Decisions</p>
                              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                                {notes.decisions.map((d, i) => <li key={i}>{d}</li>)}
                              </ul>
                            </div>
                          )}
                          {notes?.actionItems && notes.actionItems.length > 0 && (
                            <div>
                              <p className="font-medium mb-1">Action items</p>
                              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                                {notes.actionItems.map((a, i) => <li key={i}>{a}</li>)}
                              </ul>
                            </div>
                          )}
                          {notes?.publicImpact && (
                            <div>
                              <p className="font-medium mb-1">What this means for you</p>
                              <p className="text-muted-foreground">{notes.publicImpact}</p>
                            </div>
                          )}
                          {m.transcript && (
                            <div>
                              <p className="font-medium mb-1">Full transcript</p>
                              <div className="max-h-60 overflow-y-auto rounded-md bg-muted/40 p-3 text-xs whitespace-pre-wrap text-muted-foreground" data-testid={`text-transcript-${m.id}`}>
                                {m.transcript}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {m.status === "ready" && (
                      <>
                        <Button
                          size="sm"
                          variant={m.published ? "outline" : "default"}
                          className="gap-1.5"
                          disabled={publishMutation.isPending}
                          onClick={() => publishMutation.mutate({ id: m.id, published: !m.published })}
                          data-testid={`button-toggle-publish-${m.id}`}
                        >
                          {m.published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {m.published ? "Unpublish" : "Publish to citizens"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="gap-1.5"
                          onClick={() => setExpandedId(expanded ? null : m.id)}
                          data-testid={`button-toggle-details-${m.id}`}
                        >
                          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          {expanded ? "Hide details" : "View record"}
                        </Button>
                        {!m.summary && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5"
                            disabled={summarizingId === m.id}
                            onClick={() => summaryMutation.mutate(m.id)}
                            data-testid={`button-generate-summary-${m.id}`}
                          >
                            {summarizingId === m.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                            {summarizingId === m.id ? "Summarizing…" : "Generate AI summary"}
                          </Button>
                        )}
                        {m.summary && <AdminListenControls meetingId={m.id} />}
                      </>
                    )}
                    {editingId !== m.id && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="gap-1.5"
                        onClick={() => {
                          setEditingId(m.id);
                          setEditTitle(m.title);
                          setEditDate(friendlyDateToIso(m.meetingDate));
                        }}
                        data-testid={`button-edit-recording-${m.id}`}
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit details
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive gap-1.5 ml-auto"
                      onClick={() => setDeleteTarget(m)}
                      data-testid={`button-delete-recording-${m.id}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.title}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the transcript and notes. Citizens will no longer see it. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-recording">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              data-testid="button-confirm-delete-recording"
            >
              {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
