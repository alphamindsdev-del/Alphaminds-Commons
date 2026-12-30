import { Hono } from "hono";
import type { Env, SessionPayload } from "../../../shared/types.js";
import { authMiddleware, getSession } from "../middleware/auth.js";
import { listFeaturesForMember } from "../lib/features.js";

type AuthEnv = { Bindings: Env; Variables: { session: SessionPayload } };

export const featuresRouter = new Hono<{ Bindings: Env }>();

featuresRouter.get("/", authMiddleware as any, async (c) => {
  const session = getSession(c as any);
  const config = await listFeaturesForMember(c.env.DB, session);
  const isAdmin = config.is_admin;
  return c.json({
    role: config.role,
    is_admin: isAdmin,
    features: config.features.map((feature) => ({
      key: feature.key,
      name: feature.name,
      description: feature.description,
      route: feature.route,
      member_nav: feature.member_nav,
      primary: feature.primary,
      order: feature.order,
      access: feature.access,
      nav_visible: feature.nav_visible,
      ...(isAdmin
        ? {
            member_access: feature.member_access,
            allowed_roles: feature.allowed_roles,
            allowed_member_ids: feature.allowed_member_ids,
            updated_by: feature.updated_by,
            updated_at: feature.updated_at,
          }
        : {}),
    })),
  });
});
