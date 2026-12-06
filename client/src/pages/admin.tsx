import { useMemo, useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Link, useRoute } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import type { PublicComment, ResearchQuery } from "@shared/schema";
import {
  Users,
  Shield,
  CheckCircle2,
  AlertCircle,
  FileUp,
  Loader2,
  Vote,
  PhoneOff,
  MessageSquare,
  Sparkles,
  LayoutDashboard,
  Lock,
  ArrowLeft,
  LogOut,
  FileText,
  Trash2,
  UserCog,
  AlertTriangle,
  BarChart3,
  Newspaper,
  CalendarDays,
} from "lucide-react";
import AdminContent from "@/pages/admin-content";
import AdminCalendar from "@/pages/admin-calendar";
import AdminPolls from "@/pages/admin-polls";
import AdminFeed from "@/pages/admin-feed";
import AdminRecorder from "@/pages/admin-recorder";
import { Mic } from "lucide-react";

const COST_PER_CALL = 12;

interface DeflectionStats {
  total: number;
  last30Days: number;
  recent: ResearchQuery[];
}

interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: string;
  subscriptionStatus: string;
  createdAt: string;
  lastSeenAt: string | null;
}

interface ActivityRow {
  id: number;
  userId: string;
  action: string;
  detail: string | null;
  createdAt: string;
  userEmail: string | null;
  userName: string | null;
}

const ACTIVITY_LABELS: Record<string, string> = {
  login: "Signed in",
  research: "Asked AI research question",
  feed_post: "Posted to community feed",
  feed_comment: "Commented on feed post",
  poll_vote: "Voted in a poll",
  lesson_complete: "Completed a course lesson",
  job_prep_plan: "Created job readiness plan",
  interview_session: "Practiced an AI interview",
  public_comment: "Submitted a public comment",
};

function ActivityPage({ users }: { users?: AdminUser[] }) {
  const [filterUser, setFilterUser] = useState<string>("all");
  const { data: entries, isLoading } = useQuery<ActivityRow[]>({
    queryKey: ["/api/admin/activity", filterUser],
    queryFn: async () => {
      const url = filterUser === "all" ? "/api/admin/activity" : `/api/admin/activity?userId=${encodeURIComponent(filterUser)}`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load activity");
      return res.json();
    },
    refetchInterval: 30000,
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 flex-wrap space-y-0">
        <CardTitle className="text-lg flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" />
          User Activity
        </CardTitle>
        <select
          className="border rounded-md bg-background px-2 py-1.5 text-sm"
          value={filterUser}
          onChange={(e) => setFilterUser(e.target.value)}
          data-testid="select-activity-user"
        >
          <option value="all">All users</option>
          {users?.map((u) => (
            <option key={u.id} value={u.id}>{u.email}</option>
          ))}
        </select>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : !entries || entries.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            No activity recorded yet. Actions like signing in, asking research questions, completing lessons, and posting to the feed will appear here going forward.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-3 font-medium text-muted-foreground">When</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">User</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Action</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Detail</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-b hover:bg-muted/50" data-testid={`row-activity-${e.id}`}>
                    <td className="p-3 whitespace-nowrap text-muted-foreground">
                      {new Date(e.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    </td>
                    <td className="p-3">{e.userName || e.userEmail || "Unknown"}</td>
                    <td className="p-3">{ACTIVITY_LABELS[e.action] ?? e.action}</td>
                    <td className="p-3 text-muted-foreground max-w-[320px] truncate">{e.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DeflectionCard() {
  const { data, isLoading } = useQuery<DeflectionStats>({
    queryKey: ["/api/admin/deflection-stats"],
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <PhoneOff className="w-5 h-5 text-primary" />
          Staff Call Deflection
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-2xl font-bold" data-testid="text-deflection-30days">{data?.last30Days ?? 0}</p>
                <p className="text-xs text-muted-foreground">Questions (30 days)</p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-2xl font-bold" data-testid="text-deflection-total">{data?.total ?? 0}</p>
                <p className="text-xs text-muted-foreground">All time</p>
              </div>
              <div className="rounded-lg bg-green-100 dark:bg-green-900/30 p-3">
                <p className="text-2xl font-bold text-green-700 dark:text-green-400" data-testid="text-deflection-savings">
                  ${((data?.last30Days ?? 0) * COST_PER_CALL).toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">Est. saved (30 days)</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Every AI-answered question is one fewer call or visit to county staff. Savings estimated at ${COST_PER_CALL} in
              staff time per inquiry.
            </p>
            {data && data.recent.length > 0 && (
              <div>
                <p className="text-sm font-medium mb-2">Recent citizen questions</p>
                <div className="space-y-1.5 max-h-48 overflow-auto">
                  {data.recent.map((q) => (
                    <p key={q.id} className="text-xs text-muted-foreground border-l-2 border-primary/30 pl-2" data-testid={`text-query-${q.id}`}>
                      {q.question}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function positionBadge(position: string) {
  if (position === "support") return <Badge className="bg-green-600 text-white">Support</Badge>;
  if (position === "oppose") return <Badge className="bg-red-600 text-white">Oppose</Badge>;
  return <Badge className="bg-gray-500 text-white">Neutral</Badge>;
}

function CommentsDashboard() {
  const { toast } = useToast();
  const [selectedTopic, setSelectedTopic] = useState<string>("all");
  const [summary, setSummary] = useState("");
  const [summarizing, setSummarizing] = useState(false);

  const { data: comments, isLoading } = useQuery<PublicComment[]>({
    queryKey: ["/api/admin/public-comments"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/admin/public-comments/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/public-comments"] });
      toast({ title: "Comment deleted" });
    },
    onError: (e: any) => toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });

  const topics = useMemo(() => {
    const set = new Set((comments || []).map((c) => c.topic));
    return Array.from(set);
  }, [comments]);

  const filtered = useMemo(() => {
    if (!comments) return [];
    return selectedTopic === "all" ? comments : comments.filter((c) => c.topic === selectedTopic);
  }, [comments, selectedTopic]);

  const counts = useMemo(() => {
    const c = { support: 0, oppose: 0, neutral: 0 };
    filtered.forEach((x) => {
      if (x.position in c) c[x.position as keyof typeof c]++;
    });
    return c;
  }, [filtered]);

  const handleSummarize = async () => {
    setSummarizing(true);
    setSummary("");
    try {
      const res = await fetch("/api/admin/comments-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ topic: selectedTopic === "all" ? undefined : selectedTopic }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Summarization failed");
      }
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const parsed = JSON.parse(line.slice(6));
              if (parsed.content) setSummary((prev) => prev + parsed.content);
              if (parsed.error) throw new Error(parsed.error);
            } catch (e: any) {
              if (e.message && e.message !== "Unexpected end of JSON input") {
                // ignore JSON parse hiccups on partial lines
              }
            }
          }
        }
      }
    } catch (err: any) {
      toast({ title: "Could not summarize", description: err.message, variant: "destructive" });
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-primary" />
          Citizen Comments
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : !comments || comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No citizen comments yet. Comments submitted by signed-in users will appear here,
            grouped by topic, with AI summaries for commissioners.
          </p>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row gap-2">
              <Select value={selectedTopic} onValueChange={(v) => { setSelectedTopic(v); setSummary(""); }}>
                <SelectTrigger className="flex-1" data-testid="select-admin-topic">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All topics ({comments.length})</SelectItem>
                  {topics.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t} ({comments.filter((c) => c.topic === t).length})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={handleSummarize} disabled={summarizing || filtered.length === 0} data-testid="button-summarize-comments">
                {summarizing ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Summarizing…</>
                ) : (
                  <><Sparkles className="w-4 h-4 mr-2" /> AI Summary</>
                )}
              </Button>
            </div>

            <div className="flex gap-3 text-sm">
              <span className="text-green-700 dark:text-green-400 font-medium" data-testid="text-count-support">{counts.support} support</span>
              <span className="text-red-700 dark:text-red-400 font-medium" data-testid="text-count-oppose">{counts.oppose} oppose</span>
              <span className="text-muted-foreground font-medium" data-testid="text-count-neutral">{counts.neutral} neutral</span>
            </div>

            {summary && (
              <div className="rounded-lg border bg-muted/40 p-4">
                <p className="text-sm font-medium mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-primary" /> Summary for Commissioners
                </p>
                <p className="text-sm whitespace-pre-wrap" data-testid="text-comments-summary">{summary}</p>
              </div>
            )}

            <div className="space-y-3 max-h-96 overflow-auto">
              {filtered.map((c) => (
                <div key={c.id} className="rounded-lg border p-3 space-y-1.5" data-testid={`card-comment-${c.id}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted-foreground truncate">{c.topic}</p>
                    <div className="flex items-center gap-1.5">
                      {positionBadge(c.position)}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive"
                        onClick={() => deleteMutation.mutate(c.id)}
                        disabled={deleteMutation.isPending}
                        data-testid={`button-delete-comment-${c.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                  <p className="text-sm">{c.comment}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.name || "Anonymous"} • {new Date(c.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function MinutesUploadCard() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload-minutes", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Upload failed");
      }
      queryClient.invalidateQueries({ queryKey: ["/api/voting-records"] });
      toast({
        title: "Votes extracted",
        description: `Added ${data.insertedCount} voting record(s)${data.meetingDate ? ` from the ${data.meetingDate} meeting` : ""}.`,
      });
    } catch (err: any) {
      toast({
        title: "Could not extract votes",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Vote className="w-5 h-5 text-primary" />
          Import Voting Records
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Upload an official Board of County Commissioners meeting minutes PDF. AI will read the
          document and extract the real recorded votes into the Voting Records page. Only votes
          explicitly recorded in the minutes are added.
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          data-testid="input-minutes-pdf"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
        <Button
          className="w-full h-12"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          data-testid="button-upload-minutes"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Extracting votes…
            </>
          ) : (
            <>
              <FileUp className="w-4 h-4 mr-2" />
              Upload Minutes PDF
            </>
          )}
        </Button>
        <p className="text-xs text-muted-foreground">
          Find official minutes at{" "}
          <a
            href="https://gadsdencountyfl.granicus.com/ViewPublisher.php?view_id=1"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
            data-testid="link-granicus-minutes"
          >
            the county meeting portal
          </a>{" "}
          or gadsdencountyfl.gov.
        </p>
      </CardContent>
    </Card>
  );
}

function getStatusBadge(user: AdminUser) {
  if (user.role === "admin") {
    return <Badge className="bg-purple-600 text-white">Admin</Badge>;
  }
  return <Badge className="bg-green-600 text-white">Active</Badge>;
}

function OverviewPage({ users, isLoading }: { users?: AdminUser[]; isLoading: boolean }) {
  const totalUsers = users?.length ?? 0;
  const activeUsers = users?.filter((u) => u.role !== "admin").length ?? 0;
  const adminCount = users?.filter((u) => u.role === "admin").length ?? 0;

  const { data: comments } = useQuery<PublicComment[]>({
    queryKey: ["/api/admin/public-comments"],
  });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Users className="w-8 h-8 text-blue-500" />
              <div>
                {isLoading ? (
                  <Skeleton className="h-7 w-10 mb-1" />
                ) : (
                  <p className="text-2xl font-bold" data-testid="text-total-users">{totalUsers}</p>
                )}
                <p className="text-xs text-muted-foreground">Total Users</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-green-500" />
              <div>
                {isLoading ? (
                  <Skeleton className="h-7 w-10 mb-1" />
                ) : (
                  <p className="text-2xl font-bold" data-testid="text-active-users">{activeUsers}</p>
                )}
                <p className="text-xs text-muted-foreground">Active Users</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Shield className="w-8 h-8 text-purple-500" />
              <div>
                {isLoading ? (
                  <Skeleton className="h-7 w-10 mb-1" />
                ) : (
                  <p className="text-2xl font-bold" data-testid="text-admins">{adminCount}</p>
                )}
                <p className="text-xs text-muted-foreground">Admins</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <MessageSquare className="w-8 h-8 text-teal-500" />
              <div>
                <p className="text-2xl font-bold" data-testid="text-comment-count">{comments?.length ?? 0}</p>
                <p className="text-xs text-muted-foreground">Citizen Comments</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <DeflectionCard />
    </div>
  );
}

function UsersPage({ users, isLoading, error }: { users?: AdminUser[]; isLoading: boolean; error: unknown }) {
  const { toast } = useToast();
  const { user: me } = useAuth();
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purgeConfirm, setPurgeConfirm] = useState("");

  const purgeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/purge-users");
      return res.json() as Promise<{ deleted: number }>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setPurgeOpen(false);
      setPurgeConfirm("");
      toast({ title: "Users purged", description: `${data.deleted} user account(s) deleted.` });
    },
    onError: (e: any) => toast({ title: "Could not purge users", description: e.message, variant: "destructive" }),
  });

  const roleMutation = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: string }) =>
      apiRequest("PATCH", `/api/admin/users/${id}/role`, { role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "Role updated" });
    },
    onError: (e: any) => toast({ title: "Could not update role", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiRequest("DELETE", `/api/admin/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setDeleteTarget(null);
      toast({ title: "User deleted" });
    },
    onError: (e: any) => toast({ title: "Could not delete user", description: e.message, variant: "destructive" }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Users className="w-5 h-5 text-primary" />
          All Users
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
          </div>
        ) : error ? (
          <p className="text-destructive">Failed to load users</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-3 font-medium text-muted-foreground">User</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Email</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Joined</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Last seen</th>
                  <th className="text-right p-3 font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users?.map((u) => {
                  const isSelf = u.id === me?.id;
                  const isPrimaryAdmin = u.email === "admin@ovai.com";
                  const protectedUser = isSelf || isPrimaryAdmin;
                  return (
                    <tr key={u.id} className="border-b hover:bg-muted/50" data-testid={`row-user-${u.id}`}>
                      <td className="p-3 font-medium">{u.username}</td>
                      <td className="p-3 text-muted-foreground">{u.email}</td>
                      <td className="p-3">{getStatusBadge(u)}</td>
                      <td className="p-3 text-muted-foreground">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3 text-muted-foreground whitespace-nowrap">
                        {u.lastSeenAt
                          ? new Date(u.lastSeenAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
                          : "—"}
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-xs"
                            disabled={protectedUser || roleMutation.isPending}
                            onClick={() => roleMutation.mutate({ id: u.id, role: u.role === "admin" ? "user" : "admin" })}
                            title={protectedUser ? "This account cannot be modified" : u.role === "admin" ? "Demote to user" : "Promote to admin"}
                            data-testid={`button-toggle-role-${u.id}`}
                          >
                            <UserCog className="w-3.5 h-3.5 mr-1" />
                            {u.role === "admin" ? "Demote" : "Make Admin"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            disabled={protectedUser || deleteMutation.isPending}
                            onClick={() => setDeleteTarget(u)}
                            title={protectedUser ? "This account cannot be deleted" : "Delete user"}
                            data-testid={`button-delete-user-${u.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 border border-destructive/40 rounded-lg p-4 bg-destructive/5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">Danger zone — Purge all users</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                Permanently deletes every user account except your own. This cannot be undone. Use this once to reset the user base, then it can be removed.
              </p>
              <Button
                variant="destructive"
                size="sm"
                className="mt-3"
                onClick={() => setPurgeOpen(true)}
                data-testid="button-open-purge-users"
              >
                <Trash2 className="w-4 h-4 mr-1.5" />
                Purge all other users
              </Button>
            </div>
          </div>
        </div>
      </CardContent>

      <AlertDialog open={purgeOpen} onOpenChange={(v) => { if (!v) { setPurgeOpen(false); setPurgeConfirm(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Purge all other users?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes every user account except your own ({me?.email}). This cannot be undone. Type <span className="font-semibold text-foreground">DELETE</span> to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            value={purgeConfirm}
            onChange={(e) => setPurgeConfirm(e.target.value)}
            placeholder="Type DELETE to confirm"
            data-testid="input-purge-confirm"
          />
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-purge">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={purgeConfirm !== "DELETE" || purgeMutation.isPending}
              onClick={(e) => { e.preventDefault(); purgeMutation.mutate(); }}
              data-testid="button-confirm-purge"
            >
              {purgeMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Purge all users"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.username}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the account {deleteTarget?.email} and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-user">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              data-testid="button-confirm-delete-user"
            >
              {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

const ADMIN_PAGES = [
  { key: "overview", path: "/admin", label: "Overview", icon: LayoutDashboard },
  { key: "content", path: "/admin/content", label: "Content (CMS)", icon: FileText },
  { key: "calendar", path: "/admin/calendar", label: "Calendar Sync", icon: CalendarDays },
  { key: "comments", path: "/admin/comments", label: "Citizen Comments", icon: MessageSquare },
  { key: "voting", path: "/admin/voting", label: "Voting Import", icon: Vote },
  { key: "recorder", path: "/admin/recorder", label: "Meeting Recorder", icon: Mic },
  { key: "polls", path: "/admin/polls", label: "Polls", icon: BarChart3 },
  { key: "feed", path: "/admin/feed", label: "Community Feed", icon: Newspaper },
  { key: "users", path: "/admin/users", label: "Users", icon: Users },
  { key: "activity", path: "/admin/activity", label: "User Activity", icon: BarChart3 },
];

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  overview: { title: "Overview", subtitle: "Platform metrics and county value at a glance" },
  content: { title: "Content Management", subtitle: "Publish and edit decisions, events, and public meeting summaries" },
  calendar: { title: "Calendar Sync", subtitle: "Pull events from Google Calendar and choose what citizens see" },
  comments: { title: "Citizen Comments", subtitle: "Public input grouped by topic, with AI summaries for commissioners" },
  voting: { title: "Voting Records Import", subtitle: "Extract real recorded votes from official meeting minutes" },
  recorder: { title: "Meeting Recorder", subtitle: "Record or upload meeting audio — AI writes plain-English notes citizens can listen to" },
  polls: { title: "Polls", subtitle: "Create polls and watch constituent votes come in live" },
  feed: { title: "Community Feed", subtitle: "Review posts the AI flagged — approve to publish or delete permanently" },
  users: { title: "User Management", subtitle: "All registered accounts on the platform" },
  activity: { title: "User Activity", subtitle: "Who's doing what on the platform — logins, courses, posts, and more" },
};

export default function Admin() {
  const { user, logout } = useAuth();
  const [, params] = useRoute("/admin/:page?");
  const rawPage = params?.page || "overview";
  const page = ADMIN_PAGES.some((p) => p.key === rawPage) ? rawPage : "overview";

  const { data: users, isLoading, error } = useQuery<AdminUser[]>({
    queryKey: ["/api/admin/users"],
    enabled: user?.role === "admin",
  });

  if (user?.role !== "admin") {
    return (
      <div className="flex items-center justify-center h-full min-h-screen p-8 bg-slate-950">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Access Denied</h2>
            <p className="text-muted-foreground mb-4">This area is restricted to administrators only.</p>
            <Link href="/dashboard">
              <Button variant="outline" data-testid="button-back-to-app">Back to App</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const heading = PAGE_TITLES[page];

  return (
    <div className="flex h-full min-h-0 bg-muted/30">
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-slate-900 dark:bg-slate-950 text-white">
        <div className="px-5 pt-6 pb-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center">
              <Shield className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight" data-testid="text-admin-title">Admin Portal</h1>
              <p className="text-slate-400 text-[11px]">GadsdenOne AI</p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-white/5 border border-white/10 px-3 py-2">
            <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] text-slate-300 leading-tight">Signed in as</p>
              <p className="text-xs font-medium truncate" data-testid="text-admin-email">{user.email}</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1" data-testid="admin-nav">
          {ADMIN_PAGES.map((p) => {
            const Icon = p.icon;
            const active = p.key === page;
            return (
              <Link key={p.key} href={p.path}>
                <span
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                    active
                      ? "bg-amber-400/15 text-amber-300 border border-amber-400/20"
                      : "text-slate-300 hover:text-white hover:bg-white/10 border border-transparent"
                  }`}
                  data-testid={`admin-tab-${p.key}`}
                >
                  <Icon className="w-4 h-4" />
                  {p.label}
                </span>
              </Link>
            );
          })}
        </nav>
        <div className="px-3 pb-5 space-y-1 border-t border-white/10 pt-4">
          <Link href="/dashboard">
            <span className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer transition-colors" data-testid="link-exit-admin">
              <ArrowLeft className="w-4 h-4" />
              Exit to App
            </span>
          </Link>
          <button
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            onClick={() => logout()}
            data-testid="button-admin-signout"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden bg-slate-900 dark:bg-slate-950 text-white shrink-0">
          <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5 text-amber-400" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold leading-tight">Admin Portal</h1>
                <p className="text-slate-400 text-[11px] truncate">{user.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Link href="/dashboard">
                <span className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer" aria-label="Exit to app" data-testid="link-exit-admin-mobile">
                  <ArrowLeft className="w-5 h-5" />
                </span>
              </Link>
              <button
                className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-white/10"
                onClick={() => logout()}
                aria-label="Sign out"
                data-testid="button-admin-signout-mobile"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
          <nav className="flex gap-1 px-3 pb-0 overflow-x-auto -mb-px" data-testid="admin-nav-mobile">
            {ADMIN_PAGES.map((p) => {
              const Icon = p.icon;
              const active = p.key === page;
              return (
                <Link key={p.key} href={p.path}>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-t-lg text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? "bg-muted/30 text-foreground dark:text-white dark:bg-slate-800"
                        : "text-slate-300 hover:text-white hover:bg-white/10"
                    }`}
                    data-testid={`admin-tab-mobile-${p.key}`}
                  >
                    <Icon className="w-4 h-4" />
                    {p.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </header>

        <main className="flex-1 overflow-auto" data-scroll-container>
          <div className="max-w-4xl mx-auto px-4 lg:px-8 py-6 pb-16 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold" data-testid="text-admin-page-title">{heading.title}</h2>
                <p className="text-muted-foreground text-sm">{heading.subtitle}</p>
              </div>
              <Badge variant="outline" className="hidden sm:inline-flex items-center gap-1.5 text-xs shrink-0 mt-1">
                <Lock className="w-3 h-3 text-emerald-600" />
                Restricted Area
              </Badge>
            </div>

            {page === "overview" && <OverviewPage users={users} isLoading={isLoading} />}
            {page === "content" && <AdminContent />}
            {page === "calendar" && <AdminCalendar />}
            {page === "comments" && <CommentsDashboard />}
            {page === "voting" && <MinutesUploadCard />}
            {page === "recorder" && <AdminRecorder />}
            {page === "polls" && <AdminPolls />}
            {page === "feed" && <AdminFeed />}
            {page === "users" && <UsersPage users={users} isLoading={isLoading} error={error} />}
            {page === "activity" && <ActivityPage users={users} />}
          </div>
        </main>
      </div>
    </div>
  );
}
