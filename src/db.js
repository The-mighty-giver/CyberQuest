const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, '..', 'storage', 'data');
const UPLOADS_DIR = path.join(__dirname, '..', 'storage', 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'cyberquest.db');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ceo', 'instructor', 'student')),
      avatar_color TEXT DEFAULT '#06b6d4',
      xp INTEGER DEFAULT 0,
      level INTEGER DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL,
      story TEXT NOT NULL,
      instructions TEXT NOT NULL,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK(difficulty IN ('Beginner', 'Easy', 'Medium', 'Hard', 'Expert')),
      challenge_type TEXT NOT NULL DEFAULT 'file-based',
      xp_reward INTEGER NOT NULL DEFAULT 100,
      time_limit_minutes INTEGER DEFAULT NULL,
      max_attempts INTEGER DEFAULT NULL,
      flag_format TEXT DEFAULT 'CYBERQUEST{...}',
      partial_credit INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      is_published INTEGER DEFAULT 1,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS challenge_flags (
      id TEXT PRIMARY KEY,
      challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
      label TEXT DEFAULT 'Main Flag',
      flag_value TEXT NOT NULL,
      case_sensitive INTEGER DEFAULT 1,
      normalize_whitespace INTEGER DEFAULT 1,
      xp_portion INTEGER DEFAULT NULL,
      objective_id TEXT DEFAULT NULL,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS challenge_objectives (
      id TEXT PRIMARY KEY,
      challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      prompt TEXT DEFAULT '',
      objective_type TEXT DEFAULT 'flag' CHECK(objective_type IN ('flag', 'question', 'action')),
      expected_answer TEXT DEFAULT NULL,
      case_sensitive INTEGER DEFAULT 0,
      xp_reward INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS challenge_hints (
      id TEXT PRIMARY KEY,
      challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
      title TEXT DEFAULT 'Hint',
      content TEXT NOT NULL,
      xp_cost INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS challenge_files (
      id TEXT PRIMARY KEY,
      challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
      original_name TEXT NOT NULL,
      display_name TEXT NOT NULL,
      virtual_folder TEXT NOT NULL DEFAULT '/',
      storage_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      description TEXT DEFAULT '',
      allow_download INTEGER DEFAULT 1,
      sha256_hash TEXT NOT NULL,
      uploaded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
      flag_id TEXT DEFAULT NULL,
      objective_id TEXT DEFAULT NULL,
      submitted_value TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      attempt_number INTEGER NOT NULL,
      xp_awarded INTEGER DEFAULT 0,
      elapsed_seconds INTEGER DEFAULT NULL,
      submitted_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_challenge_progress (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'not_started' CHECK(status IN ('not_started', 'in_progress', 'completed')),
      started_at TEXT DEFAULT NULL,
      completed_at TEXT DEFAULT NULL,
      attempts_used INTEGER DEFAULT 0,
      unlocked_hints TEXT DEFAULT '[]',
      solved_flags TEXT DEFAULT '[]',
      solved_objectives TEXT DEFAULT '[]',
      vfs_state TEXT DEFAULT NULL,
      xp_earned INTEGER DEFAULT 0,
      PRIMARY KEY (user_id, challenge_id)
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      badge_key TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      earned_at TEXT NOT NULL,
      UNIQUE(user_id, badge_key)
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      challenge_id TEXT DEFAULT NULL,
      action_type TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_submissions_user_challenge ON submissions(user_id, challenge_id);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_challenge_files_challenge ON challenge_files(challenge_id);
  `);

  // Migrate legacy users table if its CHECK constraint lacks 'ceo'
  const userTableSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get();
  if (userTableSql && userTableSql.sql && !userTableSql.sql.includes("'ceo'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(`
      CREATE TABLE users_migrated (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('ceo', 'instructor', 'student')),
        avatar_color TEXT DEFAULT '#06b6d4',
        xp INTEGER DEFAULT 0,
        level INTEGER DEFAULT 1,
        created_at TEXT NOT NULL
      );
      INSERT INTO users_migrated SELECT id, username, display_name, password_hash, role, avatar_color, xp, level, created_at FROM users;
      DROP TABLE users;
      ALTER TABLE users_migrated RENAME TO users;
    `);
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

initSchema();

function calculateLevel(xp) {
  // Beginner-friendly curve: Level 1 at 0 XP, Level 2 at 150, Level 3 at 350, etc.
  if (xp < 150) return 1;
  return Math.floor(1 + Math.sqrt(xp / 100));
}

function logActivity(userId, username, actionType, details, challengeId = null) {
  const { v4: uuidv4 } = require('uuid');
  const stmt = db.prepare(`
    INSERT INTO activity_logs (id, user_id, username, challenge_id, action_type, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    uuidv4(),
    userId || 'anonymous',
    username || 'anonymous',
    challengeId,
    actionType,
    typeof details === 'string' ? details : JSON.stringify(details),
    new Date().toISOString()
  );
}

module.exports = {
  db,
  DATA_DIR,
  UPLOADS_DIR,
  calculateLevel,
  logActivity,
};
