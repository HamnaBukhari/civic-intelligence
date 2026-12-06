import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { insertPublicCommentSchema, type MeetingSummary, type Decision } from "@shared/schema";
import { MessageSquarePlus, CheckCircle2 } from "lucide-react";

const commentFormSchema = insertPublicCommentSchema.extend({
  name: z.string().max(100).optional(),
});
type CommentFormData = z.infer<typeof commentFormSchema>;

export default function Comment() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [submitted, setSubmitted] = useState(false);

  const { data: decisions } = useQuery<Decision[]>({ queryKey: ["/api/decisions"] });
  const { data: summaries } = useQuery<MeetingSummary[]>({ queryKey: ["/api/meeting-summaries"] });
  const { data: scrapedMeetings } = useQuery<{
    recentMeetings: { name: string }[];
    upcomingMeetings: { name: string }[];
  }>({ queryKey: ["/api/scraped-meetings"] });

  const GENERAL_TOPICS = [
    "Roads & Infrastructure",
    "County Budget & Taxes",
    "Public Safety",
    "Planning & Zoning",
    "Parks & Recreation",
    "County Services",
  ];

  const topics = [
    ...(decisions || []).filter((d) => d.status === "upcoming").slice(0, 8).map((d) => d.title),
    ...(summaries || []).slice(0, 5).map((s) => s.meetingTitle),
    ...(scrapedMeetings?.upcomingMeetings || []).slice(0, 5).map((m) => m.name),
    ...(scrapedMeetings?.recentMeetings || []).slice(0, 5).map((m) => m.name),
    ...GENERAL_TOPICS,
  ].filter((v, i, a) => a.indexOf(v) === i);

  const defaultName = user ? [user.firstName, user.lastName].filter(Boolean).join(" ") : "";

  const form = useForm<CommentFormData>({
    resolver: zodResolver(commentFormSchema),
    defaultValues: { name: defaultName, topic: "", position: "neutral", comment: "" },
  });

  const mutation = useMutation({
    mutationFn: async (data: CommentFormData) =>
      apiRequest("POST", "/api/public-comments", data),
    onSuccess: () => {
      setSubmitted(true);
      form.reset({ name: defaultName, topic: "", position: "neutral", comment: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/public-comments"] });
      toast({ title: "Comment submitted", description: "Thank you! Your voice has been recorded for county leaders." });
    },
    onError: (err: any) => {
      toast({ title: "Could not submit", description: err.message, variant: "destructive" });
    },
  });

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-comment-title">
            <MessageSquarePlus className="w-6 h-6 text-primary" />
            Comment to the County
          </h1>
          <p className="text-sm text-muted-foreground">
            Tell county leaders what you think. Comments are collected and summarized for commissioners
            before they vote.
          </p>
        </div>

        {submitted ? (
          <Card className="border-green-300 dark:border-green-800">
            <CardContent className="pt-6 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto" />
              <h3 className="font-bold text-lg" data-testid="text-comment-thanks">Thank You!</h3>
              <p className="text-sm text-muted-foreground">
                Your comment has been recorded and will be included in reports prepared for county commissioners.
              </p>
              <Button variant="outline" onClick={() => setSubmitted(false)} data-testid="button-comment-another">
                Submit Another Comment
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Share Your Voice</CardTitle>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit((d) => mutation.mutate(d))} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="topic"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>What is your comment about?</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-comment-topic">
                              <SelectValue placeholder="Choose a topic" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {topics.map((t) => (
                              <SelectItem key={t} value={t}>{t}</SelectItem>
                            ))}
                            <SelectItem value="Other county issue">Other county issue</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="position"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Your position</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-comment-position">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="support">I support this</SelectItem>
                            <SelectItem value="oppose">I oppose this</SelectItem>
                            <SelectItem value="neutral">Neutral / just a question</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="comment"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Your comment</FormLabel>
                        <FormControl>
                          <Textarea
                            rows={5}
                            placeholder="What do you want county leaders to know?"
                            data-testid="input-comment-text"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Your name (optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="Jane Doe" data-testid="input-comment-name" {...field} value={field.value ?? ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full h-12" disabled={mutation.isPending} data-testid="button-submit-comment">
                    {mutation.isPending ? "Submitting…" : "Submit Comment"}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
