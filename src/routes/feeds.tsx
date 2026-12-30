import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, MessagesSquare, Plus } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useFeatures } from "@/hooks/useFeatures";
import { useAuthStore } from "@/store/authStore";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { SkeletonCard } from "@/components/common/SkeletonCard";
import { FeedComposerModal } from "@/components/feeds/FeedComposerModal";
import { FeedPostCard } from "@/components/feeds/FeedPostCard";
import {
  FEED_CATEGORY_OPTIONS,
  type FeedCategory,
  type FeedPost,
  type FeedPostsResponse,
} from "@/lib/feeds";

export const Route = createFileRoute("/feeds")({
  head: () => ({ meta: [{ title: "Feeds · The Commons" }] }),
  component: FeedsPage,
});

const PAGE_SIZE = 20;

function FeedsPage() {
  const { isAdmin } = useFeatures();
  const { member } = useAuthStore();
  const [category, setCategory] = useState<FeedCategory>("all");
  const [composerOpen, setComposerOpen] = useState(false);
  const [editPost, setEditPost] = useState<FeedPost | null>(null);

  const postsQuery = useInfiniteQuery({
    queryKey: ["feed-posts", category],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(pageParam),
      });
      if (category !== "all") params.set("category", category);
      return apiFetch<FeedPostsResponse>(`/v1/feeds/posts?${params.toString()}`);
    },
    getNextPageParam: (lastPage) =>
      lastPage.pagination?.has_more ? lastPage.pagination.next_offset : undefined,
    staleTime: 15_000,
  });

  const posts = useMemo(
    () => postsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [postsQuery.data],
  );

  // Deep-link support: /feeds?post=<id>
  useEffect(() => {
    if (typeof window === "undefined" || posts.length === 0) return;
    const postId = new URLSearchParams(window.location.search).get("post");
    if (!postId) return;
    const target = document.getElementById(`post-${postId}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [posts.length]);

  const openCreate = () => {
    setEditPost(null);
    setComposerOpen(true);
  };

  const openEdit = (post: FeedPost) => {
    setEditPost(post);
    setComposerOpen(true);
  };

  const filters = FEED_CATEGORY_OPTIONS;

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader
          title="Feeds"
          subtitle="Share ideas, ask questions, discuss, get updates and stay connected with the AlphaMinds community."
        />
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-accent-dark-green px-4 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_-8px_rgba(22,50,31,0.55)] transition-colors hover:bg-[#1F4A2E] min-h-[44px]"
        >
          <Plus className="h-4 w-4" />
          Create Post
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
        {filters.map((filter) => {
          const active = category === filter.id;
          const Icon = filter.icon;
          return (
            <button
              key={filter.id}
              type="button"
              onClick={() => setCategory(filter.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-bold transition-all border min-h-[38px]",
                active
                  ? "bg-accent-dark-green text-white border-accent-dark-green shadow-[0_8px_20px_-8px_rgba(22,50,31,0.55)]"
                  : "bg-card border-border text-text-secondary hover:text-text-primary hover:border-accent-dark-green/40",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {filter.label}
            </button>
          );
        })}
      </div>

      {postsQuery.isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : postsQuery.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <p className="text-sm font-bold text-text-primary">Could not load the feed</p>
          <p className="mt-1 text-xs text-text-secondary">
            {(postsQuery.error as Error)?.message ?? "Please try again."}
          </p>
          <button
            type="button"
            onClick={() => postsQuery.refetch()}
            className="mt-4 rounded-xl border border-border px-4 py-2 text-sm font-bold text-text-primary hover:bg-subtle"
          >
            Try again
          </button>
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          icon={<MessagesSquare className="h-6 w-6" />}
          title={
            category === "all"
              ? "No posts yet"
              : `No ${filters.find((f) => f.id === category)?.label.toLowerCase() ?? ""} posts yet`
          }
          body="Start the conversation — share an idea, ask a question, or post an update for the community."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-accent-dark-green px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1F4A2E]"
            >
              <Plus className="h-4 w-4" /> Create Post
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <FeedPostCard
              key={post.id}
              post={post}
              isAdmin={isAdmin}
              onEdit={openEdit}
            />
          ))}

          {postsQuery.hasNextPage && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => postsQuery.fetchNextPage()}
                disabled={postsQuery.isFetchingNextPage}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-bold text-text-primary hover:bg-subtle disabled:opacity-60"
              >
                {postsQuery.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" />}
                {postsQuery.isFetchingNextPage ? "Loading..." : "Load more posts"}
              </button>
            </div>
          )}
        </div>
      )}

      {composerOpen && (
        <FeedComposerModal
          onClose={() => {
            setComposerOpen(false);
            setEditPost(null);
          }}
          editPost={editPost}
          isAdmin={isAdmin || member?.role === "admin" || member?.role === "founder"}
        />
      )}
    </div>
  );
}
