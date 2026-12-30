import { Hono } from "hono";
import type { Env, SessionPayload } from "../../../shared/types.js";
import { ERROR_CODES } from "../../../shared/constants.js";
import { isAdminRole, parseStringArray } from "../../../shared/features.js";
import {
  CreateFeedCommentSchema,
  CreateFeedPostSchema,
  FEED_CATEGORIES,
  PinFeedPostSchema,
  UpdateFeedPostSchema,
  type CreateFeedCommentInput,
  type CreateFeedPostInput,
  type PinFeedPostInput,
  type UpdateFeedPostInput,
} from "../lib/validation.js";
import { authMiddleware, getSession } from "../middleware/auth.js";
import { resolveMemberRole } from "../lib/features.js";

type AuthEnv = { Bindings: Env; Variables: { session: SessionPayload } };

const FEED_ROOM_ID = "global-feed";
const MAX_PINNED_POSTS = 3;
const MAX_MEDIA_ITEMS = 4;
const VALID_CATEGORIES = new Set<string>(FEED_CATEGORIES);

const POST_SELECT = `
  SELECT
    p.id, p.room_id, p.author_id, p.chapter_id, p.house, p.content, p.media_r2_keys, p.post_type,
    p.title, p.category, p.is_official, p.content_kind, p.event_id, p.link_url,
    p.is_pinned, p.pinned_at, p.pinned_by, p.reaction_count, p.comment_count, p.created_at, p.updated_at,
    m.username, m.display_name, m.avatar_r2_key, m.primary_house, m.role AS author_role,
    pb.id AS bookmark_id,
    (SELECT r.emoji FROM reactions r
      WHERE r.target_type = 'post' AND r.target_id = p.id AND r.member_id = ?
      LIMIT 1) AS my_reaction,
    e.id AS joined_event_id,
    e.title AS event_title,
    e.description AS event_description,
    e.event_type AS event_type,
    e.format AS event_format,
    e.location_name AS event_location_name,
    e.location_address AS event_location_address,
    e.online_url AS event_online_url,
    e.registration_url AS event_registration_url,
    e.starts_at AS event_starts_at,
    e.ends_at AS event_ends_at,
    e.rsvp_limit AS event_rsvp_limit,
    e.rsvp_count AS event_rsvp_count,
    e.cover_r2_key AS event_cover_r2_key,
    e.is_published AS event_is_published,
    (SELECT er.status FROM event_rsvps er
      WHERE er.event_id = e.id AND er.member_id = ?
      LIMIT 1) AS event_rsvp_status,
    pbm.display_name AS pinned_by_name
  FROM posts p
  JOIN members m ON p.author_id = m.id
  LEFT JOIN post_bookmarks pb ON pb.post_id = p.id AND pb.member_id = ?
  LEFT JOIN events e ON e.id = p.event_id AND e.deleted_at IS NULL
  LEFT JOIN members pbm ON pbm.id = p.pinned_by
`;

function mapPost(row: any) {
  const mediaKeys = parseStringArray(row.media_r2_keys);
  return {
    id: row.id as string,
    title: (row.title ?? null) as string | null,
    content: row.content as string,
    category: row.category as string,
    is_official: Boolean(row.is_official),
    content_kind: row.content_kind as string,
    link_url: (row.link_url ?? null) as string | null,
    post_type: row.post_type as string,
    is_pinned: Boolean(row.is_pinned),
    pinned_at: (row.pinned_at ?? null) as string | null,
    pinned_by: (row.pinned_by ?? null) as string | null,
    pinned_by_name: (row.pinned_by_name ?? null) as string | null,
    reaction_count: Number(row.reaction_count ?? 0),
    comment_count: Number(row.comment_count ?? 0),
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    house: row.house as string,
    media_keys: mediaKeys,
    is_bookmarked: Boolean(row.bookmark_id),
    my_reaction: (row.my_reaction ?? null) as string | null,
    author: {
      id: row.author_id as string,
      username: row.username as string,
      display_name: row.display_name as string,
      avatar_r2_key: (row.avatar_r2_key ?? null) as string | null,
      primary_house: row.primary_house as string,
      role: row.author_role as string,
    },
    event: row.joined_event_id
      ? {
          id: row.joined_event_id as string,
          title: row.event_title as string,
          description: (row.event_description ?? null) as string | null,
          event_type: row.event_type as string,
          format: row.event_format as string,
          location_name: (row.event_location_name ?? null) as string | null,
          location_address: (row.event_location_address ?? null) as string | null,
          online_url: (row.event_online_url ?? null) as string | null,
          registration_url: (row.event_registration_url ?? null) as string | null,
          starts_at: row.event_starts_at as string,
          ends_at: row.event_ends_at as string,
          rsvp_limit: (row.event_rsvp_limit ?? null) as number | null,
          rsvp_count: Number(row.event_rsvp_count ?? 0),
          cover_r2_key: (row.event_cover_r2_key ?? null) as string | null,
          is_published: Boolean(row.event_is_published),
          rsvp_status: (row.event_rsvp_status ?? null) as string | null,
        }
      : null,
  };
}

function mapComment(row: any) {
  return {
    id: row.id as string,
    post_id: row.post_id as string,
    author_id: row.author_id as string,
    parent_id: (row.parent_id ?? null) as string | null,
    content: row.content as string,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    author: {
      id: row.author_id as string,
      username: row.username as string,
      display_name: row.display_name as string,
      avatar_r2_key: (row.avatar_r2_key ?? null) as string | null,
      primary_house: row.primary_house as string,
      role: row.author_role as string,
    },
  };
}

async function fetchFeedPost(
  db: D1Database,
  postId: string,
  viewerId: string,
): Promise<ReturnType<typeof mapPost> | null> {
  const row = await db
    .prepare(`${POST_SELECT} WHERE p.id = ? AND p.room_id = ? AND p.deleted_at IS NULL`)
    .bind(viewerId, viewerId, viewerId, postId, FEED_ROOM_ID)
    .first<any>();
  return row ? mapPost(row) : null;
}

async function fetchFeedComment(
  db: D1Database,
  commentId: string,
): Promise<ReturnType<typeof mapComment> | null> {
  const row = await db
    .prepare(
      `SELECT c.id, c.post_id, c.author_id, c.parent_id, c.content, c.created_at, c.updated_at,
              m.username, m.display_name, m.avatar_r2_key, m.primary_house, m.role AS author_role
       FROM comments c
       JOIN members m ON c.author_id = m.id
       WHERE c.id = ? AND c.deleted_at IS NULL`,
    )
    .bind(commentId)
    .first<any>();
  return row ? mapComment(row) : null;
}

function isValidHttpUrl(value: string | null | undefined): boolean {
  if (!value) return true;
  return /^https?:\/\//i.test(value.trim());
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "event";
}

export const feedsRouter = new Hono<{ Bindings: Env }>();

feedsRouter.use("*", authMiddleware as any);

feedsRouter.get("/posts", async (c) => {
  const session = getSession(c as any);
  const category = (c.req.query("category") || "all").toLowerCase();
  if (category !== "all" && !VALID_CATEGORIES.has(category)) {
    return c.json(
      { error: "Invalid category", code: ERROR_CODES.VALIDATION_ERROR },
      400,
    );
  }
  const limit = Math.max(1, Math.min(parseInt(c.req.query("limit") || "20", 10) || 20, 50));
  const offset = Math.max(0, parseInt(c.req.query("offset") || "0", 10) || 0);
  const actualLimit = limit + 1;

  const conditions = ["p.room_id = ?", "p.deleted_at IS NULL"];
  const params: any[] = [session.member_id, session.member_id, session.member_id];
  if (category !== "all") {
    conditions.push("p.category = ?");
    params.push(category);
  }
  const where = conditions.join(" AND ");
  const query = `${POST_SELECT}
    WHERE ${where}
    ORDER BY
      CASE WHEN p.is_pinned = 1 THEN 0 ELSE 1 END,
      CASE WHEN p.is_pinned = 1 THEN p.pinned_at ELSE p.created_at END DESC,
      p.created_at DESC,
      p.id DESC
    LIMIT ? OFFSET ?`;
  const result = await c.env.DB.prepare(query)
    .bind(...params, FEED_ROOM_ID, actualLimit, offset)
    .all<any>();
  const rows = result.results ?? [];
  const hasMore = rows.length > limit;
  const data = (hasMore ? rows.slice(0, limit) : rows).map(mapPost);

  return c.json({
    data,
    pagination: {
      has_more: hasMore,
      next_offset: offset + data.length,
      limit,
    },
  });
});

feedsRouter.post("/posts", async (c) => {
  const session = getSession(c as any);
  const body = await c.req.json().catch(() => ({}));
  const parsed = CreateFeedPostSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        code: ERROR_CODES.VALIDATION_ERROR,
        details: parsed.error.flatten(),
      },
      400,
    );
  }
  const input = parsed.data as CreateFeedPostInput;
  const role = await resolveMemberRole(c.env.DB, session);
  const isAdmin = isAdminRole(role);

  if (!isAdmin) {
    if (input.category === "announcement") {
      return c.json(
        {
          error: "Only administrators can publish announcements.",
          code: ERROR_CODES.FORBIDDEN,
        },
        403,
      );
    }
    if (input.is_official || input.content_kind === "official") {
      return c.json(
        { error: "Only administrators can publish official posts.", code: ERROR_CODES.FORBIDDEN },
        403,
      );
    }
    if (input.event || input.content_kind === "event") {
      return c.json(
        { error: "Only administrators can create formal events.", code: ERROR_CODES.FORBIDDEN },
        403,
      );
    }
    input.content_kind = "standard";
  }
  if (!isValidHttpUrl(input.link_url)) {
    return c.json(
      { error: "Link URL must start with http:// or https://", code: ERROR_CODES.VALIDATION_ERROR },
      400,
    );
  }
  if (input.media_r2_keys && input.media_r2_keys.length > MAX_MEDIA_ITEMS) {
    return c.json(
      { error: `A post can include up to ${MAX_MEDIA_ITEMS} media items.`, code: ERROR_CODES.VALIDATION_ERROR },
      400,
    );
  }

  const member = await c.env.DB.prepare(
    "SELECT primary_house, chapter_id FROM members WHERE id = ? AND deleted_at IS NULL",
  )
    .bind(session.member_id)
    .first<{ primary_house: string; chapter_id: string | null }>();
  if (!member) {
    return c.json({ error: "Member not found", code: ERROR_CODES.NOT_FOUND }, 404);
  }

  const now = new Date().toISOString();
  const postId = crypto.randomUUID();
  let eventId: string | null = null;
  let category = input.category;
  let contentKind = input.content_kind ?? "standard";
  let isOfficial = false;

  if (isAdmin && (input.is_official || category === "announcement" || contentKind === "official")) {
    isOfficial = true;
    if (contentKind !== "event") contentKind = "official";
  }
  if (isAdmin && category === "announcement") {
    isOfficial = true;
    contentKind = "official";
  }

  if (input.event) {
    if (!isAdmin) {
      return c.json({ error: "Only administrators can create formal events.", code: ERROR_CODES.FORBIDDEN }, 403);
    }
    const event = input.event;
    const starts = new Date(event.starts_at);
    const ends = new Date(event.ends_at);
    if (Number.isNaN(starts.getTime()) || Number.isNaN(ends.getTime())) {
      return c.json(
        { error: "Event start and end times must be valid dates.", code: ERROR_CODES.VALIDATION_ERROR },
        400,
      );
    }
    if (ends.getTime() <= starts.getTime()) {
      return c.json(
        { error: "Event end time must be after start time.", code: ERROR_CODES.VALIDATION_ERROR },
        400,
      );
    }
    eventId = crypto.randomUUID();
    const slug = `${slugify(event.title)}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
    await c.env.DB.prepare(
      `INSERT INTO events (
        id, chapter_id, house, title, slug, description, cover_r2_key, event_type, format,
        location_name, location_address, online_url, registration_url, starts_at, ends_at, timezone,
        rsvp_limit, rsvp_count, min_tier, is_published, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'free', 1, ?, ?, ?)`,
    )
      .bind(
        eventId,
        member.chapter_id,
        member.primary_house,
        event.title,
        slug,
        event.description ?? input.content,
        event.cover_r2_key ?? null,
        event.event_type,
        event.format,
        event.location_name ?? null,
        event.location_address ?? null,
        event.online_url ?? null,
        event.registration_url ?? null,
        starts.toISOString(),
        ends.toISOString(),
        event.timezone || "UTC",
        event.rsvp_limit ?? null,
        session.member_id,
        now,
        now,
      )
      .run();
    category = "event";
    contentKind = "event";
    isOfficial = true;
  }

  const title = (input.title?.trim() || (input.event?.title ?? "").trim() || null) || null;
  const postType = eventId ? "event_share" : input.media_r2_keys && input.media_r2_keys.length > 0 ? "media" : "text";

  await c.env.DB.prepare(
    `INSERT INTO posts (
      id, room_id, author_id, chapter_id, house, content, media_r2_keys, post_type,
      title, category, is_official, content_kind, event_id, link_url,
      is_pinned, reaction_count, comment_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?)`,
  )
    .bind(
      postId,
      FEED_ROOM_ID,
      session.member_id,
      member.chapter_id,
      member.primary_house,
      input.content,
      input.media_r2_keys && input.media_r2_keys.length > 0
        ? JSON.stringify(input.media_r2_keys)
        : null,
      postType,
      title,
      category,
      isOfficial ? 1 : 0,
      contentKind,
      eventId,
      input.link_url?.trim() || null,
      now,
      now,
    )
    .run();

  const created = await fetchFeedPost(c.env.DB, postId, session.member_id);
  return c.json(created, 201);
});

feedsRouter.patch("/posts/:postId", async (c) => {
  const session = getSession(c as any);
  const { postId } = c.req.param();
  const body = await c.req.json().catch(() => ({}));
  const parsed = UpdateFeedPostSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        code: ERROR_CODES.VALIDATION_ERROR,
        details: parsed.error.flatten(),
      },
      400,
    );
  }
  const input = parsed.data as UpdateFeedPostInput;
  const role = await resolveMemberRole(c.env.DB, session);
  const isAdmin = isAdminRole(role);

  const post = await c.env.DB.prepare(
    "SELECT * FROM posts WHERE id = ? AND room_id = ? AND deleted_at IS NULL",
  )
    .bind(postId, FEED_ROOM_ID)
    .first<any>();
  if (!post) {
    return c.json({ error: "Post not found", code: ERROR_CODES.NOT_FOUND }, 404);
  }
  if (post.author_id !== session.member_id && !isAdmin) {
    return c.json(
      { error: "You can only edit your own posts.", code: ERROR_CODES.FORBIDDEN },
      403,
    );
  }
  if (!isAdmin) {
    if (input.category === "announcement") {
      return c.json(
        { error: "Only administrators can publish announcements.", code: ERROR_CODES.FORBIDDEN },
        403,
      );
    }
    if (input.is_official === true || input.content_kind === "official") {
      return c.json(
        { error: "Only administrators can publish official posts.", code: ERROR_CODES.FORBIDDEN },
        403,
      );
    }
  }
  if (!isValidHttpUrl(input.link_url)) {
    return c.json(
      { error: "Link URL must start with http:// or https://", code: ERROR_CODES.VALIDATION_ERROR },
      400,
    );
  }

  const updates: string[] = [];
  const params: any[] = [];
  if (input.title !== undefined) {
    updates.push("title = ?");
    params.push(input.title?.trim() || null);
  }
  if (input.content !== undefined) {
    updates.push("content = ?");
    params.push(input.content);
  }
  if (input.media_r2_keys !== undefined) {
    updates.push("media_r2_keys = ?");
    params.push(input.media_r2_keys.length > 0 ? JSON.stringify(input.media_r2_keys) : null);
  }
  if (input.link_url !== undefined) {
    updates.push("link_url = ?");
    params.push(input.link_url?.trim() || null);
  }
  if (input.category !== undefined) {
    updates.push("category = ?");
    params.push(input.category);
    if (isAdmin && input.category === "announcement") {
      updates.push("is_official = 1");
      if (!post.event_id) {
        updates.push("content_kind = 'official'");
      }
    }
  }
  if (isAdmin && input.is_official !== undefined) {
    updates.push("is_official = ?");
    params.push(input.is_official ? 1 : 0);
    if (input.is_official && !post.event_id && input.content_kind === undefined) {
      updates.push("content_kind = 'official'");
    } else if (!input.is_official && input.content_kind === undefined && post.content_kind === "official" && input.category !== "announcement") {
      updates.push("content_kind = 'standard'");
    }
  }
  if (isAdmin && input.content_kind !== undefined) {
    if (input.content_kind === "event" && !post.event_id) {
      return c.json(
        { error: "An event post requires a linked event.", code: ERROR_CODES.VALIDATION_ERROR },
        400,
      );
    }
    updates.push("content_kind = ?");
    params.push(input.content_kind);
  }
  if (updates.length === 0) {
    return c.json({ error: "No fields to update", code: ERROR_CODES.VALIDATION_ERROR }, 400);
  }
  updates.push("updated_at = ?");
  params.push(new Date().toISOString(), postId);

  await c.env.DB.prepare(
    `UPDATE posts SET ${updates.join(", ")} WHERE id = ? AND room_id = ? AND deleted_at IS NULL`,
  )
    .bind(...params, FEED_ROOM_ID)
    .run();

  if (post.event_id && input.content !== undefined) {
    await c.env.DB.prepare("UPDATE events SET description = ?, updated_at = ? WHERE id = ?")
      .bind(input.content, new Date().toISOString(), post.event_id)
      .run();
  }

  const updated = await fetchFeedPost(c.env.DB, postId, session.member_id);
  return c.json(updated);
});

feedsRouter.delete("/posts/:postId", async (c) => {
  const session = getSession(c as any);
  const { postId } = c.req.param();
  const role = await resolveMemberRole(c.env.DB, session);
  const isAdmin = isAdminRole(role);

  const post = await c.env.DB.prepare(
    "SELECT author_id FROM posts WHERE id = ? AND room_id = ? AND deleted_at IS NULL",
  )
    .bind(postId, FEED_ROOM_ID)
    .first<{ author_id: string }>();
  if (!post) {
    return c.json({ error: "Post not found", code: ERROR_CODES.NOT_FOUND }, 404);
  }
  if (post.author_id !== session.member_id && !isAdmin) {
    return c.json(
      { error: "You can only delete your own posts.", code: ERROR_CODES.FORBIDDEN },
      403,
    );
  }
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    "UPDATE posts SET deleted_at = ?, updated_at = ?, is_pinned = 0, pinned_at = NULL, pinned_by = NULL WHERE id = ?",
  )
    .bind(now, now, postId)
    .run();
  return c.json({ success: true });
});

feedsRouter.post("/posts/:postId/pin", async (c) => {
  const session = getSession(c as any);
  const { postId } = c.req.param();
  const role = await resolveMemberRole(c.env.DB, session);
  if (!isAdminRole(role)) {
    return c.json(
      { error: "Only administrators can pin posts.", code: ERROR_CODES.FORBIDDEN },
      403,
    );
  }
  const body = await c.req.json().catch(() => ({}));
  const parsed = PinFeedPostSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        code: ERROR_CODES.VALIDATION_ERROR,
        details: parsed.error.flatten(),
      },
      400,
    );
  }
  const { pinned } = parsed.data as PinFeedPostInput;
  const post = await c.env.DB.prepare(
    "SELECT id, is_pinned FROM posts WHERE id = ? AND room_id = ? AND deleted_at IS NULL",
  )
    .bind(postId, FEED_ROOM_ID)
    .first<{ id: string; is_pinned: number }>();
  if (!post) {
    return c.json({ error: "Post not found", code: ERROR_CODES.NOT_FOUND }, 404);
  }
  if (pinned && !post.is_pinned) {
    const countRow = await c.env.DB.prepare(
      "SELECT COUNT(*) AS count FROM posts WHERE room_id = ? AND deleted_at IS NULL AND is_pinned = 1",
    )
      .bind(FEED_ROOM_ID)
      .first<{ count: number }>();
    if ((countRow?.count ?? 0) >= MAX_PINNED_POSTS) {
      return c.json(
        {
          error: `You can pin up to ${MAX_PINNED_POSTS} posts. Unpin another post first.`,
          code: "PIN_LIMIT",
        },
        409,
      );
    }
  }
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    "UPDATE posts SET is_pinned = ?, pinned_at = ?, pinned_by = ?, updated_at = ? WHERE id = ?",
  )
    .bind(
      pinned ? 1 : 0,
      pinned ? now : null,
      pinned ? session.member_id : null,
      now,
      postId,
    )
    .run();
  const updated = await fetchFeedPost(c.env.DB, postId, session.member_id);
  return c.json({ success: true, pinned, post: updated });
});

feedsRouter.post("/posts/:postId/reactions", async (c) => {
  const session = getSession(c as any);
  const { postId } = c.req.param();
  const body = await c.req.json().catch(() => ({}));
  const emoji = typeof body?.emoji === "string" && body.emoji.trim() ? body.emoji.trim().slice(0, 16) : "❤️";
  const post = await c.env.DB.prepare(
    "SELECT id FROM posts WHERE id = ? AND room_id = ? AND deleted_at IS NULL",
  )
    .bind(postId, FEED_ROOM_ID)
    .first<{ id: string }>();
  if (!post) {
    return c.json({ error: "Post not found", code: ERROR_CODES.NOT_FOUND }, 404);
  }
  const existing = await c.env.DB.prepare(
    "SELECT id, emoji FROM reactions WHERE target_type = 'post' AND target_id = ? AND member_id = ?",
  )
    .bind(postId, session.member_id)
    .first<{ id: string; emoji: string }>();

  if (existing) {
    await c.env.DB.prepare("DELETE FROM reactions WHERE id = ?").bind(existing.id).run();
    await c.env.DB.prepare(
      "UPDATE posts SET reaction_count = MAX(0, reaction_count - 1) WHERE id = ?",
    )
      .bind(postId)
      .run();
  } else {
    await c.env.DB.prepare(
      "INSERT INTO reactions (id, target_type, target_id, member_id, emoji, created_at) VALUES (?, 'post', ?, ?, ?, ?)",
    )
      .bind(crypto.randomUUID(), postId, session.member_id, emoji, new Date().toISOString())
      .run();
    await c.env.DB.prepare("UPDATE posts SET reaction_count = reaction_count + 1 WHERE id = ?")
      .bind(postId)
      .run();
  }

  const countRow = await c.env.DB.prepare("SELECT reaction_count FROM posts WHERE id = ?")
    .bind(postId)
    .first<{ reaction_count: number }>();
  return c.json({
    action: existing ? "removed" : "added",
    reaction_count: countRow?.reaction_count ?? 0,
    my_reaction: existing ? null : emoji,
  });
});

feedsRouter.post("/posts/:postId/bookmark", async (c) => {
  const session = getSession(c as any);
  const { postId } = c.req.param();
  const post = await c.env.DB.prepare(
    "SELECT id FROM posts WHERE id = ? AND room_id = ? AND deleted_at IS NULL",
  )
    .bind(postId, FEED_ROOM_ID)
    .first<{ id: string }>();
  if (!post) {
    return c.json({ error: "Post not found", code: ERROR_CODES.NOT_FOUND }, 404);
  }
  const existing = await c.env.DB.prepare(
    "SELECT id FROM post_bookmarks WHERE post_id = ? AND member_id = ?",
  )
    .bind(postId, session.member_id)
    .first<{ id: string }>();
  if (existing) {
    await c.env.DB.prepare("DELETE FROM post_bookmarks WHERE id = ?").bind(existing.id).run();
    return c.json({ bookmarked: false });
  }
  await c.env.DB.prepare(
    "INSERT INTO post_bookmarks (id, post_id, member_id, created_at) VALUES (?, ?, ?, ?)",
  )
    .bind(crypto.randomUUID(), postId, session.member_id, new Date().toISOString())
    .run();
  return c.json({ bookmarked: true });
});

feedsRouter.get("/posts/:postId/comments", async (c) => {
  const { postId } = c.req.param();
  const post = await c.env.DB.prepare(
    "SELECT id FROM posts WHERE id = ? AND room_id = ? AND deleted_at IS NULL",
  )
    .bind(postId, FEED_ROOM_ID)
    .first<{ id: string }>();
  if (!post) {
    return c.json({ error: "Post not found", code: ERROR_CODES.NOT_FOUND }, 404);
  }
  const result = await c.env.DB.prepare(
    `SELECT c.id, c.post_id, c.author_id, c.parent_id, c.content, c.created_at, c.updated_at,
            m.username, m.display_name, m.avatar_r2_key, m.primary_house, m.role AS author_role
     FROM comments c
     JOIN members m ON c.author_id = m.id
     WHERE c.post_id = ? AND c.deleted_at IS NULL
     ORDER BY c.created_at ASC
     LIMIT 300`,
  )
    .bind(postId)
    .all<any>();
  return c.json({ data: (result.results ?? []).map(mapComment) });
});

feedsRouter.post("/posts/:postId/comments", async (c) => {
  const session = getSession(c as any);
  const { postId } = c.req.param();
  const body = await c.req.json().catch(() => ({}));
  const parsed = CreateFeedCommentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        code: ERROR_CODES.VALIDATION_ERROR,
        details: parsed.error.flatten(),
      },
      400,
    );
  }
  const input = parsed.data as CreateFeedCommentInput;
  const post = await c.env.DB.prepare(
    "SELECT id, author_id FROM posts WHERE id = ? AND room_id = ? AND deleted_at IS NULL",
  )
    .bind(postId, FEED_ROOM_ID)
    .first<{ id: string; author_id: string }>();
  if (!post) {
    return c.json({ error: "Post not found", code: ERROR_CODES.NOT_FOUND }, 404);
  }
  if (input.parent_id) {
    const parent = await c.env.DB.prepare(
      "SELECT id FROM comments WHERE id = ? AND post_id = ? AND deleted_at IS NULL",
    )
      .bind(input.parent_id, postId)
      .first<{ id: string }>();
    if (!parent) {
      return c.json(
        { error: "The comment you are replying to no longer exists.", code: ERROR_CODES.NOT_FOUND },
        404,
      );
    }
  }
  const now = new Date().toISOString();
  const commentId = crypto.randomUUID();
  await c.env.DB.prepare(
    `INSERT INTO comments (id, post_id, author_id, parent_id, content, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(commentId, postId, session.member_id, input.parent_id ?? null, input.content, now, now)
    .run();
  await c.env.DB.prepare(
    "UPDATE posts SET comment_count = comment_count + 1, updated_at = ? WHERE id = ?",
  )
    .bind(now, postId)
    .run();

  const created = await fetchFeedComment(c.env.DB, commentId);
  return c.json(created, 201);
});

feedsRouter.delete("/comments/:commentId", async (c) => {
  const session = getSession(c as any);
  const { commentId } = c.req.param();
  const role = await resolveMemberRole(c.env.DB, session);
  const isAdmin = isAdminRole(role);

  const comment = await c.env.DB.prepare(
    `SELECT c.id, c.author_id, c.post_id, p.room_id
     FROM comments c
     JOIN posts p ON p.id = c.post_id
     WHERE c.id = ? AND c.deleted_at IS NULL`,
  )
    .bind(commentId)
    .first<{ id: string; author_id: string; post_id: string; room_id: string }>();
  if (!comment || comment.room_id !== FEED_ROOM_ID) {
    return c.json({ error: "Comment not found", code: ERROR_CODES.NOT_FOUND }, 404);
  }
  if (comment.author_id !== session.member_id && !isAdmin) {
    return c.json(
      { error: "You can only delete your own comments.", code: ERROR_CODES.FORBIDDEN },
      403,
    );
  }
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    "UPDATE comments SET deleted_at = ?, updated_at = ? WHERE id = ?",
  )
    .bind(now, now, commentId)
    .run();
  await c.env.DB.prepare(
    "UPDATE posts SET comment_count = MAX(0, comment_count - 1), updated_at = ? WHERE id = ?",
  )
    .bind(now, comment.post_id)
    .run();
  return c.json({ success: true });
});
