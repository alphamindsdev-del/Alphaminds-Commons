import type { Context, MiddlewareHandler } from "hono";
import type { Env, SessionPayload } from "../../../shared/types.js";
import type { FeatureKey } from "../../../shared/features.js";
import { ERROR_CODES } from "../../../shared/constants.js";
import { resolveSession } from "./auth.js";
import { memberCanAccessFeature } from "../lib/features.js";

type FeatureEnv = { Bindings: Env; Variables: { session?: SessionPayload } };

export interface RequireFeatureOptions {
  /** Allow access when either feature is enabled (e.g. event detail via Feeds). */
  allowIfFeature?: FeatureKey;
}

export async function checkFeatureAccess(
  c: Context<FeatureEnv>,
  key: FeatureKey,
  options: RequireFeatureOptions = {},
): Promise<{ session: SessionPayload | null; allowed: boolean }> {
  let session = c.get("session") ?? null;
  if (!session) {
    session = await resolveSession(c as Context<{ Bindings: Env; Variables: { session: SessionPayload } }>);
    if (session) c.set("session", session);
  }
  if (!session) {
    // Public endpoints (e.g. GET event detail) stay available to visitors.
    // Any route that needs auth will enforce it in its own handler.
    return { session: null, allowed: true };
  }

  const primary = await memberCanAccessFeature(c.env.DB, key, session);
  if (primary.allowed) return { session, allowed: true };

  if (options.allowIfFeature) {
    const secondary = await memberCanAccessFeature(c.env.DB, options.allowIfFeature, session);
    if (secondary.allowed) return { session, allowed: true };
  }

  return { session, allowed: false };
}

export function requireFeature(
  key: FeatureKey,
  options: RequireFeatureOptions = {},
): MiddlewareHandler<FeatureEnv> {
  return async (c, next) => {
    const { allowed } = await checkFeatureAccess(c, key, options);
    if (!allowed) {
      return c.json(
        {
          error: "This feature is currently unavailable.",
          code: "FEATURE_DISABLED",
          feature: key,
        },
        403,
      );
    }
    return await next();
  };
}

export { ERROR_CODES };
