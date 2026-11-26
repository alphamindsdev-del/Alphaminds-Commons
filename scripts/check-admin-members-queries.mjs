// Verifies the admin member/journey queries in workers/api/src/routes/admin.ts
// still run when migration 0017 (members.community_role) has not been applied.
// The real SQL is lifted from the route file, so this catches an unguarded
// reference instead of re-testing a hand-copied query.
//
// Run with: bun scripts/check-admin-members-queries.mjs

import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";

const ROUTE_FILE = new URL("../workers/api/src/routes/admin.ts", import.meta.url);
const source = readFileSync(ROUTE_FILE, "utf8");

const templates = [...source.matchAll(/`([^`]*FROM members[^`]*)`/g)]
  .map((match) => match[1])
  .filter((sql) => /^\s*SELECT\b/.test(sql));
if (templates.length < 6) {
  throw new Error(`Expected the admin member queries in admin.ts, found ${templates.length}`);
}

const failures = [];
const check = (label, fn) => {
  try {
    fn();
    console.log(`  ok  ${label}`);
  } catch (error) {
    failures.push(`${label}: ${error.message}`);
    console.log(`  FAIL ${label}`);
  }
};

function buildDb({ withCommunityRole }) {
  const db = new Database(":memory:");
  db.run(`CREATE TABLE members (
    id TEXT PRIMARY KEY, email TEXT, username TEXT, display_name TEXT, full_name TEXT,
    avatar_r2_key TEXT, bio TEXT, country_code TEXT, city TEXT, primary_house TEXT,
    chapter_id TEXT, timezone TEXT, role TEXT, membership_level TEXT, is_active INTEGER,
    email_verified INTEGER, last_active_at TEXT, created_at TEXT, updated_at TEXT, deleted_at TEXT
  )`);
  if (withCommunityRole) db.run("ALTER TABLE members ADD COLUMN community_role TEXT");
  db.run("CREATE TABLE member_journey_progress (member_id TEXT, status TEXT, verification_status TEXT)");
  db.run("CREATE TABLE journey_activities (level TEXT, is_required INTEGER, is_published INTEGER, deleted_at TEXT)");
  db.run(
    `INSERT INTO members (id, email, username, display_name, full_name, role, membership_level, is_active, email_verified, created_at)
     VALUES ('m2', 'b@example.com', 'b', 'Beta', 'Beta Member', 'member', 'SEEKER', 1, 1, '2026-01-02'),
            ('m1', 'a@example.com', 'a', 'Alpha', 'Alpha Member', 'admin', 'ARCHITECT', 1, 1, '2026-01-01')`,
  );
  if (withCommunityRole) db.run("UPDATE members SET community_role = 'STEWARD' WHERE id = 'm1'");
  db.run("INSERT INTO member_journey_progress (member_id, status, verification_status) VALUES ('m1', 'completed', 'approved')");
  db.run(
    `INSERT INTO journey_activities (level, is_required, is_published, deleted_at)
     VALUES ('ARCHITECT', 1, 1, NULL)`,
  );
  return db;
}

function resolve(sql, communityRole) {
  const resolved = sql
    .replace("${communityRole}", communityRole)
    .replace("${whereClause}", "deleted_at IS NULL")
    .replace('${clauses.join(" AND ")}', "m.deleted_at IS NULL");
  if (resolved.includes("${")) throw new Error(`Unresolved interpolation in: ${resolved.slice(0, 80)}`);
  return resolved;
}

function runAll(db, communityRole) {
  return templates.map((sql) => {
    const resolved = resolve(sql, communityRole);
    const placeholders = resolved.split("?").length - 1;
    return db.query(resolved).all(...Array(placeholders).fill(100));
  });
}

check("every community_role select goes through ${communityRole}", () => {
  for (const sql of templates) {
    if (sql.split("${communityRole}").join("").includes("community_role")) {
      throw new Error(`unguarded community_role in: ${sql.replace(/\s+/g, " ").slice(0, 90)}`);
    }
  }
});

console.log("admins queries without migration 0017 (no members.community_role)");
const legacy = buildDb({ withCommunityRole: false });
check("members.community_role is absent", () => {
  const columns = legacy.query("PRAGMA table_info(members)").all().map((column) => column.name);
  if (columns.includes("community_role")) throw new Error("column unexpectedly present");
});
const legacyResults = runAll(legacy, "NULL AS community_role");
check("all member/journey queries execute", () => {
  if (legacyResults.length !== templates.length) throw new Error("not every query ran");
});
check("member list reports community_role as null", () => {
  const rows = legacyResults.find((rows) => rows.length === 2 && "display_name" in rows[0]);
  if (!rows) throw new Error("member list query returned no rows");
  if (rows.some((row) => row.community_role !== null)) throw new Error("expected null community_role");
});
check("journey progress rows keep their counters", () => {
  const row = legacyResults.flat().find((r) => r && r.completed_count !== undefined);
  if (!row) throw new Error("journey overview returned no rows");
  if (row.completed_count !== 1) throw new Error(`expected 1 completed, got ${row.completed_count}`);
  if (row.required_total !== 1) throw new Error(`expected 1 required, got ${row.required_total}`);
});

console.log("same queries after migration 0017 (community_role present)");
const migrated = buildDb({ withCommunityRole: true });
const migratedResults = runAll(migrated, "community_role");
check("all member/journey queries execute", () => {
  if (migratedResults.length !== templates.length) throw new Error("not every query ran");
});
check("member list returns the stored community_role", () => {
  const rows = migratedResults.flat().filter((row) => row && "email" in row);
  const alpha = rows.find((row) => row.email === "a@example.com");
  if (!alpha) throw new Error("member list query returned no rows");
  if (alpha.community_role !== "STEWARD") throw new Error(`unexpected value: ${alpha.community_role}`);
});
check("journey detail returns the stored community_role", () => {
  const sql = templates.find((template) => template.includes("SELECT id, full_name, email, membership_level"));
  if (!sql) throw new Error("journey detail query not found in admin.ts");
  const row = migrated.query(resolve(sql, "community_role")).get("m1");
  if (!row) throw new Error("journey detail returned no row for m1");
  if (row.community_role !== "STEWARD") throw new Error(`unexpected value: ${row.community_role}`);
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`\nAll ${templates.length} admin member/journey queries tolerate a pre-0017 members table.`);
