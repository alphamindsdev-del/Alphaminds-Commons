import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import {
  FEATURE_DEFINITIONS,
  type FeatureKey,
  type FeatureRole,
  isAdminRole,
} from "../../workers/shared/features";

export interface ApiFeature {
  key: FeatureKey;
  name: string;
  description: string;
  route: string;
  member_nav: boolean;
  primary: boolean;
  order: number;
  access: boolean;
  nav_visible: boolean;
  member_access?: boolean;
  allowed_roles?: FeatureRole[];
  allowed_member_ids?: string[];
  updated_by?: string | null;
  updated_at?: string | null;
}

export interface FeaturesResponse {
  role: string;
  is_admin: boolean;
  features: ApiFeature[];
}

export function buildFallbackFeatures(isAdmin = false): FeaturesResponse {
  return {
    role: isAdmin ? "admin" : "member",
    is_admin: isAdmin,
    features: FEATURE_DEFINITIONS.map((def) => ({
      key: def.key,
      name: def.name,
      description: def.description,
      route: def.route,
      member_nav: def.memberNav,
      primary: def.primary,
      order: def.order,
      access: isAdmin ? true : def.defaultMemberAccess,
      nav_visible: def.defaultNavVisible,
      member_access: isAdmin ? true : def.defaultMemberAccess,
      allowed_roles: ["member", "moderator", "house_lead"],
      allowed_member_ids: [],
      updated_at: null,
    })),
  };
}

export function useFeatures() {
  const { isAuthenticated, member, token } = useAuthStore();
  const query = useQuery<FeaturesResponse>({
    queryKey: ["features", token ?? "anon", member?.id ?? "none"],
    queryFn: () => apiFetch<FeaturesResponse>("/v1/features"),
    enabled: isAuthenticated && !!member,
    staleTime: 10_000,
    refetchOnWindowFocus: true,
  });
  const isAdmin = query.data?.is_admin ?? isAdminRole(member?.role);
  const data = query.data ?? buildFallbackFeatures(isAdmin);
  return { ...query, data, isAdmin };
}

export function featureAccess(
  data: FeaturesResponse | undefined,
  key: FeatureKey,
  isAdminFallback = false,
): boolean {
  if (!data) {
    if (isAdminFallback) return true;
    const def = FEATURE_DEFINITIONS.find((f) => f.key === key);
    return def?.defaultMemberAccess ?? false;
  }
  if (data.is_admin) return true;
  return Boolean(data.features.find((feature) => feature.key === key)?.access);
}

/** Returns the feature(s) that gate a pathname; OR semantics for event detail. */
export function getPathFeatureRequirement(pathname: string): FeatureKey[] | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === "/events") return ["events"];
  if (path.startsWith("/events/")) return ["events", "feeds"];
  if (path === "/journey" || path.startsWith("/journey/")) return ["journey"];
  if (path === "/code" || path.startsWith("/code/")) return ["code"];
  if (path === "/alpha-minds-daily" || path.startsWith("/alpha-minds-daily/")) return ["daily"];
  if (path === "/feeds" || path.startsWith("/feeds/")) return ["feeds"];
  if (
    path === "/alpha-body" ||
    path.startsWith("/alpha-body/") ||
    path === "/wellness-clinic" ||
    path.startsWith("/wellness-clinic/") ||
    path === "/beatlift" ||
    path.startsWith("/beatlift/") ||
    path.startsWith("/health-")
  ) {
    return ["alpha_body"];
  }
  if (path === "/rel-fi" || path.startsWith("/rel-fi/")) return ["rel_fi"];
  if (path === "/plans" || path.startsWith("/plans/")) return ["plans"];
  if (path === "/challenges" || path.startsWith("/challenges/")) return ["challenges"];
  if (path === "/rooms" || path.startsWith("/rooms/")) return ["rooms"];
  if (path === "/library" || path.startsWith("/library/")) return ["library"];
  if (path === "/focus" || path.startsWith("/focus/")) return ["focus"];
  if (path === "/my-chapter" || path.startsWith("/my-chapter/")) return ["my_chapter"];
  if (path === "/alpha-world" || path.startsWith("/alpha-world/")) return ["alpha_world"];
  return null;
}

export function canAccessAny(
  data: FeaturesResponse,
  keys: FeatureKey[],
  memberRole?: string | null,
): boolean {
  if (data.is_admin || isAdminRole(memberRole)) return true;
  return keys.some((key) => featureAccess(data, key));
}

export function visibleNavFeatures(data: FeaturesResponse, isAdmin: boolean) {
  return data.features
    .filter((feature) => {
      if (isAdmin) return true;
      return feature.member_nav && feature.access && feature.nav_visible;
    })
    .sort((a, b) => a.order - b.order);
}
