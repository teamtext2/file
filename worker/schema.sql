-- Spac2 File (file.spac2.com) Cloudflare D1 Schema
-- Stores per-user key salts, encrypted file DEKs, folder hierarchy, 3h share links, and notifications.

CREATE TABLE IF NOT EXISTS file_user_keys (
  user_id INTEGER PRIMARY KEY,
  key_salt TEXT NOT NULL,
  key_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS file_folders (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  parent_id TEXT DEFAULT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'orange',
  is_starred INTEGER NOT NULL DEFAULT 0,
  is_trashed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_file_folders_user_parent ON file_folders(user_id, parent_id, is_trashed);
CREATE INDEX IF NOT EXISTS idx_file_folders_user_starred ON file_folders(user_id, is_starred, is_trashed);
CREATE INDEX IF NOT EXISTS idx_file_folders_user_trashed_updated ON file_folders(user_id, is_trashed, updated_at DESC);

CREATE TABLE IF NOT EXISTS file_items (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  folder_id TEXT DEFAULT NULL,
  name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  encrypted_size_bytes INTEGER NOT NULL DEFAULT 0,
  r2_key TEXT NOT NULL UNIQUE,
  wrapped_dek TEXT NOT NULL,
  dek_iv TEXT NOT NULL,
  file_iv TEXT NOT NULL,
  sha256_plain TEXT NOT NULL,
  is_starred INTEGER NOT NULL DEFAULT 0,
  is_trashed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_file_items_user_folder ON file_items(user_id, folder_id, is_trashed);
CREATE INDEX IF NOT EXISTS idx_file_items_user_starred ON file_items(user_id, is_starred, is_trashed);
CREATE INDEX IF NOT EXISTS idx_file_items_user_trashed_updated ON file_items(user_id, is_trashed, updated_at DESC);

CREATE TABLE IF NOT EXISTS file_shares (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('file', 'folder')),
  target_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_file_shares_expires ON file_shares(expires_at);
CREATE INDEX IF NOT EXISTS idx_file_shares_user ON file_shares(user_id);
CREATE INDEX IF NOT EXISTS idx_file_shares_user_target ON file_shares(user_id, target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_file_shares_user_expires ON file_shares(user_id, expires_at);

CREATE TABLE IF NOT EXISTS file_notifications (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_file_notifications_user ON file_notifications(user_id, is_read, created_at);
