import type { SessionPayload } from "../../../shared/types.js";
import type { Role } from "../../../shared/constants.js";
import {
  FEATURE_DEFINITIONS,
  FEATURE_DEFINITION_MAP,
  type FeatureKey,
  type FeatureSettingRow,
  type ResolvedFeature,
  type ResolvedSetting,
  buildDefaultSetting,
  buildResolvedFeature,
  isAdminRole,
  normalizeFeatureSetting,
  resolveFeatureAccess,
} from "../../../shared/features.js";

/** Role from D1 (authoritative) with a safe fallback for suspended/missing rows. */
export async function resolveMemberRole(
  db: D1Database,
  session: SessionPayload,
): Promise<Role> {
  try {
    const row = await db
      .prepare("SELECT role, is_active FROM members WHERE id = ? AND deleted_at IS NULL")
      .bind(session.member_id)
      .first<{ role: Role; is_active: number }>();
    if (!row || !row.is_active) return "member";
    return row.role;
  } catch {
    return session.role;
  }
}

export async function hasFeatureSettingsTable(db: D1Database): Promise<boolean> {
  try {
    const row = await db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'feature_settings'")
      .first<{ name: string }>();
    return Boolean(row);
  } catch {
    return false;
  }
}

/**
 * Load all feature settings, merging registry defaults when the table or a
 * row is missing. This keeps the app usable before migration 0018 runs.
 */
export async function loadFeatureSettings(db: D1Database): Promise<ResolvedSetting[]> {
  let rows: Partial<FeatureSettingRow>[] = [];
  try {
    const result = await db.prepare("SELECT * FROM feature_settings").all<FeatureSettingRow>();
    rows = result.results ?? [];
  } catch {
    rows = [];
  }
  const byKey = new Map<string, ResolvedSetting>();
  for (const row of rows) {
    const normalized = normalizeFeatureSetting(row);
    if (normalized) byKey.set(normalized.key, normalized);
  }
  return FEATURE_DEFINITIONS.map(
    (def) => byKey.get(def.key) ?? buildDefaultSetting(def.key),
  );
}

export async function loadFeatureSetting(
  db: D1Database,
  key: FeatureKey,
): Promise<ResolvedSetting> {
  try {
    const row = await db
      .prepare("SELECT * FROM feature_settings WHERE feature_key = ?")
      .bind(key)
      .first<FeatureSettingRow>();
    const normalized = row ? normalizeFeatureSetting(row) : null;
    if (normalized) return normalized;
  } catch {
    // Table not migrated yet — use registry default.
  }
  return buildDefaultSetting(key);
}

export async function listFeaturesForMember(
  db: D1Database,
  session: SessionPayload,
): Promise<{ role: Role; is_admin: boolean; features: ResolvedFeature[] }> {
  const role = await resolveMemberRole(db, session);
  const settings = await loadFeatureSettings(db);
  const features = settings
    .map((setting) => buildResolvedFeature(setting, role, session.member_id))
    .sort((a, b) => a.order - b.order);
  return { role, is_admin: isAdminRole(role), features };
}

export async function memberCanAccessFeature(
  db: D1Database,
  key: FeatureKey,
  session: SessionPayload,
): Promise<{ allowed: boolean; role: Role }> {
  const role = await resolveMemberRole(db, session);
  if (isAdminRole(role)) return { allowed: true, role };
  const setting = await loadFeatureSetting(db, key);
  return {
    allowed: resolveFeatureAccess(setting, role, session.member_id),
    role,
  };
}

export function isKnownFeatureKey(key: string): key is FeatureKey {
  return key in FEATURE_DEFINITION_MAP;
}
