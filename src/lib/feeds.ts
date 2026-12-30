import {
  CalendarDays,
  HelpCircle,
  Lightbulb,
  Megaphone,
  MessageCircle,
  Briefcase,
  type LucideIcon,
} from "lucide-react";

export const FEED_CATEGORIES = [
  "discussion",
  "question",
  "idea",
  "event",
  "announcement",
  "opportunity",
] as const;
export type FeedCategory = (typeof FEED_CATEGORIES)[number] | "all";

export interface FeedCategoryOption {
  id: FeedCategory;
  label: string;
  icon: LucideIcon;
  badgeClass: string;
  activeClass: string;
}

export const FEED_CATEGORY_OPTIONS: FeedCategoryOption[] = [
  {
    id: "all",
    label: "All",
    icon: MessageCircle,
    badgeClass: "bg-subtle text-text-secondary",
    activeClass: "bg-accent-dark-green text-white",
  },
  {
    id: "discussion",
    label: "Discussion",
    icon: MessageCircle,
    badgeClass: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    activeClass: "bg-accent-dark-green text-white",
  },
  {
    id: "question",
    label: "Question",
    icon: HelpCircle,
    badgeClass: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
    activeClass: "bg-accent-dark-green text-white",
  },
  {
    id: "idea",
    label: "Idea",
    icon: Lightbulb,
    badgeClass: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    activeClass: "bg-accent-dark-green text-white",
  },
  {
    id: "event",
    label: "Event",
    icon: CalendarDays,
    badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    activeClass: "bg-accent-dark-green text-white",
  },
  {
    id: "announcement",
    label: "Announcement",
    icon: Megaphone,
    badgeClass: "bg-accent-dark-green/10 text-accent-dark-green dark:text-accent",
    activeClass: "bg-accent-dark-green text-white",
  },
  {
    id: "opportunity",
    label: "Opportunity",
    icon: Briefcase,
    badgeClass: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
    activeClass: "bg-accent-dark-green text-white",
  },
];

export function getCategoryMeta(category: string) {
  return (
    FEED_CATEGORY_OPTIONS.find((option) => option.id === category) ??
    FEED_CATEGORY_OPTIONS[1]
  );
}

export interface FeedAuthor {
  id: string;
  username: string;
  display_name: string;
  avatar_r2_key: string | null;
  primary_house: string;
  role: string;
}

export interface FeedEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: string;
  format: string;
  location_name: string | null;
  location_address: string | null;
  online_url: string | null;
  registration_url: string | null;
  starts_at: string;
  ends_at: string;
  rsvp_limit: number | null;
  rsvp_count: number;
  cover_r2_key: string | null;
  is_published: boolean;
  rsvp_status: string | null;
}

export interface FeedPost {
  id: string;
  title: string | null;
  content: string;
  category: string;
  is_official: boolean;
  content_kind: string;
  link_url: string | null;
  post_type: string;
  is_pinned: boolean;
  pinned_at: string | null;
  pinned_by: string | null;
  pinned_by_name: string | null;
  reaction_count: number;
  comment_count: number;
  created_at: string;
  updated_at: string;
  house: string;
  media_keys: string[];
  is_bookmarked: boolean;
  my_reaction: string | null;
  author: FeedAuthor;
  event: FeedEvent | null;
}

export interface FeedComment {
  id: string;
  post_id: string;
  author_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  author: FeedAuthor;
}

export interface FeedPostsResponse {
  data: FeedPost[];
  pagination: {
    has_more: boolean;
    next_offset: number;
    limit: number;
  };
}
