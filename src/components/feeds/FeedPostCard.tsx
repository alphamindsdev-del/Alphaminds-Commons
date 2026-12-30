import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  Link2,
  Loader2,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Reply,
  Send,
  Share2,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { cn, getMediaUrl, timeAgo } from "@/lib/utils";
import { Avatar } from "@/components/common/Avatar";
import { useAuthStore } from "@/store/authStore";
import { isAdminRole } from "../../../workers/shared/features";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  getCategoryMeta,
  type FeedComment,
  type FeedPost,
} from "@/lib/feeds";

function isVideoKey(key: string) {
  return /\.(mp4|webm|mov|m4v|ogv)(\?|$)/i.test(key);
}

function formatEventDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatEventTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function FeedPostCard({
  post,
  isAdmin,
  onEdit,
}: {
  post: FeedPost;
  isAdmin: boolean;
  onEdit: (post: FeedPost) => void;
}) {
  const qc = useQueryClient();
  const { member } = useAuthStore();
  const currentUserId = member?.id ?? null;
  const isOwner = !!currentUserId && currentUserId === post.author.id;
  const canManage = isOwner || isAdmin;
  const official = Boolean(post.is_official);
  const adminAuthor = isAdminRole(post.author.role);
  const categoryMeta = getCategoryMeta(post.category);
  const CategoryIcon = categoryMeta.icon;

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);

  const invalidatePosts = () => qc.invalidateQueries({ queryKey: ["feed-posts"] });
  const invalidateComments = () =>
    qc.invalidateQueries({ queryKey: ["feed-comments", post.id] });

  const reactMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/v1/feeds/posts/${post.id}/reactions`, {
        method: "POST",
        body: JSON.stringify({ emoji: "❤️" }),
      }),
    onSuccess: invalidatePosts,
    onError: (err: Error) => toast.error(err.message ?? "Could not react"),
  });

  const bookmarkMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ bookmarked: boolean }>(`/v1/feeds/posts/${post.id}/bookmark`, {
        method: "POST",
      }),
    onSuccess: (res) => {
      toast.success(res.bookmarked ? "Saved to bookmarks" : "Removed from bookmarks");
      invalidatePosts();
    },
    onError: (err: Error) => toast.error(err.message ?? "Could not update bookmark"),
  });

  const pinMutation = useMutation({
    mutationFn: (pinned: boolean) =>
      apiFetch(`/v1/feeds/posts/${post.id}/pin`, {
        method: "POST",
        body: JSON.stringify({ pinned }),
      }),
    onSuccess: (_, pinned) => {
      toast.success(pinned ? "Post pinned to the top" : "Post unpinned");
      invalidatePosts();
    },
    onError: (err: Error) => toast.error(err.message ?? "Could not update pin"),
  });

  const deletePostMutation = useMutation({
    mutationFn: () => apiFetch(`/v1/feeds/posts/${post.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Post deleted");
      invalidatePosts();
    },
    onError: (err: Error) => toast.error(err.message ?? "Could not delete post"),
  });

  const rsvpMutation = useMutation({
    mutationFn: (status: "going" | "not_going") =>
      apiFetch(`/v1/events/${post.event?.id}/rsvp`, {
        method: "POST",
        body: JSON.stringify({ status }),
      }),
    onSuccess: (_, status) => {
      toast.success(status === "going" ? "You're going!" : "RSVP updated");
      invalidatePosts();
      if (post.event?.id) {
        qc.invalidateQueries({ queryKey: ["event", post.event.id] });
      }
      qc.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (err: Error) => toast.error(err.message ?? "Could not update RSVP"),
  });

  const commentsQuery = useQuery<{ data: FeedComment[] }>({
    queryKey: ["feed-comments", post.id],
    queryFn: () => apiFetch<{ data: FeedComment[] }>(`/v1/feeds/posts/${post.id}/comments`),
    enabled: commentsOpen,
    staleTime: 5_000,
  });
  const comments = commentsQuery.data?.data ?? [];

  const addCommentMutation = useMutation({
    mutationFn: (payload: { content: string; parent_id?: string | null }) =>
      apiFetch(`/v1/feeds/posts/${post.id}/comments`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setCommentText("");
      setReplyTo(null);
      invalidateComments();
      invalidatePosts();
    },
    onError: (err: Error) => toast.error(err.message ?? "Could not post comment"),
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) =>
      apiFetch(`/v1/feeds/comments/${commentId}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Comment deleted");
      invalidateComments();
      invalidatePosts();
    },
    onError: (err: Error) => toast.error(err.message ?? "Could not delete comment"),
  });

  const handleShare = async () => {
    const url = `${window.location.origin}/feeds?post=${post.id}`;
    const title = post.title || `Post by ${post.author.display_name}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text: post.content.slice(0, 120), url });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Post link copied to clipboard");
    } catch {
      toast.error("Could not copy post link");
    }
  };

  const handleDelete = () => {
    if (window.confirm("Delete this post? It will be removed from the feed.")) {
      deletePostMutation.mutate();
    }
  };

  const submitComment = () => {
    const content = commentText.trim();
    if (!content) return;
    addCommentMutation.mutate({
      content,
      parent_id: replyTo?.id ?? null,
    });
  };

  const commentIds = new Set(comments.map((comment) => comment.id));
  const rootComments = comments.filter(
    (comment) => !comment.parent_id || !commentIds.has(comment.parent_id),
  );

  const renderComment = (comment: FeedComment, depth: number, keyPrefix: string): ReactNode => {
    const children = comments.filter((item) => item.parent_id === comment.id);
    const canDeleteComment =
      isAdmin || (!!currentUserId && currentUserId === comment.author_id);
    const commenterIsAdmin = isAdminRole(comment.author.role);
    return (
      <div key={`${keyPrefix}-${comment.id}`} className="min-w-0">
        <div className="flex items-start gap-2.5">
          <Avatar
            name={comment.author.display_name}
            src={comment.author.avatar_r2_key}
            size="sm"
            className="h-8 w-8 text-[11px]"
          />
          <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-surface dark:bg-card border border-border/70 px-3 py-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-xs font-bold text-text-primary">
                {comment.author.display_name}
              </span>
              {commenterIsAdmin && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-accent-dark-green/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-accent-dark-green dark:text-accent">
                  <ShieldCheck className="h-2.5 w-2.5" /> Admin
                </span>
              )}
              <span className="text-[10px] text-text-secondary">
                {timeAgo(comment.created_at)}
              </span>
            </div>
            <p className="mt-1 text-sm text-text-primary whitespace-pre-line break-words">
              {comment.content}
            </p>
            <div className="mt-1.5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setReplyTo({ id: comment.id, name: comment.author.display_name });
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-secondary hover:text-accent-dark-green dark:hover:text-accent"
              >
                <Reply className="h-3 w-3" /> Reply
              </button>
              {canDeleteComment && (
                <button
                  type="button"
                  onClick={() => deleteCommentMutation.mutate(comment.id)}
                  disabled={deleteCommentMutation.isPending}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-secondary hover:text-destructive disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              )}
            </div>
          </div>
        </div>
        {children.length > 0 && (
          <div className="mt-2 space-y-2 border-l-2 border-divider ml-4 pl-3 sm:ml-5">
            {children.map((child) => renderComment(child, depth + 1, `${keyPrefix}-${comment.id}`))}
          </div>
        )}
      </div>
    );
  };

  return (
    <article
      id={`post-${post.id}`}
      className={cn(
        "rounded-2xl border overflow-hidden transition-shadow",
        official || adminAuthor
          ? "border-[#16321F]/25 dark:border-accent/25 bg-[#F7FAF1] dark:bg-[#121C15] border-l-4 border-l-[#16321F] dark:border-l-accent"
          : "border-border bg-card card-shadow",
        post.is_pinned && !(official || adminAuthor) && "ring-1 ring-accent-dark-green/15",
      )}
    >
      {post.is_pinned && (
        <div className="flex items-center gap-1.5 px-4 sm:px-5 py-2 bg-[#16321F]/[0.08] dark:bg-accent/10 border-b border-[#16321F]/10 dark:border-accent/15 text-[11px] font-bold text-[#16321F] dark:text-accent">
          <Pin className="h-3.5 w-3.5" />
          <span>Pinned by Admin</span>
          {post.pinned_by_name && (
            <span className="font-medium opacity-70">· {post.pinned_by_name}</span>
          )}
        </div>
      )}

      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Avatar
            name={post.author.display_name}
            src={post.author.avatar_r2_key}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link
                to="/profile/$username"
                params={{ username: post.author.username }}
                className="text-sm font-bold text-text-primary hover:underline truncate max-w-[180px] sm:max-w-none"
              >
                {post.author.display_name}
              </Link>
              {adminAuthor && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#16321F] text-white dark:bg-accent dark:text-[#1F2A1A] px-2 py-0.5 text-[9px] font-black uppercase tracking-wider">
                  <ShieldCheck className="h-3 w-3" /> Admin
                </span>
              )}
              {official && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent text-[#1F2A1A] px-2 py-0.5 text-[9px] font-black uppercase tracking-wider">
                  <CheckCircle2 className="h-3 w-3" /> Official
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-text-secondary">
              <span className="truncate">@{post.author.username}</span>
              <span>·</span>
              <span title={new Date(post.created_at).toLocaleString()}>
                {timeAgo(post.created_at)}
              </span>
              {post.updated_at && post.updated_at !== post.created_at && (
                <span className="text-[10px]">(edited)</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold",
                categoryMeta.badgeClass,
              )}
            >
              <CategoryIcon className="h-3 w-3" />
              {categoryMeta.label}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-8 w-8 rounded-full flex items-center justify-center text-text-secondary hover:bg-subtle hover:text-text-primary transition-colors"
                  aria-label="Post options"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onSelect={handleShare} className="cursor-pointer gap-2">
                  <Share2 className="h-4 w-4" /> Copy link
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem
                    onSelect={() => pinMutation.mutate(!post.is_pinned)}
                    disabled={pinMutation.isPending}
                    className="cursor-pointer gap-2"
                  >
                    {post.is_pinned ? (
                      <PinOff className="h-4 w-4" />
                    ) : (
                      <Pin className="h-4 w-4" />
                    )}
                    {post.is_pinned ? "Unpin post" : "Pin post"}
                  </DropdownMenuItem>
                )}
                {canManage && (
                  <DropdownMenuItem
                    onSelect={() => onEdit(post)}
                    className="cursor-pointer gap-2"
                  >
                    <Pencil className="h-4 w-4" /> Edit post
                  </DropdownMenuItem>
                )}
                {canManage && (
                  <DropdownMenuItem
                    onSelect={handleDelete}
                    disabled={deletePostMutation.isPending}
                    className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" /> Delete post
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {post.title && (
          <h2 className="mt-3 text-lg sm:text-xl font-extrabold leading-snug tracking-tight text-text-primary break-words">
            {post.title}
          </h2>
        )}
        <p
          className={cn(
            "text-sm sm:text-[15px] leading-relaxed text-text-primary whitespace-pre-line break-words",
            post.title ? "mt-1.5" : "mt-3",
          )}
        >
          {post.content}
        </p>

        {post.media_keys.length > 0 && (
          <div
            className={cn(
              "mt-3.5 gap-1.5 overflow-hidden rounded-xl",
              post.media_keys.length === 1
                ? "block"
                : "grid grid-cols-2 sm:grid-cols-3",
            )}
          >
            {post.media_keys.map((key) =>
              isVideoKey(key) ? (
                <video
                  key={key}
                  src={getMediaUrl(key)}
                  controls
                  playsInline
                  className={cn(
                    "bg-black",
                    post.media_keys.length === 1
                      ? "w-full max-h-[480px] rounded-xl"
                      : "aspect-square w-full object-cover",
                  )}
                />
              ) : (
                <a
                  key={key}
                  href={getMediaUrl(key)}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    "block bg-subtle/40 overflow-hidden",
                    post.media_keys.length === 1 ? "rounded-xl" : "aspect-square",
                  )}
                >
                  <img
                    src={getMediaUrl(key)}
                    alt=""
                    loading="lazy"
                    className={cn(
                      "w-full object-cover transition-transform hover:scale-[1.01]",
                      post.media_keys.length === 1
                        ? "max-h-[480px] rounded-xl"
                        : "h-full w-full",
                    )}
                  />
                </a>
              ),
            )}
          </div>
        )}

        {post.link_url && (
          <a
            href={post.link_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex max-w-full items-center gap-2 rounded-xl border border-border bg-surface/70 px-3 py-2 text-xs font-semibold text-accent-dark-green dark:text-accent hover:border-accent-dark-green/40 transition-colors"
          >
            <Link2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{post.link_url}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        )}

        {post.event && (
          <div className="mt-3.5 rounded-xl border border-emerald-700/20 dark:border-emerald-400/20 bg-emerald-50/70 dark:bg-emerald-950/20 overflow-hidden">
            {post.event.cover_r2_key && (
              <img
                src={getMediaUrl(post.event.cover_r2_key)}
                alt=""
                className="w-full max-h-56 object-cover"
                loading="lazy"
              />
            )}
            <div className="p-3.5 sm:p-4">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                <CalendarDays className="h-3.5 w-3.5" />
                Event · {post.event.format}
              </div>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-bold text-text-primary break-words">
                    {post.event.title}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-secondary">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatEventDate(post.event.starts_at)} ·{" "}
                      {formatEventTime(post.event.starts_at)}
                    </span>
                    {post.event.location_name && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {post.event.location_name}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {post.event.rsvp_count} going
                      {post.event.rsvp_limit ? ` / ${post.event.rsvp_limit}` : ""}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      rsvpMutation.mutate(
                        post.event?.rsvp_status === "going" ? "not_going" : "going",
                      )
                    }
                    disabled={rsvpMutation.isPending}
                    className={cn(
                      "inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-colors disabled:opacity-60 min-h-[36px]",
                      post.event.rsvp_status === "going"
                        ? "bg-accent-dark-green text-white"
                        : "bg-[#16321F] text-white hover:bg-[#1F4A2E]",
                    )}
                  >
                    {rsvpMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    {post.event.rsvp_status === "going" ? "Going ✓" : "RSVP"}
                  </button>
                  <Link
                    to="/events/$eventId"
                    params={{ eventId: post.event.id }}
                    className="inline-flex items-center justify-center rounded-full border border-emerald-800/25 dark:border-emerald-300/25 px-3.5 py-2 text-xs font-bold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/30 min-h-[36px]"
                  >
                    Details
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-1 px-3 sm:px-5 py-2 border-t border-divider/70">
        <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
          <button
            type="button"
            onClick={() => reactMutation.mutate()}
            disabled={reactMutation.isPending}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-2 text-xs font-bold transition-colors min-h-[38px] disabled:opacity-60",
              post.my_reaction
                ? "text-red-500 bg-red-500/10"
                : "text-text-secondary hover:bg-subtle hover:text-text-primary",
            )}
            aria-label="Like post"
          >
            <Heart className={cn("h-4 w-4", post.my_reaction && "fill-current")} />
            <span className="hidden sm:inline">Like</span>
            {post.reaction_count > 0 && <span>{post.reaction_count}</span>}
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen((open) => !open)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-2 text-xs font-bold transition-colors min-h-[38px]",
              commentsOpen
                ? "text-accent-dark-green dark:text-accent bg-accent-dark-green/10"
                : "text-text-secondary hover:bg-subtle hover:text-text-primary",
            )}
            aria-label="View comments"
          >
            <MessageCircle className="h-4 w-4" />
            <span className="hidden sm:inline">Comment</span>
            {post.comment_count > 0 && <span>{post.comment_count}</span>}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-2 text-xs font-bold text-text-secondary hover:bg-subtle hover:text-text-primary transition-colors min-h-[38px]"
            aria-label="Share post"
          >
            <Share2 className="h-4 w-4" />
            <span className="hidden sm:inline">Share</span>
          </button>

          <button
            type="button"
            onClick={() => bookmarkMutation.mutate()}
            disabled={bookmarkMutation.isPending}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-2 text-xs font-bold transition-colors min-h-[38px] disabled:opacity-60",
              post.is_bookmarked
                ? "text-accent-dark-green dark:text-accent bg-accent-dark-green/10"
                : "text-text-secondary hover:bg-subtle hover:text-text-primary",
            )}
            aria-label={post.is_bookmarked ? "Remove bookmark" : "Bookmark post"}
          >
            <Bookmark className={cn("h-4 w-4", post.is_bookmarked && "fill-current")} />
            <span className="hidden sm:inline">
              {post.is_bookmarked ? "Saved" : "Bookmark"}
            </span>
          </button>
        </div>
      </div>

      {commentsOpen && (
        <div className="border-t border-divider/70 bg-surface/50 dark:bg-black/10 px-4 sm:px-5 py-4 space-y-4">
          {commentsQuery.isLoading ? (
            <div className="flex items-center gap-2 text-xs text-text-secondary py-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading comments...
            </div>
          ) : commentsQuery.isError ? (
            <p className="text-xs text-destructive py-2">Could not load comments.</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-text-secondary py-1">
              No comments yet. Start the conversation.
            </p>
          ) : (
            <div className="space-y-3">
              {rootComments.map((comment) => renderComment(comment, 0, post.id))}
            </div>
          )}

          <div className="flex items-start gap-2.5 pt-1">
            <Avatar
              name={member?.display_name ?? "You"}
              src={member?.avatar_url}
              size="sm"
              className="h-8 w-8 text-[11px]"
            />
            <div className="flex-1 min-w-0">
              {replyTo && (
                <div className="mb-1.5 flex items-center gap-2 text-[11px] text-text-secondary">
                  <Reply className="h-3 w-3" />
                  <span className="truncate">Replying to {replyTo.name}</span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="ml-auto inline-flex items-center gap-1 font-semibold hover:text-text-primary"
                  >
                    <X className="h-3 w-3" /> Cancel
                  </button>
                </div>
              )}
              <div className="flex items-end gap-2">
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  rows={1}
                  maxLength={3000}
                  placeholder="Write a comment..."
                  className="flex-1 min-w-0 resize-none rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/70 focus:outline-none focus:border-accent-dark-green/40 max-h-32"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      submitComment();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={submitComment}
                  disabled={!commentText.trim() || addCommentMutation.isPending}
                  className="inline-flex items-center justify-center h-10 w-10 rounded-xl bg-[#16321F] text-white hover:bg-[#1F4A2E] disabled:opacity-50 shrink-0 transition-colors"
                  aria-label="Post comment"
                >
                  {addCommentMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
