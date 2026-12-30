import { MiddlewareHandler } from 'hono';
import { Env, SessionPayload } from '../../../shared/types.js';
import { Role, ROLE_ORDER, ERROR_CODES } from '../../../shared/constants.js';

type RoleEnv = { Bindings: Env; Variables: { session: SessionPayload } };

export function requireRole(minimumRole: Role): MiddlewareHandler<RoleEnv> {
  return async (c, next) => {
    const session = c.get('session');

    if (!session) {
      return c.json({ error: 'Authentication required', code: ERROR_CODES.UNAUTHORIZED }, 401);
    }

    if (ROLE_ORDER[minimumRole] >= ROLE_ORDER.admin) {
      // Authoritative role check for admin/founder routes so admins are not
      // locked out by a stale session role and demoted admins lose access.
      const stmt = c.env.DB.prepare('SELECT role, is_active FROM members WHERE id = ? AND deleted_at IS NULL');
      const member = await stmt.bind(session.member_id).first<{ role: Role; is_active: number }>();

      if (!member || !member.is_active) {
        return c.json({ error: 'Account suspended', code: ERROR_CODES.ACCOUNT_SUSPENDED }, 403);
      }

      const memberRole = member.role as Role;
      if (ROLE_ORDER[memberRole] < ROLE_ORDER[minimumRole]) {
        return c.json({ error: 'Insufficient permissions', code: ERROR_CODES.FORBIDDEN }, 403);
      }
    } else if (ROLE_ORDER[session.role] < ROLE_ORDER[minimumRole]) {
      return c.json({ error: 'Insufficient permissions', code: ERROR_CODES.FORBIDDEN }, 403);
    }

    return await next();
  };
}
