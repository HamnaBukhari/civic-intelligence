import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Loader2,
  Briefcase,
  GraduationCap,
  FileText,
  MessageSquare,
  Trophy,
  Send,
  ArrowLeft,
  Play,
  Trash2,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";
import type { JobPrepProfile, InterviewSession, ReadinessPlan } from "@shared/schema";

const SUGGESTED_JOBS = [
  "Certified Nursing Assistant (CNA)",
  "Correctional Officer",
  "CDL Truck Driver",
  "Teacher's Aide",
  "Administrative Assistant",
  "Heavy Equipment Operator",
];

const EXPERIENCE_OPTIONS = [
  { value: "none", label: "New to this field" },
  { value: "some", label: "Some related experience" },
  { value: "experienced", label: "Experienced" },
];

// apiRequest throws errors like "429: {\"error\":\"...\"}". Pull out the server's
// message (especially the friendly daily-limit one) or fall back to a default.
function friendlyError(error: unknown, fallback: string): { title: string; description: string } {
  const msg = error instanceof Error ? error.message : "";
  const match = msg.match(/^(\d{3}):\s*([^]*)$/);
  if (match) {
    const [, status, body] = match;
    let serverMsg = body;
    try {
      const parsed = JSON.parse(body);
      if (parsed?.error) serverMsg = parsed.error;
    } catch {
      // body wasn't JSON; use as-is
    }
    if (status === "429") {
      return { title: "Daily limit reached", description: serverMsg };
    }
    if (serverMsg) return { title: fallback, description: serverMsg };
  }
  return { title: fallback, description: "Please try again." };
}

function ratingColor(n: number) {
  if (n >= 75) return "text-green-600 dark:text-green-400";
  if (n >= 50) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

export default function JobPrep() {
  const { toast } = useToast();
  const [targetJob, setTargetJob] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("none");
  const [activeProfileId, setActiveProfileId] = useState<number | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [answer, setAnswer] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const { data: profiles = [], isLoading: profilesLoading } = useQuery<JobPrepProfile[]>({
    queryKey: ["/api/job-prep/profiles"],
  });

  const { data: sessions = [] } = useQuery<InterviewSession[]>({
    queryKey: ["/api/job-prep/sessions"],
  });

  const { data: activeSession } = useQuery<InterviewSession>({
    queryKey: ["/api/job-prep/sessions", activeSessionId],
    queryFn: async () => {
      const res = await fetch(`/api/job-prep/sessions/${activeSessionId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load session");
      return res.json();
    },
    enabled: activeSessionId !== null,
  });

  const createPlan = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/job-prep/profiles", { targetJob: targetJob.trim(), experienceLevel });
      return res.json() as Promise<JobPrepProfile>;
    },
    onSuccess: (profile) => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-prep/profiles"] });
      setActiveProfileId(profile.id);
      setTargetJob("");
    },
    onError: (error) => toast({ ...friendlyError(error, "Could not create your plan"), variant: "destructive" }),
  });

  const deleteProfile = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/job-prep/profiles/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-prep/profiles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/job-prep/sessions"] });
      setActiveProfileId(null);
    },
  });

  const startInterview = useMutation({
    mutationFn: async (profileId: number) => {
      const res = await apiRequest("POST", "/api/job-prep/sessions", { profileId });
      return res.json() as Promise<InterviewSession>;
    },
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-prep/sessions"] });
      setActiveSessionId(session.id);
    },
    onError: (error) => toast({ ...friendlyError(error, "Could not start the interview"), variant: "destructive" }),
  });

  const sendAnswer = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/job-prep/sessions/${activeSessionId}/answer`, { answer: answer.trim() });
      return res.json() as Promise<{ session: InterviewSession; interviewDone: boolean }>;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["/api/job-prep/sessions", activeSessionId], data.session);
      setAnswer("");
      if (data.interviewDone) {
        finishInterview.mutate();
      }
    },
    onError: (error) => toast({ ...friendlyError(error, "Could not send your answer"), variant: "destructive" }),
  });

  const finishInterview = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/job-prep/sessions/${activeSessionId}/finish`);
      return res.json() as Promise<InterviewSession>;
    },
    onSuccess: (session) => {
      queryClient.setQueryData(["/api/job-prep/sessions", activeSessionId], session);
      queryClient.invalidateQueries({ queryKey: ["/api/job-prep/sessions"] });
    },
    onError: (error) => toast({ ...friendlyError(error, "Could not score the interview"), variant: "destructive" }),
  });

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.transcript?.length, sendAnswer.isPending]);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? null;
  const completedSessions = sessions.filter((s) => s.status === "completed" && s.overallRating != null);

  // ---------- Interview view ----------
  if (activeSessionId !== null) {
    const scoring = finishInterview.isPending;
    const done = activeSession?.status === "completed";
    return (
      <div className="h-full overflow-y-auto" data-scroll-container>
        <div className="max-w-2xl mx-auto p-4 pb-24 lg:pb-8 space-y-4">
          <Button variant="ghost" size="sm" onClick={() => setActiveSessionId(null)} data-testid="button-back-to-prep">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Job Prep
          </Button>

          <div>
            <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-interview-title">
              <MessageSquare className="w-5 h-5 text-primary" />
              Mock Interview — {activeSession?.targetJob}
            </h1>
            <p className="text-sm text-muted-foreground">Answer like it's a real interview. You'll get scored feedback at the end.</p>
          </div>

          <div className="space-y-3">
            {activeSession?.transcript?.map((m, i) => (
              <div key={i} className={`flex ${m.role === "candidate" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                    m.role === "candidate" ? "bg-primary text-primary-foreground" : "bg-muted"
                  }`}
                  data-testid={`message-${m.role}-${i}`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {(sendAnswer.isPending || scoring) && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                {scoring ? "Scoring your interview..." : "Interviewer is typing..."}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {done && activeSession ? (
            <Card data-testid="card-interview-results">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Trophy className="w-5 h-5 text-primary" /> Your Results
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center">
                  <div className={`text-4xl font-bold ${ratingColor(activeSession.overallRating!)}`} data-testid="text-overall-rating">
                    {activeSession.overallRating}
                  </div>
                  <p className="text-sm text-muted-foreground">Overall readiness (out of 100)</p>
                </div>
                {activeSession.scores && (
                  <div className="space-y-3">
                    {[
                      { label: "Communication", value: activeSession.scores.communication },
                      { label: "Role Knowledge", value: activeSession.scores.roleKnowledge },
                      { label: "Examples & STAR", value: activeSession.scores.examples },
                    ].map((s) => (
                      <div key={s.label}>
                        <div className="flex justify-between text-sm mb-1">
                          <span>{s.label}</span>
                          <span className={`font-medium ${ratingColor(s.value)}`}>{s.value}</span>
                        </div>
                        <Progress value={s.value} className="h-2" />
                      </div>
                    ))}
                  </div>
                )}
                {activeSession.feedback && (
                  <div className="text-sm bg-muted/60 rounded-lg p-3 whitespace-pre-wrap" data-testid="text-feedback">
                    {activeSession.feedback}
                  </div>
                )}
                <Button className="w-full" onClick={() => setActiveSessionId(null)} data-testid="button-done">
                  Done
                </Button>
              </CardContent>
            </Card>
          ) : (
            !scoring && (
              <div className="space-y-2">
                <Textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Type your answer..."
                  rows={3}
                  disabled={sendAnswer.isPending}
                  data-testid="input-interview-answer"
                />
                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    onClick={() => sendAnswer.mutate()}
                    disabled={!answer.trim() || sendAnswer.isPending}
                    data-testid="button-send-answer"
                  >
                    <Send className="w-4 h-4 mr-1" /> Send Answer
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => finishInterview.mutate()}
                    disabled={sendAnswer.isPending || !activeSession?.transcript?.some((m) => m.role === "candidate")}
                    data-testid="button-finish-interview"
                  >
                    Finish & Score
                  </Button>
                </div>
              </div>
            )
          )}
        </div>
      </div>
    );
  }

  // ---------- Plan view ----------
  if (activeProfile) {
    const plan = activeProfile.plan as ReadinessPlan | null;
    const profileSessions = completedSessions.filter((s) => s.profileId === activeProfile.id);
    return (
      <div className="h-full overflow-y-auto" data-scroll-container>
        <div className="max-w-2xl mx-auto p-4 pb-24 lg:pb-8 space-y-4">
          <Button variant="ghost" size="sm" onClick={() => setActiveProfileId(null)} data-testid="button-back-to-list">
            <ArrowLeft className="w-4 h-4 mr-1" /> All Jobs
          </Button>

          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold" data-testid="text-plan-title">{activeProfile.targetJob}</h1>
              <p className="text-sm text-muted-foreground">
                {EXPERIENCE_OPTIONS.find((o) => o.value === activeProfile.experienceLevel)?.label}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => deleteProfile.mutate(activeProfile.id)}
              aria-label="Delete this plan"
              data-testid="button-delete-profile"
            >
              <Trash2 className="w-4 h-4 text-muted-foreground" />
            </Button>
          </div>

          <Button
            className="w-full"
            size="lg"
            onClick={() => startInterview.mutate(activeProfile.id)}
            disabled={startInterview.isPending}
            data-testid="button-start-interview"
          >
            {startInterview.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Play className="w-4 h-4 mr-2" />}
            Start Mock Interview
          </Button>

          {plan ? (
            <>
              <Card>
                <CardContent className="pt-4 text-sm" data-testid="text-plan-summary">{plan.summary}</CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" /> Skills to Build</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {plan.skills?.map((s, i) => (
                    <div key={i} className="text-sm" data-testid={`skill-${i}`}>
                      <span className="font-medium">{s.name}</span>
                      <span className="text-muted-foreground"> — {s.why}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2"><GraduationCap className="w-4 h-4 text-primary" /> Certifications & Training</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {plan.certifications?.map((c, i) => (
                    <div key={i} className="text-sm" data-testid={`cert-${i}`}>
                      <span className="font-medium">{c.name}</span>
                      <span className="text-muted-foreground"> — {c.detail}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2"><FileText className="w-4 h-4 text-primary" /> Resume Tips</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc pl-4 space-y-1.5 text-sm">
                    {plan.resumeTips?.map((t, i) => <li key={i} data-testid={`resume-tip-${i}`}>{t}</li>)}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2"><MessageSquare className="w-4 h-4 text-primary" /> Common Interview Questions</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc pl-4 space-y-1.5 text-sm">
                    {plan.interviewQuestions?.map((q, i) => <li key={i} data-testid={`question-${i}`}>{q}</li>)}
                  </ul>
                </CardContent>
              </Card>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No plan was generated for this job. Delete it and try again.</p>
          )}

          {profileSessions.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><TrendingUp className="w-4 h-4 text-primary" /> Your Interview History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {profileSessions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setActiveSessionId(s.id)}
                    className="w-full flex items-center justify-between text-sm p-2 rounded-lg hover:bg-muted transition-colors"
                    data-testid={`session-history-${s.id}`}
                  >
                    <span className="text-muted-foreground">{new Date(s.createdAt).toLocaleDateString()}</span>
                    <span className={`font-bold ${ratingColor(s.overallRating!)}`}>{s.overallRating}/100</span>
                  </button>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    );
  }

  // ---------- List / create view ----------
  return (
    <div className="h-full overflow-y-auto" data-scroll-container>
      <div className="max-w-2xl mx-auto p-4 pb-24 lg:pb-8 space-y-5">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-page-title">
            <Briefcase className="w-5 h-5 text-primary" /> Job Prep Coach
          </h1>
          <p className="text-sm text-muted-foreground">
            Pick a job you want, get a preparation plan, and practice interviews with AI until you're ready.
          </p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">What job are you preparing for?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              value={targetJob}
              onChange={(e) => setTargetJob(e.target.value)}
              placeholder="e.g., CNA, correctional officer, CDL driver..."
              maxLength={120}
              data-testid="input-target-job"
            />
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_JOBS.map((job) => (
                <Badge
                  key={job}
                  variant={targetJob === job ? "default" : "secondary"}
                  className="cursor-pointer"
                  onClick={() => setTargetJob(job)}
                  data-testid={`badge-job-${job.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                >
                  {job}
                </Badge>
              ))}
            </div>
            <Select value={experienceLevel} onValueChange={setExperienceLevel}>
              <SelectTrigger data-testid="select-experience">
                <SelectValue placeholder="Your experience level" />
              </SelectTrigger>
              <SelectContent>
                {EXPERIENCE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              className="w-full"
              onClick={() => createPlan.mutate()}
              disabled={targetJob.trim().length < 2 || createPlan.isPending}
              data-testid="button-create-plan"
            >
              {createPlan.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Building your plan...</>
              ) : (
                "Get My Readiness Plan"
              )}
            </Button>
          </CardContent>
        </Card>

        {profilesLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : profiles.length > 0 ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-muted-foreground">Your Jobs</p>
            {profiles.map((p) => {
              const pSessions = completedSessions.filter((s) => s.profileId === p.id);
              const best = pSessions.length ? Math.max(...pSessions.map((s) => s.overallRating!)) : null;
              return (
                <button
                  key={p.id}
                  onClick={() => setActiveProfileId(p.id)}
                  className="w-full text-left p-4 rounded-xl border hover:bg-muted/50 transition-colors flex items-center justify-between gap-3"
                  data-testid={`profile-card-${p.id}`}
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">{p.targetJob}</p>
                    <p className="text-xs text-muted-foreground">
                      {pSessions.length} interview{pSessions.length === 1 ? "" : "s"} completed
                    </p>
                  </div>
                  {best !== null && (
                    <span className={`text-sm font-bold whitespace-nowrap ${ratingColor(best)}`}>Best: {best}</span>
                  )}
                </button>
              );
            })}
          </div>
        ) : null}

        {completedSessions.length > 1 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2"><TrendingUp className="w-4 h-4 text-primary" /> Progress Over Time</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {[...completedSessions].reverse().map((s) => (
                <div key={s.id} className="flex items-center gap-3 text-sm" data-testid={`progress-row-${s.id}`}>
                  <span className="text-muted-foreground w-24 shrink-0">{new Date(s.createdAt).toLocaleDateString()}</span>
                  <Progress value={s.overallRating!} className="h-2 flex-1" />
                  <span className={`font-medium w-8 text-right ${ratingColor(s.overallRating!)}`}>{s.overallRating}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
