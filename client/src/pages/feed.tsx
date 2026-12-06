import { useState } from "react";
import { useQuery, useMutation, useInfiniteQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import type { FeedPostWithMeta, FeedComment, ReactionType } from "@shared/schema";
import {
  Newspaper,
  Send,
  Globe,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  MessageCircle,
  Loader2,
} from "lucide-react";

const MAX_LEN = 2000;

const AVATAR_COLORS = [
  "bg-blue-500",
  "bg-emerald-500",
  "bg-violet-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-teal-500",
  "bg-indigo-500",
  "bg-orange-500",
];

function avatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function timeAgo(date: string | Date) {
  const d = new Date(date);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function fullTimestamp(date: string | Date) {
  return new Date(date).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const dims =
    size === "lg" ? "w-11 h-11 text-base" : size === "sm" ? "w-8 h-8 text-xs" : "w-10 h-10 text-sm";
  return (
    <div
      className={`${dims} ${avatarColor(name)} rounded-full flex items-center justify-center font-semibold text-white shrink-0 shadow-sm`}
    >
      {initials(name)}
    </div>
  );
}

function CommentSection({ postId }: { postId: number }) {
  const { toast } = useToast();
  const [text, setText] = useState("");

  const { data: comments, isLoading } = useQuery<FeedComment[]>({
    queryKey: ["/api/feed", postId, "comments"],
  });

  const addComment = useMutation({
    mutationFn: async (content: string) => {
      const res = await apiRequest("POST", `/api/feed/${postId}/comments`, { content });
      return res.json() as Promise<FeedComment>;
    },
    onSuccess: () => {
      setText("");
      queryClient.invalidateQueries({ queryKey: ["/api/feed", postId, "comments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
    },
    onError: (e: any) =>
      toast({ title: "Could not comment", description: e.message, variant: "destructive" }),
  });

  const trimmed = text.trim();

  return (
    <div className="px-4 py-3 border-t bg-muted/30 space-y-3">
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-8 w-2/3" />
        </div>
      ) : comments && comments.length > 0 ? (
        <div className="space-y-2.5">
          {comments.map((c) => (
            <div key={c.id} className="flex gap-2" data-testid={`comment-${c.id}`}>
              <Avatar name={c.authorName} size="sm" />
              <div className="min-w-0">
                <div className="bg-background rounded-2xl px-3 py-2 shadow-sm">
                  <p className="text-xs font-semibold leading-tight">{c.authorName}</p>
                  <p className="text-sm whitespace-pre-wrap break-words">{c.content}</p>
                </div>
                <p
                  className="text-[11px] text-muted-foreground mt-0.5 ml-1"
                  title={fullTimestamp(c.createdAt)}
                >
                  {timeAgo(c.createdAt)}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No comments yet. Start the conversation.</p>
      )}

      <form
        className="flex items-center gap-2 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (trimmed && !addComment.isPending) addComment.mutate(trimmed);
        }}
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a comment…"
          className="rounded-full bg-background"
          maxLength={1000}
          data-testid={`input-comment-${postId}`}
        />
        <Button
          type="submit"
          size="icon"
          className="rounded-full shrink-0"
          disabled={!trimmed || addComment.isPending}
          data-testid={`button-comment-${postId}`}
        >
          <Send className="w-4 h-4" />
        </Button>
      </form>
    </div>
  );
}

function PostCard({ post }: { post: FeedPostWithMeta }) {
  const { toast } = useToast();
  const [showComments, setShowComments] = useState(false);

  const react = useMutation({
    mutationFn: async (type: ReactionType) => {
      await apiRequest("POST", `/api/feed/${post.id}/react`, { type });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/feed"] }),
    onError: (e: any) =>
      toast({ title: "Could not react", description: e.message, variant: "destructive" }),
  });

  const totalReactions = post.validCount + post.invalidCount;

  return (
    <Card
      className="overflow-hidden shadow-sm hover:shadow-md transition-shadow"
      data-testid={`card-post-${post.id}`}
    >
      <div className="p-4 pb-3 flex items-center gap-3">
        <Avatar name={post.authorName} />
        <div className="min-w-0">
          <p
            className="font-semibold text-sm leading-tight truncate"
            data-testid={`text-author-${post.id}`}
          >
            {post.authorName}
          </p>
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <span
              title={fullTimestamp(post.createdAt)}
              className="cursor-default hover:underline"
              data-testid={`text-time-${post.id}`}
            >
              {timeAgo(post.createdAt)}
            </span>
            <span aria-hidden>·</span>
            <Globe className="w-3 h-3" />
          </p>
        </div>
      </div>

      <p
        className="px-4 pb-3 text-[15px] whitespace-pre-wrap leading-relaxed"
        data-testid={`text-content-${post.id}`}
      >
        {post.content}
      </p>

      {(totalReactions > 0 || post.commentCount > 0) && (
        <div className="px-4 pb-2 flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            {post.validCount > 0 && (
              <span className="flex items-center gap-1" data-testid={`count-valid-${post.id}`}>
                <span className="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center">
                  <ThumbsUp className="w-2.5 h-2.5 text-white" />
                </span>
                {post.validCount}
              </span>
            )}
            {post.invalidCount > 0 && (
              <span className="flex items-center gap-1" data-testid={`count-invalid-${post.id}`}>
                <span className="w-4 h-4 rounded-full bg-rose-500 flex items-center justify-center">
                  <ThumbsDown className="w-2.5 h-2.5 text-white" />
                </span>
                {post.invalidCount}
              </span>
            )}
          </div>
          {post.commentCount > 0 && (
            <button
              onClick={() => setShowComments(true)}
              className="hover:underline"
              data-testid={`link-comments-${post.id}`}
            >
              {post.commentCount} {post.commentCount === 1 ? "comment" : "comments"}
            </button>
          )}
        </div>
      )}

      <div className="px-2 py-1 border-t grid grid-cols-3 gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => react.mutate("valid")}
          disabled={react.isPending}
          className={`gap-2 ${post.myReaction === "valid" ? "text-emerald-600 font-semibold" : "text-muted-foreground"}`}
          data-testid={`button-valid-${post.id}`}
        >
          <ThumbsUp className="w-4 h-4" />
          Valid
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => react.mutate("invalid")}
          disabled={react.isPending}
          className={`gap-2 ${post.myReaction === "invalid" ? "text-rose-600 font-semibold" : "text-muted-foreground"}`}
          data-testid={`button-invalid-${post.id}`}
        >
          <ThumbsDown className="w-4 h-4" />
          Invalid
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowComments((s) => !s)}
          className="gap-2 text-muted-foreground"
          data-testid={`button-toggle-comments-${post.id}`}
        >
          <MessageCircle className="w-4 h-4" />
          Comment
        </Button>
      </div>

      {showComments && <CommentSection postId={post.id} />}
    </Card>
  );
}

export default function Feed() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [expanded, setExpanded] = useState(false);

  const displayName =
    (user?.firstName && `${user.firstName} ${user.lastName ?? ""}`.trim()) ||
    user?.username ||
    "You";

  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery<{ posts: FeedPostWithMeta[]; nextCursor: number | null }>({
    queryKey: ["/api/feed"],
    queryFn: async ({ pageParam }) => {
      const url = pageParam ? `/api/feed?cursor=${pageParam}` : "/api/feed";
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load feed");
      return res.json();
    },
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    refetchInterval: 15000,
  });

  const posts = data?.pages.flatMap((page) => page.posts);

  const postMutation = useMutation({
    mutationFn: async (text: string) => {
      const res = await apiRequest("POST", "/api/feed", { content: text });
      return res.json() as Promise<FeedPostWithMeta>;
    },
    onSuccess: (post) => {
      setContent("");
      setExpanded(false);
      if (post.status === "approved") {
        queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
        toast({ title: "Posted!", description: "Your post is now live in the community feed." });
      } else if (post.status === "rejected") {
        toast({
          title: "Sent for review",
          description:
            "Our AI couldn't confirm this is about Gadsden County, so it was sent to an admin for manual review.",
        });
      } else {
        toast({
          title: "Sent for review",
          description: "Your post is awaiting admin approval and will appear once approved.",
        });
      }
    },
    onError: (e: any) =>
      toast({ title: "Could not post", description: e.message, variant: "destructive" }),
  });

  const trimmed = content.trim();
  const canPost = trimmed.length >= 5 && trimmed.length <= MAX_LEN && !postMutation.isPending;

  return (
    <div className="h-full overflow-y-auto pb-24 bg-muted/30" data-scroll-container>
      <div className="max-w-xl mx-auto px-3 sm:px-4 py-4 space-y-4">
        <div className="space-y-1 px-1">
          <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-feed-title">
            <Newspaper className="w-6 h-6 text-primary" />
            Community Feed
          </h1>
          <p className="text-sm text-muted-foreground flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            AI-checked for relevance.
          </p>
        </div>

        <Card className="p-3 sm:p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <Avatar name={displayName} size="lg" />
            <div className="flex-1 min-w-0">
              {!expanded ? (
                <button
                  onClick={() => setExpanded(true)}
                  className="w-full text-left px-4 py-2.5 rounded-full bg-muted hover:bg-muted/70 transition-colors text-muted-foreground text-sm"
                  data-testid="button-open-composer"
                >
                  What's happening in Gadsden County, {displayName.split(" ")[0]}?
                </button>
              ) : (
                <div className="space-y-3">
                  <Textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Share news or updates about Gadsden County…"
                    className="min-h-28 resize-none border-none focus-visible:ring-0 shadow-none p-0 text-[15px]"
                    maxLength={MAX_LEN}
                    autoFocus
                    data-testid="input-post-content"
                  />
                  <div className="flex items-center justify-between gap-2 border-t pt-3">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {trimmed.length}/{MAX_LEN}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setExpanded(false);
                          setContent("");
                        }}
                        disabled={postMutation.isPending}
                        data-testid="button-cancel-post"
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={() => postMutation.mutate(trimmed)}
                        disabled={!canPost}
                        data-testid="button-submit-post"
                      >
                        <Send className="w-4 h-4 mr-2" />
                        {postMutation.isPending ? "Posting…" : "Post"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>

        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="p-4 space-y-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-10 h-10 rounded-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-2.5 w-16" />
                  </div>
                </div>
                <Skeleton className="h-12 w-full" />
              </Card>
            ))}
          </div>
        ) : !posts || posts.length === 0 ? (
          <Card className="p-8 text-center shadow-sm">
            <Newspaper className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              No posts yet. Be the first to share something about Gadsden County.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
            {hasNextPage && (
              <div className="flex justify-center pt-1 pb-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  data-testid="button-load-more"
                >
                  {isFetchingNextPage ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Loading…
                    </>
                  ) : (
                    "Load more posts"
                  )}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
