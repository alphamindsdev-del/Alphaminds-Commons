-- Feature management + community Feeds
-- Additive migration: existing rooms/posts/comments/reactions/events remain intact.

-- Feed metadata on the existing posts table.
ALTER TABLE posts ADD COLUMN title TEXT;
ALTER TABLE posts ADD COLUMN category TEXT NOT NULL DEFAULT 'discussion';
ALTER TABLE posts ADD COLUMN is_official INTEGER NOT NULL DEFAULT 0;
ALTER TABLE posts ADD COLUMN content_kind TEXT NOT NULL DEFAULT 'standard';
ALTER TABLE posts ADD COLUMN event_id TEXT REFERENCES events(id);
ALTER TABLE posts ADD COLUMN link_url TEXT;
ALTER TABLE posts ADD COLUMN pinned_at TIMESTAMP;
ALTER TABLE posts ADD COLUMN pinned_by TEXT REFERENCES members(id);

-- Bookmarks for feed posts.
CREATE TABLE IF NOT EXISTS post_bookmarks (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  post_id     TEXT NOT NULL REFERENCES posts(id),
  member_id   TEXT NOT NULL REFERENCES members(id),
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(post_id, member_id)
);
CREATE INDEX IF NOT EXISTS idx_post_bookmarks_post ON post_bookmarks(post_id);
CREATE INDEX IF NOT EXISTS idx_post_bookmarks_member ON post_bookmarks(member_id);

-- Backend-persisted feature visibility/access configuration.
CREATE TABLE IF NOT EXISTS feature_settings (
  feature_key         TEXT PRIMARY KEY,
  member_access       INTEGER NOT NULL DEFAULT 0,
  nav_visible         INTEGER NOT NULL DEFAULT 0,
  allowed_roles       TEXT NOT NULL DEFAULT '[]',
  allowed_member_ids  TEXT NOT NULL DEFAULT '[]',
  updated_by          TEXT REFERENCES members(id),
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Default feature rows: the four primary member destinations are on; all
-- legacy/extra modules start hidden for ordinary members and can be enabled
-- by an admin from Feature Management. Admins/founders always keep access.
INSERT OR IGNORE INTO feature_settings (feature_key, member_access, nav_visible, allowed_roles, allowed_member_ids)
VALUES
  ('journey',     1, 1, '["member","moderator","house_lead"]', '[]'),
  ('code',        1, 1, '["member","moderator","house_lead"]', '[]'),
  ('daily',       1, 1, '["member","moderator","house_lead"]', '[]'),
  ('feeds',       1, 1, '["member","moderator","house_lead"]', '[]'),
  ('alpha_body',  0, 0, '["member","moderator","house_lead"]', '[]'),
  ('rel_fi',      0, 0, '["member","moderator","house_lead"]', '[]'),
  ('plans',       0, 0, '["member","moderator","house_lead"]', '[]'),
  ('challenges',  0, 0, '["member","moderator","house_lead"]', '[]'),
  ('rooms',       0, 0, '["member","moderator","house_lead"]', '[]'),
  ('library',     0, 0, '["member","moderator","house_lead"]', '[]'),
  ('events',      0, 0, '["member","moderator","house_lead"]', '[]'),
  ('focus',       0, 0, '["member","moderator","house_lead"]', '[]'),
  ('my_chapter',  0, 0, '["member","moderator","house_lead"]', '[]'),
  ('alpha_world', 0, 0, '["member","moderator","house_lead"]', '[]');

-- Single hidden global room backing Feeds. posts.room_id is NOT NULL, so feed
-- posts live here and room listings explicitly exclude this id.
INSERT OR IGNORE INTO rooms (
  id, chapter_id, house, name, slug, description, is_private, min_tier, member_count, is_active, created_at, updated_at
) VALUES (
  'global-feed', NULL, 'connection', 'Feeds', 'feeds', 'Community feeds', 0, 'free', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
);
