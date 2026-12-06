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
  Vote,
  Users,
  CheckCircle,
  XCircle,
  Filter,
  Calendar,
} from "lucide-react";
import { useState, useMemo } from "react";
import type { VotingRecord } from "@shared/schema";

interface GroupedRecords {
  [issueTitle: string]: VotingRecord[];
}

interface Stats {
  totalVotes: number;
  unanimousVotes: number;
  splitVotes: number;
}

function VoteIcon({ vote }: { vote: string }) {
  if (vote.toLowerCase() === "yes") {
    return <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />;
  }
  if (vote.toLowerCase() === "no") {
    return <XCircle className="w-4 h-4 text-red-600 dark:text-red-400" />;
  }
  return <div className="w-4 h-4 rounded-full bg-gray-400 dark:bg-gray-500" />;
}

function VoteBadge({ vote }: { vote: string }) {
  const lowerVote = vote.toLowerCase();
  if (lowerVote === "yes") {
    return (
      <Badge className="bg-green-600/10 text-green-700 dark:text-green-400 border-0 gap-1 h-6 flex items-center">
        <CheckCircle className="w-3 h-3" />
        Yes
      </Badge>
    );
  }
  if (lowerVote === "no") {
    return (
      <Badge className="bg-red-600/10 text-red-700 dark:text-red-400 border-0 gap-1 h-6 flex items-center">
        <XCircle className="w-3 h-3" />
        No
      </Badge>
    );
  }
  return (
    <Badge className="bg-gray-400/10 text-gray-700 dark:text-gray-400 border-0 gap-1 h-6 flex items-center">
      <div className="w-2 h-2 rounded-full bg-current" />
      Abstain
    </Badge>
  );
}

function IssueCard({
  issue,
  records,
}: {
  issue: string;
  records: VotingRecord[];
}) {
  const firstRecord = records[0];
  if (!firstRecord) return null;

  // Check if vote was unanimous
  const votes = records.map(r => r.vote.toLowerCase());
  const uniqueVotes = Array.from(new Set(votes));
  const isUnanimous = uniqueVotes.length === 1;

  return (
    <Card className="p-4 hover-elevate space-y-4" data-testid={`card-issue-${firstRecord.id}`}>
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <h3 className="font-semibold text-sm leading-snug">{issue}</h3>
          <Badge variant="secondary" className="text-xs flex-shrink-0">
            {firstRecord.category}
          </Badge>
        </div>
        {firstRecord.issueDescription && (
          <p className="text-sm text-muted-foreground leading-relaxed">
            {firstRecord.issueDescription}
          </p>
        )}
        <div className="flex items-center gap-4 flex-wrap text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {firstRecord.date}
          </span>
          <span>{firstRecord.meetingType}</span>
          {isUnanimous && (
            <Badge className="bg-chart-2/10 text-chart-2 border-0 text-xs">
              Unanimous
            </Badge>
          )}
        </div>
      </div>

      <div className="bg-muted/30 rounded-md p-3">
        <p className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
          <Vote className="w-4 h-4" />
          Result: {firstRecord.result}
        </p>

        <div className="space-y-2">
          {records.map((record) => (
            <div
              key={record.id}
              className="flex items-center justify-between gap-2 p-2 rounded-md bg-background/50"
              data-testid={`vote-record-${record.id}`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="text-xs font-medium truncate">
                  {record.commissioner}
                </span>
                {record.district && (
                  <Badge variant="outline" className="text-[9px] flex-shrink-0">
                    {record.district}
                  </Badge>
                )}
              </div>
              <VoteBadge vote={record.vote} />
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

export default function Voting() {
  const [selectedCommissioner, setSelectedCommissioner] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const { data: records, isLoading } = useQuery<VotingRecord[]>({
    queryKey: ["/api/voting-records"],
  });

  // Get unique commissioners and categories
  const commissioners = useMemo(() => {
    if (!records) return [];
    const unique = Array.from(new Set(records.map(r => r.commissioner))).sort();
    return unique;
  }, [records]);

  const categories = useMemo(() => {
    if (!records) return [];
    const unique = Array.from(new Set(records.map(r => r.category))).sort();
    return unique;
  }, [records]);

  // Filter records
  const filteredRecords = useMemo(() => {
    if (!records) return [];
    return records.filter(record => {
      const matchesCommissioner = selectedCommissioner === "all" || record.commissioner === selectedCommissioner;
      const matchesCategory = selectedCategory === "all" || record.category === selectedCategory;
      return matchesCommissioner && matchesCategory;
    });
  }, [records, selectedCommissioner, selectedCategory]);

  // Group records by issue
  const groupedByIssue = useMemo(() => {
    const grouped: GroupedRecords = {};
    filteredRecords.forEach(record => {
      if (!grouped[record.issueTitle]) {
        grouped[record.issueTitle] = [];
      }
      grouped[record.issueTitle].push(record);
    });
    return grouped;
  }, [filteredRecords]);

  // Calculate stats
  const stats = useMemo(() => {
    const stats: Stats = {
      totalVotes: filteredRecords.length,
      unanimousVotes: 0,
      splitVotes: 0,
    };

    Object.values(groupedByIssue).forEach(issueRecords => {
      const votes = issueRecords.map(r => r.vote.toLowerCase());
      const uniqueVotes = Array.from(new Set(votes));
      if (uniqueVotes.length === 1) {
        stats.unanimousVotes++;
      } else {
        stats.splitVotes++;
      }
    });

    return stats;
  }, [groupedByIssue]);

  const issueCount = Object.keys(groupedByIssue).length;

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold" data-testid="text-voting-title">
            Voting Records
          </h1>
          <p className="text-sm text-muted-foreground">
            See how each commissioner voted on past issues, with plain-English explanations.
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          <Card className="p-3 bg-chart-1/5 dark:bg-chart-1/10 border-chart-1/20" data-testid="stat-total-votes">
            <p className="text-sm text-muted-foreground uppercase tracking-wide">Total Votes</p>
            <p className="text-2xl font-bold text-chart-1">{stats.totalVotes}</p>
          </Card>
          <Card className="p-3 bg-chart-2/5 dark:bg-chart-2/10 border-chart-2/20" data-testid="stat-unanimous">
            <p className="text-sm text-muted-foreground uppercase tracking-wide">Unanimous</p>
            <p className="text-2xl font-bold text-chart-2">{stats.unanimousVotes}</p>
          </Card>
          <Card className="p-3 bg-chart-3/5 dark:bg-chart-3/10 border-chart-3/20" data-testid="stat-split">
            <p className="text-sm text-muted-foreground uppercase tracking-wide">Split Votes</p>
            <p className="text-2xl font-bold text-chart-3">{stats.splitVotes}</p>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex gap-3 flex-wrap">
          <Select value={selectedCommissioner} onValueChange={setSelectedCommissioner}>
            <SelectTrigger className="w-[200px] min-h-[48px]" data-testid="select-commissioner-filter">
              <Users className="w-4 h-4 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Commissioners</SelectItem>
              {commissioners.map(commissioner => (
                <SelectItem key={commissioner} value={commissioner}>
                  {commissioner}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-[200px] min-h-[48px]" data-testid="select-category-filter">
              <Filter className="w-4 h-4 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map(category => (
                <SelectItem key={category} value={category}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Results */}
        <div className="space-y-3">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="p-4">
                <div className="space-y-3">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              </Card>
            ))
          ) : issueCount > 0 ? (
            <>
              {Object.entries(groupedByIssue).map(([issue, issueRecords]) => (
                <IssueCard
                  key={issue}
                  issue={issue}
                  records={issueRecords}
                />
              ))}
            </>
          ) : (
            <Card className="p-8 text-center">
              <Vote className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">
                {records && records.length === 0
                  ? "No voting records yet. Records are added from official meeting minutes as they are published by the county."
                  : "No voting records match your filters. Try adjusting your selection."}
              </p>
              {records && records.length === 0 && (
                <a
                  href="https://gadsdencountyfl.granicus.com/ViewPublisher.php?view_id=1"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary underline mt-2 inline-block"
                  data-testid="link-official-minutes"
                >
                  View official meeting minutes →
                </a>
              )}
            </Card>
          )}
        </div>

        {/* Result count */}
        {issueCount > 0 && (
          <div className="text-center">
            <p className="text-sm text-muted-foreground">
              Showing {issueCount} issue{issueCount !== 1 ? "s" : ""} with {stats.totalVotes} vote{stats.totalVotes !== 1 ? "s" : ""}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
