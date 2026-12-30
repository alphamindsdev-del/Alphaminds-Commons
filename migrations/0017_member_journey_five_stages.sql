-- Migration 0017: separate the member development journey from administrative roles.
--
-- The member journey is five personal-development stages:
--   SEEKER -> EXAMINER -> ARCHITECT -> BUILDER -> CATALYST
--
-- Facilitator, Steward, Chapter Leader and Coordinator are administrative /
-- community positions, not growth stages. Members who held those positions keep
-- them in the new members.community_role column so they can be managed
-- independently of the personal journey.

PRAGMA defer_foreign_keys = true;

-- 1. Preserve existing administrative positions in their own column.
ALTER TABLE members ADD COLUMN community_role TEXT NULL;

UPDATE members SET community_role = 'FACILITATOR'
  WHERE membership_level = 'FACILITATOR' AND community_role IS NULL;
UPDATE members SET community_role = 'STEWARD'
  WHERE membership_level = 'STEWARD' AND community_role IS NULL;
UPDATE members SET community_role = 'CHAPTER_LEADER'
  WHERE membership_level = 'CHAPTER_LEADER' AND community_role IS NULL;
UPDATE members SET community_role = 'COORDINATOR'
  WHERE membership_level = 'COORDINATOR' AND community_role IS NULL;

-- 2. Map existing members onto the five personal-development stages. Progress
--    rows are keyed by activity id, so no member progress is lost.
UPDATE members SET membership_level = 'ARCHITECT' WHERE membership_level = 'FACILITATOR';
UPDATE members SET membership_level = 'BUILDER' WHERE membership_level = 'STEWARD';
UPDATE members SET membership_level = 'CATALYST'
  WHERE membership_level IN ('CHAPTER_LEADER', 'COORDINATOR');

-- 3. Rebuild journey_activities with the five-stage CHECK constraint,
--    remapping any activities that were authored against the old codes.
--
--    Tables that reference journey_activities must be detached before the old
--    table is dropped. D1 runs migrations with foreign keys enforced and does
--    not allow disabling them inside a transaction, so temporarily back up the
--    dependent tables, recreate them against the rebuilt activities table, and
--    restore their rows unchanged.
CREATE TABLE member_journey_progress_backup AS
SELECT
  id, member_id, activity_id, status, completed_at, created_at, updated_at,
  started_at, last_started_at, completion_type, verification_status,
  evidence_json, attempts
FROM member_journey_progress;

CREATE TABLE member_journey_attempts_backup AS
SELECT
  id, member_id, activity_id, status, completion_type, verification_status,
  evidence_json, started_at, completed_at, created_at
FROM member_journey_attempts;

DROP TABLE member_journey_progress;
DROP TABLE member_journey_attempts;

CREATE TABLE journey_activities_v2 (
  id            TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  level         TEXT NOT NULL CHECK (level IN ('SEEKER', 'EXAMINER', 'ARCHITECT', 'BUILDER', 'CATALYST')),
  title         TEXT NOT NULL,
  description   TEXT,
  type          TEXT NOT NULL CHECK (type IN ('course', 'lesson', 'reading', 'assignment', 'quiz', 'assessment', 'rel_fi', 'claim_file', 'video', 'audio', 'article', 'resource', 'custom')),
  instructions  TEXT,
  position      INTEGER NOT NULL,
  is_required   INTEGER NOT NULL DEFAULT 1,
  is_published  INTEGER NOT NULL DEFAULT 0,
  content       TEXT,
  metadata_json TEXT,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at    TIMESTAMP NULL,
  link_url      TEXT
);

INSERT INTO journey_activities_v2
  (id, level, title, description, type, instructions, position, is_required,
   is_published, content, metadata_json, created_at, updated_at, deleted_at, link_url)
SELECT
  id,
  CASE level
    WHEN 'FACILITATOR' THEN 'ARCHITECT'
    WHEN 'STEWARD' THEN 'BUILDER'
    WHEN 'CHAPTER_LEADER' THEN 'CATALYST'
    WHEN 'COORDINATOR' THEN 'CATALYST'
    ELSE level
  END,
  title, description, type, instructions, position, is_required, is_published,
  content, metadata_json, created_at, updated_at, deleted_at, link_url
FROM journey_activities;

DROP TABLE journey_activities;
ALTER TABLE journey_activities_v2 RENAME TO journey_activities;

CREATE INDEX IF NOT EXISTS idx_activities_level ON journey_activities(level, position);

CREATE TABLE member_journey_progress (
  id            TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  member_id     TEXT NOT NULL REFERENCES members(id),
  activity_id   TEXT NOT NULL REFERENCES journey_activities(id),
  status        TEXT NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'completed')),
  completed_at  TIMESTAMP NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  started_at    TIMESTAMP NULL,
  last_started_at TIMESTAMP NULL,
  completion_type TEXT NULL,
  verification_status TEXT NOT NULL DEFAULT 'self_reported',
  evidence_json TEXT NULL,
  attempts      INTEGER NOT NULL DEFAULT 0,
  UNIQUE(member_id, activity_id)
);

CREATE INDEX IF NOT EXISTS idx_progress_member ON member_journey_progress(member_id);

INSERT INTO member_journey_progress
  (id, member_id, activity_id, status, completed_at, created_at, updated_at,
   started_at, last_started_at, completion_type, verification_status,
   evidence_json, attempts)
SELECT
  id, member_id, activity_id, status, completed_at, created_at, updated_at,
  started_at, last_started_at, completion_type, verification_status,
  evidence_json, attempts
FROM member_journey_progress_backup;

DROP TABLE member_journey_progress_backup;

CREATE TABLE member_journey_attempts (
  id                  TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  member_id           TEXT NOT NULL REFERENCES members(id),
  activity_id         TEXT NOT NULL REFERENCES journey_activities(id),
  status              TEXT NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'completed')),
  completion_type     TEXT NULL,
  verification_status TEXT NOT NULL DEFAULT 'self_reported',
  evidence_json       TEXT NULL,
  started_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at        TIMESTAMP NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_journey_attempts_member ON member_journey_attempts(member_id, activity_id);
CREATE INDEX IF NOT EXISTS idx_journey_attempts_activity ON member_journey_attempts(activity_id, status);

INSERT INTO member_journey_attempts
  (id, member_id, activity_id, status, completion_type, verification_status,
   evidence_json, started_at, completed_at, created_at)
SELECT
  id, member_id, activity_id, status, completion_type, verification_status,
  evidence_json, started_at, completed_at, created_at
FROM member_journey_attempts_backup;

DROP TABLE member_journey_attempts_backup;
