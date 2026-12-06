import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import type { PollResults } from "@shared/schema";
import { Plus, Pencil, Trash2, Loader2, BarChart3, X, Radio } from "lucide-react";

interface PollForm {
  question: string;
  description: string;
  options: string[];
  status: "open" | "closed";
}

const emptyForm: PollForm = {
  question: "",
  description: "",
  options: ["", ""],
  status: "open",
};

function ResultBar({ label, count, total }: { label: string; count: number; total: number }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="space-y-1" data-testid={`result-bar-${label}`}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate">{label}</span>
        <span className="text-muted-foreground shrink-0 tabular-nums">
          {count} · {pct}%
        </span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function AdminPolls() {
  const { toast } = useToast();
  const { data: polls, isLoading } = useQuery<PollResults[]>({
    queryKey: ["/api/admin/polls"],
    refetchInterval: 5000,
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PollResults | null>(null);
  const [form, setForm] = useState<PollForm>(emptyForm);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["/api/admin/polls"] });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        question: form.question.trim(),
        description: form.description.trim() || null,
        options: form.options.map((o) => o.trim()).filter(Boolean),
        status: form.status,
      };
      if (editing) {
        await apiRequest("PATCH", `/api/admin/polls/${editing.id}`, body);
      } else {
        await apiRequest("POST", "/api/admin/polls", body);
      }
    },
    onSuccess: () => {
      invalidate();
      setDialogOpen(false);
      toast({ title: editing ? "Poll updated" : "Poll created" });
    },
    onError: (e: any) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: "open" | "closed" }) =>
      apiRequest("PATCH", `/api/admin/polls/${id}`, { status }),
    onSuccess: () => {
      invalidate();
      toast({ title: "Poll status updated" });
    },
    onError: (e: any) => toast({ title: "Could not update", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/admin/polls/${id}`),
    onSuccess: () => {
      invalidate();
      setDeleteId(null);
      toast({ title: "Poll deleted" });
    },
    onError: (e: any) => toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (p: PollResults) => {
    setEditing(p);
    setForm({
      question: p.question,
      description: p.description || "",
      options: p.options.length >= 2 ? [...p.options] : [...p.options, ""],
      status: p.status === "closed" ? "closed" : "open",
    });
    setDialogOpen(true);
  };

  const setOption = (i: number, value: string) => {
    setForm((f) => ({ ...f, options: f.options.map((o, idx) => (idx === i ? value : o)) }));
  };
  const addOption = () => setForm((f) => ({ ...f, options: [...f.options, ""] }));
  const removeOption = (i: number) =>
    setForm((f) => ({ ...f, options: f.options.filter((_, idx) => idx !== i) }));

  const cleanedOptions = form.options.map((o) => o.trim()).filter(Boolean);
  const valid = form.question.trim().length >= 5 && cleanedOptions.length >= 2;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-lg flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-primary" />
            Polls
          </CardTitle>
          <Button size="sm" onClick={openCreate} data-testid="button-add-poll">
            <Plus className="w-4 h-4 mr-1" /> New Poll
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-emerald-500" />
            Results refresh automatically every few seconds. Signed-in citizens can vote once per poll.
          </p>

          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : !polls || polls.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No polls yet. Create a poll to gather constituent sentiment on county decisions and topics.
            </p>
          ) : (
            polls.map((p) => (
              <div key={p.id} className="rounded-lg border p-4 space-y-3" data-testid={`card-admin-poll-${p.id}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold">{p.question}</p>
                      <Badge
                        className={
                          p.status === "open"
                            ? "bg-green-600 text-white"
                            : "bg-gray-500 text-white"
                        }
                        data-testid={`badge-poll-status-${p.id}`}
                      >
                        {p.status === "open" ? "Open" : "Closed"}
                      </Badge>
                    </div>
                    {p.description && (
                      <p className="text-xs text-muted-foreground mt-0.5">{p.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <div className="flex items-center gap-1.5 mr-1">
                      <Switch
                        checked={p.status === "open"}
                        onCheckedChange={(checked) =>
                          statusMutation.mutate({ id: p.id, status: checked ? "open" : "closed" })
                        }
                        disabled={statusMutation.isPending}
                        data-testid={`switch-poll-status-${p.id}`}
                      />
                    </div>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(p)} data-testid={`button-edit-poll-${p.id}`}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(p.id)} data-testid={`button-delete-poll-${p.id}`}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {p.options.map((opt, i) => (
                    <ResultBar key={i} label={opt} count={p.tallies[i] ?? 0} total={p.totalVotes} />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground" data-testid={`text-poll-total-${p.id}`}>
                  {p.totalVotes} total vote{p.totalVotes !== 1 ? "s" : ""}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Poll" : "New Poll"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Question</Label>
              <Input
                value={form.question}
                onChange={(e) => setForm({ ...form, question: e.target.value })}
                placeholder="e.g. Should the county expand the recycling program?"
                data-testid="input-poll-question"
              />
            </div>
            <div>
              <Label>Description (optional)</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={2}
                placeholder="Add context so voters understand what they're voting on"
                data-testid="input-poll-description"
              />
            </div>
            <div>
              <Label>Options</Label>
              <div className="space-y-2 mt-1">
                {form.options.map((opt, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input
                      value={opt}
                      onChange={(e) => setOption(i, e.target.value)}
                      placeholder={`Option ${i + 1}`}
                      data-testid={`input-poll-option-${i}`}
                    />
                    {form.options.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 shrink-0 text-destructive"
                        onClick={() => removeOption(i)}
                        data-testid={`button-remove-option-${i}`}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              {form.options.length < 10 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={addOption}
                  data-testid="button-add-option"
                >
                  <Plus className="w-4 h-4 mr-1" /> Add option
                </Button>
              )}
              {editing && editing.totalVotes > 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">
                  This poll already has votes. Editing or reordering options may not align with previously
                  recorded votes.
                </p>
              )}
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label className="cursor-pointer">Open for voting</Label>
                <p className="text-xs text-muted-foreground">Closed polls show results but reject new votes.</p>
              </div>
              <Switch
                checked={form.status === "open"}
                onCheckedChange={(checked) => setForm({ ...form, status: checked ? "open" : "closed" })}
                data-testid="switch-form-poll-status"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate()} disabled={!valid || saveMutation.isPending} data-testid="button-save-poll">
              {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : editing ? "Save Changes" : "Create Poll"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete poll?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the poll and all of its recorded votes. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-poll">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete-poll"
            >
              {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
