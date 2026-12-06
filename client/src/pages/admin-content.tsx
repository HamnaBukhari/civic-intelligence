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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import { format, parse, isValid } from "date-fns";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { Decision, CivicEvent, MeetingSummary } from "@shared/schema";
import { Plus, Pencil, Trash2, Loader2, Gavel, CalendarDays, FileText, CalendarIcon } from "lucide-react";

function parseDisplayDate(value: string): Date | undefined {
  if (!value) return undefined;
  const d = parse(value, "MMMM d, yyyy", new Date());
  return isValid(d) ? d : undefined;
}

function DatePickerField({
  value,
  onChange,
  testId,
}: {
  value: string;
  onChange: (v: string) => void;
  testId: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseDisplayDate(value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn("w-full justify-start text-left font-normal", !value && "text-muted-foreground")}
          data-testid={testId}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {value || "Pick a date"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(d) => {
            if (d) onChange(format(d, "MMMM d, yyyy"));
            setOpen(false);
          }}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}

function ConfirmDelete({
  open,
  onOpenChange,
  onConfirm,
  label,
  pending,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfirm: () => void;
  label: string;
  pending: boolean;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {label}?</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently remove it from the platform. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={onConfirm}
            disabled={pending}
            data-testid="button-confirm-delete"
          >
            {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const DECISION_TYPES = ["Ordinance", "Budget", "Contract", "Zoning", "Policy", "Resolution", "Other"];
const DECISION_STATUSES = ["upcoming", "in_progress", "completed"];
const PROCESS_STAGES = [
  { id: "proposal", label: "Proposal" },
  { id: "committee", label: "Committee Review" },
  { id: "public_hearing", label: "Public Hearing" },
  { id: "vote", label: "Commission Vote" },
  { id: "implementation", label: "Implementation" },
];
const EVENT_TYPES = ["meeting", "deadline", "town-hall", "workshop", "hearing", "other"];

interface DecisionForm {
  title: string;
  type: string;
  date: string;
  description: string;
  status: string;
  processStage: string;
  department: string;
  location: string;
}

const emptyDecision: DecisionForm = {
  title: "",
  type: "Policy",
  date: "",
  description: "",
  status: "upcoming",
  processStage: "proposal",
  department: "",
  location: "",
};

function DecisionsManager() {
  const { toast } = useToast();
  const { data: decisions, isLoading } = useQuery<Decision[]>({ queryKey: ["/api/decisions"] });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Decision | null>(null);
  const [form, setForm] = useState<DecisionForm>(emptyDecision);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["/api/decisions"] });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        title: form.title.trim(),
        type: form.type,
        date: form.date.trim(),
        description: form.description.trim(),
        status: form.status,
        processStage: form.processStage,
        department: form.department.trim() || null,
        location: form.location.trim() || null,
      };
      if (editing) {
        await apiRequest("PATCH", `/api/admin/decisions/${editing.id}`, body);
      } else {
        await apiRequest("POST", "/api/admin/decisions", body);
      }
    },
    onSuccess: () => {
      invalidate();
      setDialogOpen(false);
      toast({ title: editing ? "Decision updated" : "Decision published" });
    },
    onError: (e: any) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/admin/decisions/${id}`),
    onSuccess: () => {
      invalidate();
      setDeleteId(null);
      toast({ title: "Decision deleted" });
    },
    onError: (e: any) => toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyDecision);
    setDialogOpen(true);
  };
  const openEdit = (d: Decision) => {
    setEditing(d);
    setForm({
      title: d.title,
      type: d.type,
      date: d.date,
      description: d.description,
      status: d.status,
      processStage: d.processStage || "proposal",
      department: d.department || "",
      location: d.location || "",
    });
    setDialogOpen(true);
  };

  const valid = form.title.trim() && form.date.trim() && form.description.trim();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-lg flex items-center gap-2">
          <Gavel className="w-5 h-5 text-primary" />
          Upcoming Decisions
        </CardTitle>
        <Button size="sm" onClick={openCreate} data-testid="button-add-decision">
          <Plus className="w-4 h-4 mr-1" /> Add
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : !decisions || decisions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No decisions published. Add real county decisions here — they appear on the Decisions page, the public
            Transparency portal, and the comment topic list.
          </p>
        ) : (
          decisions.map((d) => (
            <div key={d.id} className="rounded-lg border p-3 flex items-start justify-between gap-3" data-testid={`row-decision-${d.id}`}>
              <div className="min-w-0">
                <p className="text-sm font-medium">{d.title}</p>
                <p className="text-xs text-muted-foreground">
                  {d.type} • {d.date} • <Badge variant="outline" className="text-[10px] py-0">{d.status}</Badge>
                </p>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(d)} data-testid={`button-edit-decision-${d.id}`}>
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(d.id)} data-testid={`button-delete-decision-${d.id}`}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Decision" : "Add Decision"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. FY2027 Budget Adoption" data-testid="input-decision-title" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger data-testid="select-decision-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DECISION_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger data-testid="select-decision-status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DECISION_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Date</Label>
                <DatePickerField value={form.date} onChange={(v) => setForm({ ...form, date: v })} testId="input-decision-date" />
              </div>
              <div>
                <Label>Process Stage</Label>
                <Select value={form.processStage} onValueChange={(v) => setForm({ ...form, processStage: v })}>
                  <SelectTrigger data-testid="select-decision-stage"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PROCESS_STAGES.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={4} placeholder="Plain-English description of what the county is deciding" data-testid="input-decision-description" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Department (optional)</Label>
                <Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} data-testid="input-decision-department" />
              </div>
              <div>
                <Label>Location (optional)</Label>
                <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} data-testid="input-decision-location" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate()} disabled={!valid || saveMutation.isPending} data-testid="button-save-decision">
              {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : editing ? "Save Changes" : "Publish"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        open={deleteId !== null}
        onOpenChange={(v) => !v && setDeleteId(null)}
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        label="decision"
        pending={deleteMutation.isPending}
      />
    </Card>
  );
}

interface EventForm {
  title: string;
  date: string;
  time: string;
  location: string;
  type: string;
  description: string;
}

const emptyEvent: EventForm = { title: "", date: "", time: "", location: "", type: "meeting", description: "" };

function EventsManager() {
  const { toast } = useToast();
  const { data: events, isLoading } = useQuery<CivicEvent[]>({ queryKey: ["/api/civic-events"] });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CivicEvent | null>(null);
  const [form, setForm] = useState<EventForm>(emptyEvent);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["/api/civic-events"] });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        title: form.title.trim(),
        date: form.date.trim(),
        time: form.time.trim() || null,
        location: form.location.trim() || null,
        type: form.type,
        description: form.description.trim() || null,
      };
      if (editing) {
        await apiRequest("PATCH", `/api/admin/events/${editing.id}`, body);
      } else {
        await apiRequest("POST", "/api/admin/events", body);
      }
    },
    onSuccess: () => {
      invalidate();
      setDialogOpen(false);
      toast({ title: editing ? "Event updated" : "Event published" });
    },
    onError: (e: any) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/admin/events/${id}`),
    onSuccess: () => {
      invalidate();
      setDeleteId(null);
      toast({ title: "Event deleted" });
    },
    onError: (e: any) => toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });

  const openCreate = () => { setEditing(null); setForm(emptyEvent); setDialogOpen(true); };
  const openEdit = (ev: CivicEvent) => {
    setEditing(ev);
    setForm({
      title: ev.title,
      date: ev.date,
      time: ev.time || "",
      location: ev.location || "",
      type: ev.type,
      description: ev.description || "",
    });
    setDialogOpen(true);
  };

  const valid = form.title.trim() && form.date.trim();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-lg flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-primary" />
          Civic Events
        </CardTitle>
        <Button size="sm" onClick={openCreate} data-testid="button-add-event">
          <Plus className="w-4 h-4 mr-1" /> Add
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : !events || events.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No events published. Add real county events here — they appear on the Civic Calendar alongside scraped
            Granicus meetings.
          </p>
        ) : (
          events.map((ev) => (
            <div key={ev.id} className="rounded-lg border p-3 flex items-start justify-between gap-3" data-testid={`row-event-${ev.id}`}>
              <div className="min-w-0">
                <p className="text-sm font-medium">{ev.title}</p>
                <p className="text-xs text-muted-foreground">
                  {ev.type} • {ev.date}{ev.time ? ` • ${ev.time}` : ""}{ev.location ? ` • ${ev.location}` : ""}
                </p>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(ev)} data-testid={`button-edit-event-${ev.id}`}>
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(ev.id)} data-testid={`button-delete-event-${ev.id}`}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Event" : "Add Event"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. BOCC Regular Meeting" data-testid="input-event-title" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Date</Label>
                <DatePickerField value={form.date} onChange={(v) => setForm({ ...form, date: v })} testId="input-event-date" />
              </div>
              <div>
                <Label>Time (optional)</Label>
                <Input value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} placeholder="e.g. 6:00 PM" data-testid="input-event-time" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger data-testid="select-event-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {EVENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Location (optional)</Label>
                <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} data-testid="input-event-location" />
              </div>
            </div>
            <div>
              <Label>Description (optional)</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} data-testid="input-event-description" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate()} disabled={!valid || saveMutation.isPending} data-testid="button-save-event">
              {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : editing ? "Save Changes" : "Publish"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        open={deleteId !== null}
        onOpenChange={(v) => !v && setDeleteId(null)}
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        label="event"
        pending={deleteMutation.isPending}
      />
    </Card>
  );
}

function SummariesManager() {
  const { toast } = useToast();
  const { data: summaries, isLoading } = useQuery<MeetingSummary[]>({ queryKey: ["/api/meeting-summaries"] });
  const [editing, setEditing] = useState<MeetingSummary | null>(null);
  const [text, setText] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["/api/meeting-summaries"] });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      await apiRequest("PATCH", `/api/admin/meeting-summaries/${editing.id}`, { summary: text.trim() });
    },
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast({ title: "Summary updated" });
    },
    onError: (e: any) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/admin/meeting-summaries/${id}`),
    onSuccess: () => {
      invalidate();
      setDeleteId(null);
      toast({ title: "Summary removed from Transparency portal" });
    },
    onError: (e: any) => toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <FileText className="w-5 h-5 text-primary" />
          Published Meeting Summaries
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          These AI-generated summaries are shown on the public Transparency portal. You can edit the wording or
          unpublish any of them.
        </p>
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : !summaries || summaries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No published summaries yet. Summaries are created automatically when a meeting is summarized on the
            Decisions page.
          </p>
        ) : (
          summaries.map((s) => (
            <div key={s.id} className="rounded-lg border p-3 space-y-1.5" data-testid={`row-summary-${s.id}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{s.meetingTitle}</p>
                  <p className="text-xs text-muted-foreground">{s.meetingDate}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditing(s); setText(s.summary); }} data-testid={`button-edit-summary-${s.id}`}>
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(s.id)} data-testid={`button-delete-summary-${s.id}`}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">{s.summary}</p>
            </div>
          ))
        )}
      </CardContent>

      <Dialog open={editing !== null} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Edit Summary</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-3">
              <p className="text-sm font-medium">{editing.meetingTitle} — {editing.meetingDate}</p>
              <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={12} data-testid="input-summary-text" />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate()} disabled={!text.trim() || saveMutation.isPending} data-testid="button-save-summary">
              {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        open={deleteId !== null}
        onOpenChange={(v) => !v && setDeleteId(null)}
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        label="summary"
        pending={deleteMutation.isPending}
      />
    </Card>
  );
}

export default function AdminContent() {
  return (
    <Tabs defaultValue="decisions" className="space-y-4">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="decisions" data-testid="tab-decisions">
          <Gavel className="w-4 h-4 mr-1.5 hidden sm:inline" />
          Decisions
        </TabsTrigger>
        <TabsTrigger value="events" data-testid="tab-events">
          <CalendarDays className="w-4 h-4 mr-1.5 hidden sm:inline" />
          Events
        </TabsTrigger>
        <TabsTrigger value="summaries" data-testid="tab-summaries">
          <FileText className="w-4 h-4 mr-1.5 hidden sm:inline" />
          Summaries
        </TabsTrigger>
      </TabsList>
      <TabsContent value="decisions">
        <DecisionsManager />
      </TabsContent>
      <TabsContent value="events">
        <EventsManager />
      </TabsContent>
      <TabsContent value="summaries">
        <SummariesManager />
      </TabsContent>
    </Tabs>
  );
}
