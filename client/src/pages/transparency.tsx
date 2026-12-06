import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useAuth } from "@/hooks/use-auth";
import { type MeetingSummary, type VotingRecord, type Decision } from "@shared/schema";
import { ScrollText, Vote, Gavel, MessageSquarePlus, ExternalLink, Sun, LogIn, UserPlus } from "lucide-react";

function voteBadge(vote: string) {
  const styles: Record<string, string> = {
    yes: "bg-green-600 text-white",
    no: "bg-red-600 text-white",
    absent: "bg-gray-400 text-white",
    abstain: "bg-amber-500 text-white",
  };
  return <Badge className={styles[vote] || "bg-gray-400 text-white"}>{vote.toUpperCase()}</Badge>;
}

function EmptyCard({ children }: { children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="pt-6 text-sm text-muted-foreground">{children}</CardContent>
    </Card>
  );
}

const OFFICIAL_AGENDAS_URL = "https://gadsdencountyfl.granicus.com/ViewPublisher.php?view_id=1";

function CommentCta() {
  const { user } = useAuth();

  return (
    <Card>
      <CardContent className="pt-8 pb-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <MessageSquarePlus className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <h3 className="font-bold text-lg" data-testid="text-comment-cta-title">Share Your Voice</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Tell county leaders what you think about upcoming decisions. Comments are collected and
            summarized for commissioners before they vote.
          </p>
        </div>
        {user ? (
          <Link href="/comment">
            <Button className="h-12 px-6" data-testid="button-open-comment">
              <MessageSquarePlus className="w-4 h-4 mr-2" />
              Write a Comment
            </Button>
          </Link>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Sign in to submit a comment.</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/login">
                <Button className="h-12 px-6 w-full sm:w-auto" data-testid="button-comment-signin">
                  <LogIn className="w-4 h-4 mr-2" />
                  Sign In
                </Button>
              </Link>
              <Link href="/signup">
                <Button variant="outline" className="h-12 px-6 w-full sm:w-auto" data-testid="button-comment-signup">
                  <UserPlus className="w-4 h-4 mr-2" />
                  Create Free Account
                </Button>
              </Link>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Transparency() {
  const [activeTab, setActiveTab] = useState<string>(() =>
    typeof window !== "undefined" && window.location.hash === "#comment" ? "comment" : "summaries"
  );
  const { data: summaries, isLoading: loadingSummaries } = useQuery<MeetingSummary[]>({
    queryKey: ["/api/meeting-summaries"],
  });
  const { data: votes, isLoading: loadingVotes } = useQuery<VotingRecord[]>({
    queryKey: ["/api/voting-records"],
  });
  const { data: decisions, isLoading: loadingDecisions } = useQuery<Decision[]>({
    queryKey: ["/api/decisions"],
  });

  const recentVotes = (votes || []).slice(0, 12);
  const activeDecisions = (decisions || []).filter((d) => d.status === "upcoming").slice(0, 8);

  const summaryCount = summaries?.length || 0;
  const voteCount = recentVotes.length;
  const decisionCount = activeDecisions.length;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
          <Sun className="w-4 h-4" />
          Florida Sunshine — Open Government
        </div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight" data-testid="text-transparency-title">
          Gadsden County Transparency Portal
        </h1>
        <p className="text-sm text-muted-foreground max-w-2xl mx-auto">
          Meeting summaries, recorded votes, and pending decisions in plain English — free to browse. Sign in to share your comments with county leaders.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto gap-1">
          <TabsTrigger value="summaries" className="gap-1.5 py-2.5" data-testid="tab-summaries">
            <ScrollText className="w-4 h-4" />
            <span>Summaries{summaryCount > 0 ? ` (${summaryCount})` : ""}</span>
          </TabsTrigger>
          <TabsTrigger value="votes" className="gap-1.5 py-2.5" data-testid="tab-votes">
            <Vote className="w-4 h-4" />
            <span>Votes{voteCount > 0 ? ` (${voteCount})` : ""}</span>
          </TabsTrigger>
          <TabsTrigger value="decisions" className="gap-1.5 py-2.5" data-testid="tab-decisions">
            <Gavel className="w-4 h-4" />
            <span>Decisions{decisionCount > 0 ? ` (${decisionCount})` : ""}</span>
          </TabsTrigger>
          <TabsTrigger value="comment" className="gap-1.5 py-2.5" data-testid="tab-comment">
            <MessageSquarePlus className="w-4 h-4" />
            <span>Comment</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summaries" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Plain-English summaries of what happened at county meetings.
          </p>
          {loadingSummaries ? (
            <Skeleton className="h-32 w-full" />
          ) : summaries && summaries.length > 0 ? (
            <Accordion type="single" collapsible className="w-full">
              {summaries.slice(0, 10).map((s) => (
                <AccordionItem key={s.id} value={`summary-${s.id}`} data-testid={`card-summary-${s.id}`}>
                  <AccordionTrigger className="text-left">
                    <div className="pr-2">
                      <p className="text-sm font-medium">{s.meetingTitle}</p>
                      <p className="text-xs text-muted-foreground font-normal mt-0.5">{s.meetingDate}</p>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2">
                    <p className="text-sm whitespace-pre-wrap text-muted-foreground">{s.summary}</p>
                    {s.agendaUrl && (
                      <a
                        href={s.agendaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary underline inline-flex items-center gap-1"
                        data-testid={`link-agenda-${s.id}`}
                      >
                        Official agenda <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          ) : (
            <EmptyCard>
              Summaries are published here as county meetings are reviewed. Check back soon — or{" "}
              <a href={OFFICIAL_AGENDAS_URL} target="_blank" rel="noopener noreferrer" className="underline">
                view official agendas
              </a>
              .
            </EmptyCard>
          )}
        </TabsContent>

        <TabsContent value="votes" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            How each commissioner voted, straight from official meeting minutes.
          </p>
          {loadingVotes ? (
            <Skeleton className="h-32 w-full" />
          ) : recentVotes.length > 0 ? (
            <Card>
              <CardContent className="pt-2 divide-y">
                {recentVotes.map((v) => (
                  <div key={v.id} className="py-3 flex items-start justify-between gap-3" data-testid={`row-vote-${v.id}`}>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{v.issueTitle}</p>
                      <p className="text-xs text-muted-foreground">
                        {v.commissioner} ({v.district}) • {v.date} • {v.result}
                      </p>
                    </div>
                    {voteBadge(v.vote)}
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : (
            <EmptyCard>
              Recorded votes are published here as official meeting minutes become available. See{" "}
              <a href={OFFICIAL_AGENDAS_URL} target="_blank" rel="noopener noreferrer" className="underline">
                official county minutes
              </a>{" "}
              in the meantime.
            </EmptyCard>
          )}
        </TabsContent>

        <TabsContent value="decisions" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Decisions the county commission is expected to take up soon.
          </p>
          {loadingDecisions ? (
            <Skeleton className="h-24 w-full" />
          ) : activeDecisions.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2">
              {activeDecisions.map((d) => (
                <Card key={d.id} data-testid={`card-decision-${d.id}`}>
                  <CardContent className="pt-4">
                    <p className="text-sm font-medium">{d.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{d.date}{d.department ? ` • ${d.department}` : ""}</p>
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-3">{d.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyCard>No pending decisions are being tracked right now.</EmptyCard>
          )}
        </TabsContent>

        <TabsContent value="comment" id="comment">
          <CommentCta />
        </TabsContent>
      </Tabs>
    </div>
  );
}
