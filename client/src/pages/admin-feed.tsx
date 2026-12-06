import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import type { FeedPost } from "@shared/schema";
import { Newspaper, CheckCircle2, Trash2, Loader2, Bot } from "lucide-react";

function statusBadge(status: string) {
  if (status === "rejected") return <Badge className="bg-red-600 text-white">AI rejected</Badge>;
  if (status === "pending") return <Badge className="bg-amber-500 text-white">Needs review</Badge>;
  return <Badge className="bg-green-600 text-white">Approved</Badge>;
}

export default function AdminFeed() {
  const { toast } = useToast();
  const [deleteTarget, setDeleteTarget] = useState<FeedPost | null>(null);

  const { data: posts, isLoading } = useQuery<FeedPost[]>({
    queryKey: ["/api/admin/feed-posts"],
    refetchInterval: 10000,
  });

  const approveMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("PATCH", `/api/admin/feed-posts/${id}/approve`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/feed-posts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      toast({ title: "Post approved", description: "It's now live in the community feed." });
    },
    onError: (e: any) =>
      toast({ title: "Could not approve", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/admin/feed-posts/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/feed-posts"] });
      setDeleteTarget(null);
      toast({ title: "Post deleted" });
    },
    onError: (e: any) =>
      toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Newspaper className="w-5 h-5 text-primary" />
          Community Feed — Pending Approval
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Posts the AI could not confirm are about Gadsden County appear here. Approve to publish
          them to everyone, or delete them permanently.
        </p>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : !posts || posts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing waiting for review. Posts the AI approves go live automatically.
          </p>
        ) : (
          <div className="space-y-3">
            {posts.map((post) => (
              <div
                key={post.id}
                className="rounded-lg border p-3 space-y-2"
                data-testid={`card-review-post-${post.id}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium truncate">{post.authorName}</p>
                  {statusBadge(post.status)}
                </div>
                <p className="text-sm whitespace-pre-wrap">{post.content}</p>
                {post.aiReason && (
                  <p className="text-xs text-muted-foreground flex items-start gap-1.5">
                    <Bot className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>{post.aiReason}</span>
                  </p>
                )}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-muted-foreground">
                    {new Date(post.createdAt).toLocaleString()}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      className="h-8 bg-green-600 hover:bg-green-700 text-white"
                      disabled={approveMutation.isPending}
                      onClick={() => approveMutation.mutate(post.id)}
                      data-testid={`button-approve-post-${post.id}`}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-1.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 text-destructive"
                      disabled={deleteMutation.isPending}
                      onClick={() => setDeleteTarget(post)}
                      data-testid={`button-delete-post-${post.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this post?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the post by {deleteTarget?.authorName}. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-post">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              data-testid="button-confirm-delete-post"
            >
              {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
