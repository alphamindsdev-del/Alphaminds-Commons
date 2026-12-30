import { describe, it, expect } from "vitest";
import {
  FEATURE_DEFINITIONS,
  FEATURE_DEFINITION_MAP,
  FEATURE_KEYS,
  buildDefaultSetting,
  buildResolvedFeature,
  isAdminRole,
  parseAllowedRoles,
  parseStringArray,
  resolveFeatureAccess,
} from "../../workers/shared/features.js";
import {
  CreateFeedPostSchema,
  UpdateFeatureSchema,
} from "../../workers/api/src/lib/validation.js";

describe("feature registry and access rules", () => {
  it("defines every feature with unique keys and definitions", () => {
    expect(FEATURE_KEYS).toHaveLength(FEATURE_DEFINITIONS.length);
    expect(new Set(FEATURE_KEYS).size).toBe(FEATURE_KEYS.length);
    for (const key of FEATURE_KEYS) {
      expect(FEATURE_DEFINITION_MAP[key]).toBeDefined();
    }
  });

  it("defaults the four primary destinations on and legacy modules hidden", () => {
    const primary = FEATURE_DEFINITIONS.filter((f) => f.primary).map((f) => f.key);
    expect(primary).toEqual(["journey", "code", "daily", "feeds"]);
    for (const key of primary) {
      const setting = buildDefaultSetting(key);
      expect(setting.member_access).toBe(true);
      expect(setting.nav_visible).toBe(true);
    }
    for (const key of ["alpha_body", "rel_fi", "rooms", "events", "library"] as const) {
      const setting = buildDefaultSetting(key);
      expect(setting.member_access).toBe(false);
      expect(setting.nav_visible).toBe(false);
    }
  });

  it("keeps standalone Events out of member navigation", () => {
    expect(FEATURE_DEFINITION_MAP.events.memberNav).toBe(false);
  });

  it("always allows admins and founders even when member access is off", () => {
    const setting = {
      member_access: false,
      allowed_roles: [] as const,
      allowed_member_ids: [],
    };
    expect(resolveFeatureAccess(setting, "admin", "admin-1")).toBe(true);
    expect(resolveFeatureAccess(setting, "founder", "founder-1")).toBe(true);
    expect(resolveFeatureAccess(setting, "member", "member-1")).toBe(false);
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("founder")).toBe(true);
    expect(isAdminRole("moderator")).toBe(false);
  });

  it("requires member_access and a matching role for non-admin access", () => {
    const allowed = {
      member_access: true,
      allowed_roles: ["member", "moderator"] as ("member" | "moderator")[],
      allowed_member_ids: [],
    };
    expect(resolveFeatureAccess(allowed, "member", "m1")).toBe(true);
    expect(resolveFeatureAccess(allowed, "moderator", "m2")).toBe(true);
    expect(resolveFeatureAccess(allowed, "house_lead", "m3")).toBe(false);

    const disabled = { ...allowed, member_access: false };
    expect(resolveFeatureAccess(disabled, "member", "m1")).toBe(false);
  });

  it("honours explicit member allow-listing over member_access", () => {
    const setting = {
      member_access: false,
      allowed_roles: [] as ("member" | "moderator" | "house_lead")[],
      allowed_member_ids: ["special-member"],
    };
    expect(resolveFeatureAccess(setting, "member", "special-member")).toBe(true);
    expect(resolveFeatureAccess(setting, "member", "other-member")).toBe(false);
  });

  it("separates navigation visibility from access", () => {
    const setting = { ...buildDefaultSetting("library"), member_access: true, nav_visible: false };
    const member = buildResolvedFeature(setting, "member", "m1");
    expect(member.access).toBe(true);
    expect(member.nav_visible).toBe(false);

    const hiddenAccess = buildResolvedFeature(
      { ...buildDefaultSetting("library") },
      "member",
      "m1",
    );
    expect(hiddenAccess.access).toBe(false);
  });

  it("parses persisted JSON arrays safely", () => {
    expect(parseStringArray('["a","b",1]')).toEqual(["a", "b"]);
    expect(parseStringArray("not-json")).toEqual([]);
    expect(parseAllowedRoles('["member","admin","house_lead","bogus"]')).toEqual([
      "member",
      "house_lead",
    ]);
  });
});

describe("feed and feature validation schemas", () => {
  it("accepts valid feed post categories and rejects unknown ones", () => {
    const valid = CreateFeedPostSchema.safeParse({
      content: "Hello community",
      category: "discussion",
      media_r2_keys: [],
    });
    expect(valid.success).toBe(true);

    const invalid = CreateFeedPostSchema.safeParse({
      content: "Hello",
      category: "spam",
    });
    expect(invalid.success).toBe(false);
  });

  it("enforces feed post content and media limits", () => {
    expect(CreateFeedPostSchema.safeParse({ content: "" }).success).toBe(false);
    expect(
      CreateFeedPostSchema.safeParse({
        content: "x",
        media_r2_keys: ["1", "2", "3", "4", "5"],
      }).success,
    ).toBe(false);
  });

  it("validates feature updates including allowed roles", () => {
    expect(
      UpdateFeatureSchema.safeParse({
        member_access: true,
        nav_visible: false,
        allowed_roles: ["member", "moderator"],
      }).success,
    ).toBe(true);
    expect(
      UpdateFeatureSchema.safeParse({ allowed_roles: ["admin"] }).success,
    ).toBe(false);
  });
});
