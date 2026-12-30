// Shared feature registry used by the worker API and the web app.

export const FEATURE_ROLE_OPTIONS = ["member", "moderator", "house_lead"] as const;
export type FeatureRole = (typeof FEATURE_ROLE_OPTIONS)[number];

export const FEATURE_KEYS = [
  "journey",
  "code",
  "daily",
  "feeds",
  "alpha_body",
  "rel_fi",
  "plans",
  "challenges",
  "rooms",
  "library",
  "events",
  "focus",
  "my_chapter",
  "alpha_world",
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export interface FeatureDefinition {
  key: FeatureKey;
  name: string;
  description: string;
  route: string;
  /** Show in ordinary-member navigation when both accessible and visible. */
  memberNav: boolean;
  /** Primary four destinations requested for ordinary members. */
  primary: boolean;
  defaultMemberAccess: boolean;
  defaultNavVisible: boolean;
  order: number;
}

export const FEATURE_DEFINITIONS: readonly FeatureDefinition[] = [
  {
    key: "journey",
    name: "Your Journey",
    description: "Personal growth journey, levels, activities and progress.",
    route: "/journey",
    memberNav: true,
    primary: true,
    defaultMemberAccess: true,
    defaultNavVisible: true,
    order: 1,
  },
  {
    key: "code",
    name: "The Code",
    description: "Daily AlphaMinds Code readings and saved passages.",
    route: "/code",
    memberNav: true,
    primary: true,
    defaultMemberAccess: true,
    defaultNavVisible: true,
    order: 2,
  },
  {
    key: "daily",
    name: "AlphaMinds Daily",
    description: "Daily insights, challenges, prompts and community content.",
    route: "/alpha-minds-daily",
    memberNav: true,
    primary: true,
    defaultMemberAccess: true,
    defaultNavVisible: true,
    order: 3,
  },
  {
    key: "feeds",
    name: "Feeds",
    description: "Community feed for discussions, questions, ideas, events and announcements.",
    route: "/feeds",
    memberNav: true,
    primary: true,
    defaultMemberAccess: true,
    defaultNavVisible: true,
    order: 4,
  },
  {
    key: "alpha_body",
    name: "Alpha Body",
    description: "AlphaBody health profile, records, assessments and wellness clinic.",
    route: "/alpha-body",
    memberNav: true,
    primary: false,
    defaultMemberAccess: false,
    defaultNavVisible: false,
    order: 5,
  },
  {
    key: "rel_fi",
    name: "REL-Fi",
    description: "The REL-Fi relationship game and its admin tools.",
    route: "/rel-fi",
    memberNav: true,
    primary: false,
    defaultMemberAccess: false,
    defaultNavVisible: false,
    order: 6,
  },
  {
    key: "plans",
    name: "Plans",
    description: "Structured learning and action plans.",
    route: "/plans",
    memberNav: true,
    primary: false,
    defaultMemberAccess: false,
    defaultNavVisible: false,
    order: 7,
  },
  {
    key: "challenges",
    name: "Challenges",
    description: "Community challenges and chapter leaderboards.",
    route: "/challenges",
    memberNav: true,
    primary: false,
    defaultMemberAccess: false,
    defaultNavVisible: false,
    order: 8,
  },
  {
    key: "rooms",
    name: "Rooms",
    description: "Chapter and house discussion rooms.",
    route: "/rooms",
    memberNav: true,
    primary: false,
    defaultMemberAccess: false,
    defaultNavVisible: false,
    order: 9,
  },
  {
    key: "library",
    name: "Library",
    description: "Articles, guides and community library resources.",
    route: "/library",
    memberNav: true,
    primary: false,
    defaultMemberAccess: false,
    defaultNavVisible: false,
    order: 10,
  },
  {
    key: "events",
    name: "Events",
    description: "Standalone events directory. Event posts in Feeds remain available through Feeds.",
    route: "/events",
    memberNav: false,
    primary: false,
    defaultMemberAccess: false,
    defaultNavVisible: false,
    order: 11,
  },
  {
    key: "focus",
    name: "Focus",
    description: "Focus workspace and product launcher.",
    route: "/focus",
    memberNav: false,
    primary: false,
    defaultMemberAccess: false,
    defaultNavVisible: false,
    order: 12,
  },
  {
    key: "my_chapter",
    name: "My Chapter",
    description: "Chapter home and local community information.",
    route: "/my-chapter",
    memberNav: true,
    primary: false,
    defaultMemberAccess: false,
    defaultNavVisible: false,
    order: 13,
  },
  {
    key: "alpha_world",
    name: "AlphaWorld",
    description: "AlphaWorld community space.",
    route: "/alpha-world",
    memberNav: true,
    primary: false,
    defaultMemberAccess: false,
    defaultNavVisible: false,
    order: 14,
  },
] as const;

export const FEATURE_DEFINITION_MAP: Record<FeatureKey, FeatureDefinition> = Object.fromEntries(
  FEATURE_DEFINITIONS.map((f) => [f.key, f]),
) as Record<FeatureKey, FeatureDefinition>;

export function isPrimaryFeature(key: FeatureKey): boolean {
  return FEATURE_DEFINITION_MAP[key]?.primary ?? false;
}

export function isAdminRole(role: string | null | undefined): boolean {
  return role === "admin" || role === "founder";
}

export interface FeatureSettingRow {
  feature_key: string;
  member_access: number;
  nav_visible: number;
  allowed_roles: string | null;
  allowed_member_ids: string | null;
  updated_by: string | null;
  updated_at: string | null;
}

export interface ResolvedFeature {
  key: FeatureKey;
  name: string;
  description: string;
  route: string;
  member_nav: boolean;
  primary: boolean;
  order: number;
  member_access: boolean;
  nav_visible: boolean;
  allowed_roles: FeatureRole[];
  allowed_member_ids: string[];
  updated_by: string | null;
  updated_at: string | null;
  /** Effective access for the requesting member. Always true for admins/founders. */
  access: boolean;
}

export function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string");
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === "string");
  } catch {
    // ignore malformed persisted JSON and fall back to empty list
  }
  return [];
}

export function parseAllowedRoles(value: unknown): FeatureRole[] {
  const roles = parseStringArray(value).filter((role): role is FeatureRole =>
    (FEATURE_ROLE_OPTIONS as readonly string[]).includes(role),
  );
  return Array.from(new Set(roles));
}

export function buildDefaultSetting(key: FeatureKey, updatedAt: string | null = null): ResolvedSetting {
  const def = FEATURE_DEFINITION_MAP[key];
  return {
    key,
    member_access: def.defaultMemberAccess,
    nav_visible: def.defaultNavVisible,
    allowed_roles: [...FEATURE_ROLE_OPTIONS],
    allowed_member_ids: [],
    updated_by: null,
    updated_at: updatedAt,
  };
}

export interface ResolvedSetting {
  key: FeatureKey;
  member_access: boolean;
  nav_visible: boolean;
  allowed_roles: FeatureRole[];
  allowed_member_ids: string[];
  updated_by: string | null;
  updated_at: string | null;
}

export function normalizeFeatureSetting(row: Partial<FeatureSettingRow>): ResolvedSetting | null {
  const rawKey = row.feature_key;
  if (!rawKey || !(rawKey in FEATURE_DEFINITION_MAP)) return null;
  const key = rawKey as FeatureKey;
  return {
    key,
    member_access: Boolean(row.member_access),
    nav_visible: Boolean(row.nav_visible),
    allowed_roles: parseAllowedRoles(row.allowed_roles),
    allowed_member_ids: parseStringArray(row.allowed_member_ids),
    updated_by: row.updated_by ?? null,
    updated_at: row.updated_at ?? null,
  };
}

/**
 * Access rules:
 * - admins/founders always have access (never can be locked out);
 * - an explicitly allow-listed member id grants access;
 * - otherwise member_access must be enabled AND the member's role must be selected.
 */
export function resolveFeatureAccess(
  setting: Pick<ResolvedSetting, "member_access" | "allowed_roles" | "allowed_member_ids">,
  role: string | null | undefined,
  memberId?: string | null,
): boolean {
  if (isAdminRole(role)) return true;
  if (memberId && setting.allowed_member_ids.includes(memberId)) return true;
  if (!setting.member_access) return false;
  return setting.allowed_roles.includes(role as FeatureRole);
}

export function buildResolvedFeature(
  setting: ResolvedSetting,
  role: string | null | undefined,
  memberId?: string | null,
): ResolvedFeature {
  const def = FEATURE_DEFINITION_MAP[setting.key];
  return {
    key: def.key,
    name: def.name,
    description: def.description,
    route: def.route,
    member_nav: def.memberNav,
    primary: def.primary,
    order: def.order,
    member_access: setting.member_access,
    nav_visible: setting.nav_visible,
    allowed_roles: setting.allowed_roles,
    allowed_member_ids: setting.allowed_member_ids,
    updated_by: setting.updated_by,
    updated_at: setting.updated_at,
    access: resolveFeatureAccess(setting, role, memberId),
  };
}
