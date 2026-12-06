import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import type { UserPoll } from "@shared/schema";
import { BarChart3, CheckCircle2, Vote, Lock, MinusCircle, Radio } from "lucide-react";

function ResultRow({
  label,
  count,
  total,
  isMine,
}: {
  label: string;
  count: number;
  total: number;
  isMine: boolean;
}) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="space-y-1" data-testid={`poll-result-${label}`}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 truncate">
          {isMine && <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />}
          <span className={isMine ? "font-medium" : ""}>{label}</span>
        </span>
        <span className="text-muted-foreground shrink-0 tabular-nums">
          {count} · {pct}%
        </span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${isMine ? "bg-primary" : "bg-primary/40"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function PollCard({ poll }: { poll: UserPoll }) {
  const { toast } = useToast();
  const [selected, setSelected] = useState<number | null>(null);

  const hasVoted = poll.userVote !== null;
  const isClosed = poll.status !== "open";
  const showResults = hasVoted || isClosed;
  const missed = isClosed && !hasVoted;

  const voteMutation = useMutation({
    mutationFn: async (optionIndex: number) =>
      apiRequest("POST", `/api/polls/${poll.id}/vote`, { optionIndex }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/polls"] });
      toast({ title: "Vote recorded", description: "Thanks for weighing in." });
    },
    onError: (e: any) => {
      toast({ title: "Could not record vote", description: e.message, variant: "destructive" });
      queryClient.invalidateQueries({ queryKey: ["/api/polls"] });
    },
  });

  return (
    <Card className="p-4 space-y-4" data-testid={`card-poll-${poll.id}`}>
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-sm leading-snug">{poll.question}</h3>
          {isClosed ? (
            <Badge variant="secondary" className="shrink-0 gap-1">
              <Lock className="w-3 h-3" /> Closed
            </Badge>
          ) : (
            <Badge className="bg-green-600 text-white shrink-0">Open</Badge>
          )}
        </div>
        {poll.description && (
          <p className="text-sm text-muted-foreground leading-relaxed">{poll.description}</p>
        )}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {hasVoted && (
            <Badge variant="outline" className="gap-1 text-primary border-primary/40" data-testid={`badge-voted-${poll.id}`}>
              <CheckCircle2 className="w-3 h-3" /> You voted
            </Badge>
          )}
          {missed && (
            <Badge variant="outline" className="gap-1 text-muted-foreground" data-testid={`badge-missed-${poll.id}`}>
              <MinusCircle className="w-3 h-3" /> You didn't vote
            </Badge>
          )}
        </div>
      </div>

      {showResults ? (
        <div className="space-y-2.5">
          {poll.options.map((opt, i) => (
            <ResultRow
              key={i}
              label={opt}
              count={poll.tallies[i] ?? 0}
              total={poll.totalVotes}
              isMine={poll.userVote === i}
            />
          ))}
          <p className="text-xs text-muted-foreground pt-1">
            {poll.totalVotes} total vote{poll.totalVotes !== 1 ? "s" : ""}
            {hasVoted && " · You voted"}
            {missed && " · You missed this one"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {poll.options.map((opt, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setSelected(i)}
              className={`w-full text-left rounded-lg border p-3 text-sm transition-colors ${
                selected === i
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "hover:bg-muted/50"
              }`}
              data-testid={`button-option-${poll.id}-${i}`}
            >
              <span className="flex items-center gap-2">
                <span
                  className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
                    selected === i ? "border-primary" : "border-muted-foreground/40"
                  }`}
                >
                  {selected === i && <span className="w-2 h-2 rounded-full bg-primary" />}
                </span>
                {opt}
              </span>
            </button>
          ))}
          <Button
            className="w-full h-11 mt-1"
            disabled={selected === null || voteMutation.isPending}
            onClick={() => selected !== null && voteMutation.mutate(selected)}
            data-testid={`button-submit-vote-${poll.id}`}
          >
            <Vote className="w-4 h-4 mr-2" />
            {voteMutation.isPending ? "Submitting…" : "Submit Vote"}
          </Button>
        </div>
      )}
    </Card>
  );
}

type Tab = "active" | "past";

export default function Polls() {
  const { data: polls, isLoading } = useQuery<UserPoll[]>({
    queryKey: ["/api/polls"],
    refetchInterval: 10000,
  });
  const [pickedTab, setPickedTab] = useState<Tab | null>(null);

  const { active, past } = useMemo(() => {
    const list = polls ?? [];
    return {
      active: list.filter((p) => p.status === "open"),
      past: list.filter((p) => p.status !== "open"),
    };
  }, [polls]);

  const tab: Tab = pickedTab ?? (active.length === 0 && past.length > 0 ? "past" : "active");
  const setTab = setPickedTab;

  const shown = tab === "active" ? active : past;
  const pendingActive = active.filter((p) => p.userVote === null).length;
  const missedPast = past.filter((p) => p.userVote === null).length;

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold" data-testid="text-polls-title">
            Community Polls
          </h1>
          <p className="text-sm text-muted-foreground">
            Weigh in on county topics. You can vote once per poll, and results update live.
            {pendingActive > 0 && (
              <span className="text-foreground font-medium">
                {" "}
                {pendingActive} poll{pendingActive !== 1 ? "s" : ""} need
                {pendingActive === 1 ? "s" : ""} your vote.
              </span>
            )}
          </p>
        </div>

        {!isLoading && (polls?.length ?? 0) > 0 && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "active"}
              onClick={() => setTab("active")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition-colors ${
                tab === "active"
                  ? "bg-background shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              data-testid="tab-polls-active"
            >
              <Radio className="w-4 h-4" />
              Active ({active.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "past"}
              onClick={() => setTab("past")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition-colors ${
                tab === "past"
                  ? "bg-background shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              data-testid="tab-polls-past"
            >
              <Lock className="w-4 h-4" />
              Past ({past.length})
            </button>
          </div>
        )}

        {tab === "past" && missedPast > 0 && (
          <p className="text-xs text-muted-foreground -mt-1" data-testid="text-missed-summary">
            You missed {missedPast} closed poll{missedPast !== 1 ? "s" : ""}.
          </p>
        )}

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="p-4 space-y-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-24 w-full" />
              </Card>
            ))}
          </div>
        ) : !polls || polls.length === 0 ? (
          <Card className="p-8 text-center">
            <BarChart3 className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              No polls are available right now. Check back soon — the county posts polls here to gather
              community input.
            </p>
          </Card>
        ) : shown.length === 0 ? (
          <Card className="p-8 text-center" data-testid="empty-poll-tab">
            {tab === "active" ? (
              <>
                <Radio className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  No active polls right now. Check the Past tab to see how earlier polls turned out.
                </p>
              </>
            ) : (
              <>
                <Lock className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  No past polls yet. Closed polls will appear here so you can review the results.
                </p>
              </>
            )}
          </Card>
        ) : (
          <div className="space-y-3">
            {shown.map((p) => (
              <PollCard key={p.id} poll={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
