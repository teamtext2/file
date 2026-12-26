/**
 * Spac2 File Worker (file.spac2.com)
 * - Shared Spac2 JWT Authentication (compatible with sever.spac2.com)
 * - Mandatory AES-256-GCM Encryption before storing to R2
 * - Per-User HKDF-SHA256 Key Wrapping stored in Cloudflare D1
 * - 3-Hour Expiring Share Links for Files & Folders
 * - User Notifications Feed
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

const DEFAULT_SHARE_TTL_SEC = 10800; // 3 hours
const DEFAULT_MAX_FILE_BYTES = 5368709120; // 5 GB (R2 single-PUT max)
const DEFAULT_FREE_QUOTA_BYTES = 1073741824; // 1 GB free per user

let schemaReady = false;

async function ensureSchema(env) {
  if (!env.DB) throw new Error("Missing D1 binding `DB`");
  if (schemaReady) return;
  await env.DB.batch([
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS file_user_keys (
        user_id INTEGER PRIMARY KEY,
        key_salt TEXT NOT NULL,
        key_version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS file_folders (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        parent_id TEXT DEFAULT NULL,
        name TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT 'orange',
        is_trashed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_file_folders_user_parent ON file_folders(user_id, parent_id, is_trashed)`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_file_folders_user_trashed_updated ON file_folders(user_id, is_trashed, updated_at DESC)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS file_items (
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
        thumb_r2_key TEXT DEFAULT NULL,
        thumb_wrapped_dek TEXT DEFAULT NULL,
        thumb_dek_iv TEXT DEFAULT NULL,
        thumb_iv TEXT DEFAULT NULL,
        is_starred INTEGER NOT NULL DEFAULT 0,
        is_trashed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_file_items_user_folder ON file_items(user_id, folder_id, is_trashed)`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_file_items_user_starred ON file_items(user_id, is_starred, is_trashed)`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_file_items_user_trashed_updated ON file_items(user_id, is_trashed, updated_at DESC)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS file_shares (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        target_type TEXT NOT NULL CHECK (target_type IN ('file', 'folder')),
        target_id TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_file_shares_expires ON file_shares(expires_at)`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_file_shares_user ON file_shares(user_id)`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_file_shares_user_target ON file_shares(user_id, target_type, target_id)`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_file_shares_user_expires ON file_shares(user_id, expires_at)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS file_notifications (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'info',
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_file_notifications_user ON file_notifications(user_id, is_read, created_at)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS r2_delete_queue (
        r2_key TEXT PRIMARY KEY,
        created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`),
    ])
      .then(() =>
        Promise.allSettled([
          env.DB.prepare("ALTER TABLE file_folders ADD COLUMN color TEXT NOT NULL DEFAULT 'orange'").run(),
          env.DB.prepare("ALTER TABLE file_items ADD COLUMN thumb_r2_key TEXT DEFAULT NULL").run(),
          env.DB.prepare("ALTER TABLE file_items ADD COLUMN thumb_wrapped_dek TEXT DEFAULT NULL").run(),
          env.DB.prepare("ALTER TABLE file_items ADD COLUMN thumb_dek_iv TEXT DEFAULT NULL").run(),
          env.DB.prepare("ALTER TABLE file_items ADD COLUMN thumb_iv TEXT DEFAULT NULL").run(),
        ])
      );
  schemaReady = true;
}

function getCorsHeaders(request) {
  const origin = request.headers.get("Origin");
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-File-Name, X-File-Mime, X-Folder-Id",
    "Access-Control-Max-Age": "86400",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Vary", "Origin");
  } else {
    headers.set("Access-Control-Allow-Origin", "*");
  }
  return headers;
}

function jsonRes(request, data, status = 200, extra = {}) {
  const headers = getCorsHeaders(request);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(extra)) {
    headers.set(k, String(v));
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function errRes(request, status, error) {
  return jsonRes(request, { ok: false, error }, status);
}

/* -------------------- Base64 / Hex / Timing-Safe Helpers -------------------- */
function toB64Url(bytes) {
  let bin = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(str) {
  const b64 = String(str).replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64 + "===".slice((b64.length + 3) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function randomToken(byteLen = 24) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLen));
  return toB64Url(bytes);
}

/* -------------------- Spac2 Shared Authentication -------------------- */
function extractToken(request, url) {
  const auth = request.headers.get("Authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  const cookieHeader = request.headers.get("Cookie") || "";
  const allowedCookies = new Set(["auth_token", "spac2_jwt", "spac2_token", "text2_jwt", "spac2os_token", "token", "jwt"]);
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (allowedCookies.has(k)) {
      try {
        const val = decodeURIComponent(part.slice(idx + 1).trim());
        if (val) return val;
      } catch {
        const val = part.slice(idx + 1).trim();
        if (val) return val;
      }
    }
  }
  return (url.searchParams.get("token") || "").trim();
}

async function verifySpac2Jwt(env, token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const secret = env.SPAC2_JWT_SECRET;
  if (!secret) return null;

  try {
    const [hB64, pB64, sB64] = parts;
    const header = JSON.parse(dec.decode(fromB64Url(hB64)));
    if (header.alg !== "HS256") return null;

    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${hB64}.${pB64}`));
    if (!timingSafeEqualStr(toB64Url(sig), sB64)) return null;

    const payload = JSON.parse(dec.decode(fromB64Url(pB64)));
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && now > payload.exp) return null;
    if (!payload.user_id) return null;

    return {
      user_id: Number(payload.user_id),
      username: payload.username || "",
      email: payload.email || "",
      avatar: payload.avatar || "",
    };
  } catch {
    return null;
  }
}

function normalizeAvatarUrl(raw, authServer) {
  const val = String(raw || "").trim();
  if (!val) return "";
  if (/^https?:\/\//i.test(val)) return val;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(val)) return val;
  if (val.startsWith("//")) return `https:${val}`;
  if (val.startsWith("/") && !val.startsWith("//")) return `${authServer}${val}`;
  return "";
}

const ALLOWED_FOLDER_COLORS = new Set(["orange", "blue", "indigo", "purple", "pink", "emerald", "amber", "slate"]);

function sanitizeFolderColor(raw, fallback = "orange") {
  const val = String(raw || "").trim();
  if (ALLOWED_FOLDER_COLORS.has(val)) return val;
  if (/^#[0-9a-fA-F]{6}$/.test(val)) return val.toLowerCase();
  return fallback;
}

const ACTIVE_SCRIPT_MIMES = new Set([
  "text/html",
  "application/xhtml+xml",
  "image/svg+xml",
  "application/javascript",
  "text/javascript",
  "application/x-javascript",
  "text/xml",
  "application/xml",
]);

function safeDownloadResponse(request, plain, fileRow, allowInline = false) {
  const rawMime = String(fileRow.mime_type || "application/octet-stream").split(";")[0].trim().toLowerCase();
  const isDangerous = !rawMime || ACTIVE_SCRIPT_MIMES.has(rawMime);
  const contentType = isDangerous ? "application/octet-stream" : rawMime;
  const disp = allowInline && !isDangerous ? "inline" : "attachment";

  const headers = getCorsHeaders(request);
  headers.set("Content-Type", contentType);
  headers.set("Content-Disposition", `${disp}; filename*=UTF-8''${encodeURIComponent(fileRow.name || "file")}`);
  headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
  headers.set("X-Robots-Tag", "noindex, nofollow");
  headers.set("Cache-Control", "private, no-store");
  return new Response(plain, { status: 200, headers });
}

async function fetchAuthServerProfile(env, token) {
  const authServer = (env.AUTH_SERVER_URL || "https://sever.spac2.com").replace(/\/+$/, "");
  try {
    const res = await fetch(`${authServer}/api/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const u = data?.user || data?.data || data;
    const uid = Number(u?.user_id || u?.id || 0);
    if (!uid) return null;
    const rawAvatar =
      u.avatar || u.avatar_url || u.avatarUrl || u.picture || u.photo_url || u.image || u.profile_image || u.icon || "";
    return {
      user_id: uid,
      username: u.username || "",
      email: u.email || "",
      avatar: normalizeAvatarUrl(rawAvatar, authServer),
      name: u.name || u.display_name || u.full_name || "",
    };
  } catch {
    return null;
  }
}

const authTokenCache = new Map();
const AUTH_CACHE_TTL_MS = 60_000;

async function authenticateUser(request, env, url) {
  const token = extractToken(request, url);
  if (!token) return null;

  const jwtUser = await verifySpac2Jwt(env, token);
  if (jwtUser) {
    const authServer = (env.AUTH_SERVER_URL || "https://sever.spac2.com").replace(/\/+$/, "");
    jwtUser.avatar = normalizeAvatarUrl(jwtUser.avatar, authServer);
    return jwtUser;
  }

  const now = Date.now();
  const cached = authTokenCache.get(token);
  if (cached && cached.expiresAt > now) {
    return cached.user;
  }

  const profileUser = await fetchAuthServerProfile(env, token);
  if (profileUser) {
    if (authTokenCache.size > 500) authTokenCache.clear();
    authTokenCache.set(token, { user: profileUser, expiresAt: now + AUTH_CACHE_TTL_MS });
  }
  return profileUser;
}

const userQuotaCache = new Map();
const QUOTA_CACHE_TTL_MS = 30_000;

async function getUserUsedBytes(env, userId) {
  const now = Date.now();
  const cached = userQuotaCache.get(userId);
  if (cached && cached.expiresAt > now) {
    return cached.usedBytes;
  }
  const [fRow, pRow] = await Promise.all([
    env.DB.prepare("SELECT COALESCE(SUM(size_bytes), 0) AS usedBytes FROM file_items WHERE user_id = ?").bind(userId).first().catch(() => null),
    env.PHOTOS_DB
      ? env.PHOTOS_DB.prepare("SELECT COALESCE(SUM(size_bytes), 0) AS usedBytes FROM photo_items WHERE user_id = ?").bind(userId).first().catch(() => null)
      : Promise.resolve(null),
  ]);
  const usedBytes = Number(fRow?.usedBytes || 0) + Number(pRow?.usedBytes || 0);
  if (userQuotaCache.size > 500) userQuotaCache.clear();
  userQuotaCache.set(userId, { usedBytes, expiresAt: now + QUOTA_CACHE_TTL_MS });
  return usedBytes;
}

function adjustUserQuotaCache(userId, deltaBytes) {
  const cached = userQuotaCache.get(userId);
  if (cached) {
    cached.usedBytes = Math.max(0, cached.usedBytes + deltaBytes);
    cached.expiresAt = Date.now() + QUOTA_CACHE_TTL_MS;
  }
}

function invalidateUserQuotaCache(userId) {
  userQuotaCache.delete(userId);
}

/* -------------------- AES-256-GCM + HKDF Key Management (Isolate Cached) -------------------- */
const userKekCache = new Map();
let cachedMasterKeySecret = "";
let cachedMasterBaseKey = null;

async function getMasterBaseKey(secret) {
  if (cachedMasterBaseKey && cachedMasterKeySecret === secret) return cachedMasterBaseKey;
  cachedMasterKeySecret = secret;
  cachedMasterBaseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    "HKDF",
    false,
    ["deriveKey"]
  );
  return cachedMasterBaseKey;
}

async function getOrCreateUserKek(env, userId) {
  if (!env.FILE_MASTER_SECRET) {
    throw new Error("FILE_MASTER_SECRET is not configured");
  }

  const cacheKey = `${userId}`;
  if (userKekCache.has(cacheKey)) return userKekCache.get(cacheKey);

  let row = await env.DB.prepare("SELECT key_salt FROM file_user_keys WHERE user_id = ?")
    .bind(userId)
    .first();

  if (!row) {
    const salt = toB64Url(crypto.getRandomValues(new Uint8Array(32)));
    await env.DB.prepare(
      "INSERT OR IGNORE INTO file_user_keys (user_id, key_salt, key_version) VALUES (?, ?, 1)"
    )
      .bind(userId, salt)
      .run();
    row = await env.DB.prepare("SELECT key_salt FROM file_user_keys WHERE user_id = ?")
      .bind(userId)
      .first();
  }

  const baseKey = await getMasterBaseKey(env.FILE_MASTER_SECRET);
  const kek = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: fromB64Url(row.key_salt),
      info: enc.encode(`spac2-file-kek-v1:${userId}`),
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );

  if (userKekCache.size > 500) userKekCache.clear();
  userKekCache.set(cacheKey, kek);
  return kek;
}

async function encryptFileForR2(env, userId, fileId, plainBuffer, opts = {}) {
  const kek = opts.kek || (await getOrCreateUserKek(env, userId));

  // Unique 256-bit DEK per file
  const rawDek = crypto.getRandomValues(new Uint8Array(32));
  const dekKey = await crypto.subtle.importKey(
    "raw",
    rawDek,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"]
  );

  const fileIv = crypto.getRandomValues(new Uint8Array(12));
  const dekIv = crypto.getRandomValues(new Uint8Array(12));
  const aad = enc.encode(`${userId}:${fileId}`);

  const [ciphertext, wrappedDek, digest] = await Promise.all([
    crypto.subtle.encrypt({ name: "AES-GCM", iv: fileIv, additionalData: aad }, dekKey, plainBuffer),
    crypto.subtle.encrypt({ name: "AES-GCM", iv: dekIv, additionalData: aad }, kek, rawDek),
    opts.skipDigest ? Promise.resolve(null) : crypto.subtle.digest("SHA-256", plainBuffer),
  ]);

  return {
    ciphertext,
    wrappedDek: toB64Url(wrappedDek),
    dekIv: toB64Url(dekIv),
    fileIv: toB64Url(fileIv),
    sha256Plain: digest ? toHex(digest) : "",
  };
}

async function wrapRawDekForUser(env, userId, fileId, rawDekBytes, kek) {
  const userKek = kek || (await getOrCreateUserKek(env, userId));
  const dekIv = crypto.getRandomValues(new Uint8Array(12));
  const aad = enc.encode(`${userId}:${fileId}`);
  const wrapped = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: dekIv, additionalData: aad },
    userKek,
    rawDekBytes
  );
  return {
    wrappedDek: toB64Url(wrapped),
    dekIv: toB64Url(dekIv),
  };
}

async function hmacSha256Bytes(keyBytes, msg) {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, typeof msg === "string" ? enc.encode(msg) : msg);
  return new Uint8Array(sig);
}

function isDirectR2Configured(env) {
  return Boolean(
    env.R2_ACCESS_KEY_ID &&
    env.R2_SECRET_ACCESS_KEY &&
    (env.R2_ACCOUNT_ID || env.R2_S3_ENDPOINT)
  );
}

async function createR2PresignedPutUrl(env, objectKey, expiresSec = 900) {
  const accessKeyId = String(env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(env.R2_SECRET_ACCESS_KEY || "").trim();
  const bucketName = String(env.R2_BUCKET_NAME || "spac2file").trim();
  let host = "";
  if (env.R2_S3_ENDPOINT) {
    host = String(env.R2_S3_ENDPOINT).replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  } else {
    host = `${String(env.R2_ACCOUNT_ID || "").trim()}.r2.cloudflarestorage.com`;
  }

  const now = new Date();
  const pad2 = (n) => String(n).padStart(2, "0");
  const dateStamp = `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}`;
  const amzDate = `${dateStamp}T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;

  const encodedPath = `/${bucketName}/${objectKey.split("/").map((s) => encodeURIComponent(s)).join("/")}`;
  const queryParams = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expiresSec)],
    ["X-Amz-SignedHeaders", "host"],
  ];
  const canonicalQuery = queryParams
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

  const canonicalRequest = [
    "PUT",
    encodedPath,
    canonicalQuery,
    `host:${host}`,
    "",
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const reqDigest = await crypto.subtle.digest("SHA-256", enc.encode(canonicalRequest));
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    toHex(reqDigest),
  ].join("\n");

  const kDate = await hmacSha256Bytes(enc.encode(`AWS4${secretAccessKey}`), dateStamp);
  const kRegion = await hmacSha256Bytes(kDate, "auto");
  const kService = await hmacSha256Bytes(kRegion, "s3");
  const kSigning = await hmacSha256Bytes(kService, "aws4_request");
  const sigBytes = await hmacSha256Bytes(kSigning, stringToSign);
  const signature = toHex(sigBytes);

  return `https://${host}${encodedPath}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

async function decryptFileFromR2(env, fileRow) {
  const obj = await env.FILE_BUCKET.get(fileRow.r2_key);
  if (!obj) return null;

  const kek = await getOrCreateUserKek(env, fileRow.user_id);
  const aad = enc.encode(`${fileRow.user_id}:${fileRow.id}`);

  const rawDek = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64Url(fileRow.dek_iv), additionalData: aad },
    kek,
    fromB64Url(fileRow.wrapped_dek)
  );

  const dekKey = await crypto.subtle.importKey(
    "raw",
    rawDek,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );

  const cipherBuffer = await obj.arrayBuffer();
  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64Url(fileRow.file_iv), additionalData: aad },
    dekKey,
    cipherBuffer
  );
}

async function serveThumbnailResponse(request, env, fileRow) {
  if (!fileRow.thumb_r2_key || !fileRow.thumb_wrapped_dek || !fileRow.thumb_dek_iv || !fileRow.thumb_iv) {
    return new Response(null, { status: 204, headers: getCorsHeaders(request) });
  }
  const obj = await env.FILE_BUCKET.get(fileRow.thumb_r2_key);
  if (!obj) return new Response(null, { status: 204, headers: getCorsHeaders(request) });

  const kek = await getOrCreateUserKek(env, fileRow.user_id);
  const aad = enc.encode(`${fileRow.user_id}:${fileRow.id}:thumb`);
  const dekRaw = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64Url(fileRow.thumb_dek_iv), additionalData: aad },
    kek,
    fromB64Url(fileRow.thumb_wrapped_dek)
  );
  const dekKey = await crypto.subtle.importKey("raw", dekRaw, { name: "AES-GCM" }, false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64Url(fileRow.thumb_iv), additionalData: aad },
    dekKey,
    await obj.arrayBuffer()
  );

  const headers = getCorsHeaders(request);
  headers.set("Content-Type", "image/webp");
  headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
  headers.set("X-Robots-Tag", "noindex, nofollow");
  headers.set("Cache-Control", "private, max-age=86400");
  return new Response(plain, { status: 200, headers });
}

/* -------------------- Notifications & Helpers -------------------- */
async function addNotification(env, userId, title, message, type = "info") {
  try {
    await env.DB.prepare(
      "INSERT INTO file_notifications (id, user_id, title, message, type) VALUES (?, ?, ?, ?, ?)"
    )
      .bind(crypto.randomUUID(), userId, title, message, type)
      .run();
  } catch {}
}

async function setFolderTrashedRecursive(env, userId, folderId, isTrashed) {
  const val = isTrashed ? 1 : 0;
  const children = await env.DB.prepare(
    "SELECT id FROM file_folders WHERE user_id = ? AND parent_id = ?"
  )
    .bind(userId, folderId)
    .all();
  for (const ch of children.results || []) {
    await setFolderTrashedRecursive(env, userId, ch.id, val);
  }
  await env.DB.prepare(
    "UPDATE file_items SET is_trashed = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE user_id = ? AND folder_id = ?"
  )
    .bind(val, userId, folderId)
    .run();
  await env.DB.prepare(
    "UPDATE file_folders SET is_trashed = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE user_id = ? AND id = ?"
  )
    .bind(val, userId, folderId)
    .run();
}

function sanitizeName(name, fallback = "Untitled") {
  const cleaned = String(name || "")
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
    .trim();
  return cleaned || fallback;
}

async function getBreadcrumbs(env, userId, folderId) {
  const crumbs = [];
  let cur = folderId || null;
  let guard = 0;
  while (cur && guard < 25) {
    const f = await env.DB.prepare(
      "SELECT id, parent_id, name FROM file_folders WHERE id = ? AND user_id = ?"
    )
      .bind(cur, userId)
      .first();
    if (!f) break;
    crumbs.unshift({ id: f.id, name: f.name });
    cur = f.parent_id;
    guard++;
  }
  return crumbs;
}

async function isFolderDescendant(env, userId, rootFolderId, targetFolderId) {
  if (!targetFolderId) return false;
  if (rootFolderId === targetFolderId) return true;
  let cur = targetFolderId;
  let guard = 0;
  while (cur && guard < 30) {
    if (cur === rootFolderId) return true;
    const row = await env.DB.prepare(
      "SELECT parent_id FROM file_folders WHERE id = ? AND user_id = ? AND is_trashed = 0"
    )
      .bind(cur, userId)
      .first();
    if (!row) return false;
    cur = row.parent_id;
    guard++;
  }
  return false;
}

async function deleteR2KeysInBatches(env, keys) {
  const valid = Array.from(new Set((keys || []).filter(Boolean)));
  if (!valid.length) return;
  const chunks = [];
  for (let i = 0; i < valid.length; i += 1000) {
    chunks.push(valid.slice(i, i + 1000));
  }
  const concurrency = 4;
  for (let i = 0; i < chunks.length; i += concurrency) {
    await Promise.all(
      chunks.slice(i, i + concurrency).map(async (chunk) => {
        try {
          await env.FILE_BUCKET.delete(chunk);
        } catch {
          await enqueueR2Deletes(env, chunk).catch(() => {});
        }
      })
    );
  }
}

async function enqueueR2Deletes(env, keys) {
  const valid = Array.from(new Set((keys || []).filter(Boolean)));
  for (let i = 0; i < valid.length; i += 80) {
    const chunk = valid.slice(i, i + 80);
    const placeholders = chunk.map(() => "(?)").join(",");
    await env.DB.prepare(`INSERT OR IGNORE INTO r2_delete_queue (r2_key) VALUES ${placeholders}`)
      .bind(...chunk)
      .run();
  }
}

async function drainR2DeleteQueue(env, limit = 3000) {
  const rows = await env.DB.prepare(
    "SELECT r2_key FROM r2_delete_queue ORDER BY created_at ASC LIMIT ?"
  )
    .bind(limit)
    .all();
  const keys = (rows.results || []).map((r) => r.r2_key).filter(Boolean);
  if (!keys.length) return 0;

  let deletedCount = 0;
  for (let i = 0; i < keys.length; i += 1000) {
    const chunk = keys.slice(i, i + 1000);
    try {
      await env.FILE_BUCKET.delete(chunk);
      for (let j = 0; j < chunk.length; j += 80) {
        const sub = chunk.slice(j, j + 80);
        const placeholders = sub.map(() => "?").join(",");
        await env.DB.prepare(`DELETE FROM r2_delete_queue WHERE r2_key IN (${placeholders})`)
          .bind(...sub)
          .run();
      }
      deletedCount += chunk.length;
    } catch {
      // Leave failed chunk in r2_delete_queue so it is retried automatically
    }
  }
  return deletedCount;
}

async function deleteFolderRecursive(env, userId, folderId) {
  const subFolders = await env.DB.prepare(
    "SELECT id FROM file_folders WHERE user_id = ? AND parent_id = ?"
  )
    .bind(userId, folderId)
    .all();

  for (const sub of subFolders.results || []) {
    await deleteFolderRecursive(env, userId, sub.id);
  }

  const files = await env.DB.prepare(
    "SELECT r2_key, thumb_r2_key FROM file_items WHERE user_id = ? AND folder_id = ?"
  )
    .bind(userId, folderId)
    .all();

  const fileRows = files.results || [];
  const keys = fileRows.flatMap((f) => [f.r2_key, f.thumb_r2_key]).filter(Boolean);
  if (keys.length) {
    await deleteR2KeysInBatches(env, keys);
  }

  await env.DB.prepare(
    "DELETE FROM file_shares WHERE user_id = ? AND target_type = 'file' AND target_id IN (SELECT id FROM file_items WHERE user_id = ? AND folder_id = ?)"
  )
    .bind(userId, userId, folderId)
    .run();

  await env.DB.prepare("DELETE FROM file_items WHERE user_id = ? AND folder_id = ?")
    .bind(userId, folderId)
    .run();
  await env.DB.prepare("DELETE FROM file_shares WHERE user_id = ? AND target_type = 'folder' AND target_id = ?")
    .bind(userId, folderId)
    .run();
  await env.DB.prepare("DELETE FROM file_folders WHERE user_id = ? AND id = ?")
    .bind(userId, folderId)
    .run();
  invalidateUserQuotaCache(userId);
}

/* -------------------- Anti-DDoS Rate Limiter & Admin Auth -------------------- */
const rateLimitMap = new Map();

function checkRateLimit(request, bucket, maxReq, windowMs) {
  const ip =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown";
  const now = Date.now();
  const key = `${bucket}:${ip}`;
  let entry = rateLimitMap.get(key);
  if (!entry || now > entry.resetAt) {
    entry = { count: 1, resetAt: now + windowMs };
    rateLimitMap.set(key, entry);
    if (rateLimitMap.size > 2000) {
      for (const [k, v] of rateLimitMap.entries()) {
        if (now > v.resetAt) rateLimitMap.delete(k);
      }
    }
    return { allowed: true, retryAfter: 0 };
  }
  entry.count += 1;
  if (entry.count > maxReq) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfter: 0 };
}

function getAdminSigningKey(env) {
  return env.ADMIN_SECRET || env.SPAC2_JWT_SECRET || env.FILE_MASTER_SECRET || env.ADMIN_PASSWORD || "111203";
}

async function signAdminToken(env) {
  const header = toB64Url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const now = Math.floor(Date.now() / 1000);
  const payload = toB64Url(enc.encode(JSON.stringify({ role: "admin", iat: now, exp: now + 14400 })));
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getAdminSigningKey(env)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${header}.${payload}`));
  return `${header}.${payload}.${toB64Url(sig)}`;
}

async function verifyAdminToken(request, env) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return false;
  const token = auth.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const [hB64, pB64, sB64] = parts;
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(getAdminSigningKey(env)),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${hB64}.${pB64}`));
    if (!timingSafeEqualStr(toB64Url(sig), sB64)) return false;
    const payload = JSON.parse(dec.decode(fromB64Url(pB64)));
    const now = Math.floor(Date.now() / 1000);
    return payload.role === "admin" && (!payload.exp || now <= payload.exp);
  } catch {
    return false;
  }
}

/* -------------------- Main Router -------------------- */
export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: getCorsHeaders(request) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();

    try {
      if (path === "/api/health" || path === "/") {
        return jsonRes(request, {
          ok: true,
          service: "spac2-file-worker",
          encryption: "AES-256-GCM + HKDF-SHA256",
          shareTtlSeconds: Number(env.SHARE_TTL_SECONDS || DEFAULT_SHARE_TTL_SEC),
        });
      }

      await ensureSchema(env);

      // ---- Admin Management Routes (Anti-DDoS Rate-Limited) ----
      if (path === "/api/admin/login" && method === "POST") {
        const rl = checkRateLimit(request, "admin_login", 5, 60_000);
        if (!rl.allowed) {
          return jsonRes(
            request,
            { ok: false, error: `Too many login attempts. Try again in ${rl.retryAfter}s.` },
            429,
            { "Retry-After": rl.retryAfter }
          );
        }
        const body = await request.json().catch(() => ({}));
        const expected = String(env.ADMIN_PASSWORD || "111203");
        const provided = String(body.password || "");
        if (!provided || !timingSafeEqualStr(provided, expected)) {
          return errRes(request, 401, "Invalid admin password");
        }
        const token = await signAdminToken(env);
        return jsonRes(request, { ok: true, token, expiresIn: 14400 });
      }

      if (path.startsWith("/api/admin/")) {
        const rl = checkRateLimit(request, "admin_api", 30, 60_000);
        if (!rl.allowed) {
          return jsonRes(
            request,
            { ok: false, error: `Rate limit exceeded. Wait ${rl.retryAfter}s.` },
            429,
            { "Retry-After": rl.retryAfter }
          );
        }
        if (!(await verifyAdminToken(request, env))) {
          return errRes(request, 401, "Admin unauthorized");
        }

        // GET /api/admin/overview (Single aggregated query — no DDoS on page load)
        if (path === "/api/admin/overview" && method === "GET") {
          const nowSec = Math.floor(Date.now() / 1000);
          const [statsRow, folderCountRow, activeSharesRow, usersRes, recentFilesRes] = await Promise.all([
            env.DB.prepare(
              "SELECT COUNT(DISTINCT user_id) AS userCount, COUNT(*) AS fileCount, COALESCE(SUM(size_bytes), 0) AS totalBytes, COALESCE(SUM(encrypted_size_bytes), 0) AS totalEncBytes FROM file_items"
            ).first(),
            env.DB.prepare("SELECT COUNT(*) AS folderCount FROM file_folders").first(),
            env.DB.prepare("SELECT COUNT(*) AS shareCount FROM file_shares WHERE expires_at > ?").bind(nowSec).first(),
            env.DB.prepare(
              "SELECT user_id, COUNT(*) AS fileCount, COALESCE(SUM(size_bytes), 0) AS usedBytes, MAX(updated_at) AS lastActive FROM file_items GROUP BY user_id ORDER BY usedBytes DESC LIMIT 50"
            ).all(),
            env.DB.prepare(
              "SELECT id, user_id, name, mime_type, size_bytes, is_trashed, created_at FROM file_items ORDER BY created_at DESC LIMIT 30"
            ).all(),
          ]);

          return jsonRes(request, {
            ok: true,
            stats: {
              userCount: Number(statsRow?.userCount || 0),
              folderCount: Number(folderCountRow?.folderCount || 0),
              fileCount: Number(statsRow?.fileCount || 0),
              totalBytes: Number(statsRow?.totalBytes || 0),
              totalEncBytes: Number(statsRow?.totalEncBytes || 0),
              activeShares: Number(activeSharesRow?.shareCount || 0),
            },
            users: usersRes.results || [],
            recentFiles: recentFilesRes.results || [],
          });
        }

        // POST /api/admin/cleanup-shares
        if (path === "/api/admin/cleanup-shares" && method === "POST") {
          const nowSec = Math.floor(Date.now() / 1000);
          const res = await env.DB.prepare("DELETE FROM file_shares WHERE expires_at <= ?").bind(nowSec).run();
          return jsonRes(request, { ok: true, deleted: Number(res.meta?.changes || 0) });
        }

        // DELETE /api/admin/files/:id
        if (path.startsWith("/api/admin/files/") && method === "DELETE") {
          const id = decodeURIComponent(path.slice("/api/admin/files/".length));
          const existing = await env.DB.prepare("SELECT id, r2_key FROM file_items WHERE id = ?").bind(id).first();
          if (!existing) return errRes(request, 404, "File not found");
          if (existing.r2_key) await env.FILE_BUCKET.delete(existing.r2_key);
          await env.DB.prepare("DELETE FROM file_shares WHERE target_type = 'file' AND target_id = ?").bind(id).run();
          await env.DB.prepare("DELETE FROM file_items WHERE id = ?").bind(id).run();
          return jsonRes(request, { ok: true });
        }

        // DELETE /api/admin/users/:userId
        if (path.startsWith("/api/admin/users/") && method === "DELETE") {
          const targetUid = Number(decodeURIComponent(path.slice("/api/admin/users/".length)));
          if (!targetUid) return errRes(request, 400, "Invalid userId");
          const files = await env.DB.prepare("SELECT r2_key FROM file_items WHERE user_id = ?").bind(targetUid).all();
          const keys = (files.results || []).map((f) => f.r2_key).filter(Boolean);
          if (keys.length) await deleteR2KeysInBatches(env, keys);
          await env.DB.prepare("DELETE FROM file_shares WHERE user_id = ?").bind(targetUid).run();
          await env.DB.prepare("DELETE FROM file_items WHERE user_id = ?").bind(targetUid).run();
          await env.DB.prepare("DELETE FROM file_folders WHERE user_id = ?").bind(targetUid).run();
          await env.DB.prepare("DELETE FROM file_notifications WHERE user_id = ?").bind(targetUid).run();
          return jsonRes(request, { ok: true });
        }

        return errRes(request, 404, "Admin route not found");
      }

      // ---- Public Share Endpoints (no login required, strictly 3h expiry) ----
      if (path.startsWith("/api/shares/") && method === "GET") {
        const rest = path.slice("/api/shares/".length);
        const isDownload = rest.endsWith("/download");
        const token = decodeURIComponent(isDownload ? rest.slice(0, -"/download".length) : rest);
        if (!token) return errRes(request, 400, "Missing share token");

        const nowSec = Math.floor(Date.now() / 1000);
        const share = await env.DB.prepare("SELECT * FROM file_shares WHERE token = ?")
          .bind(token)
          .first();

        if (!share) return errRes(request, 404, "Share link not found");
        if (nowSec >= Number(share.expires_at)) {
          await env.DB.prepare("DELETE FROM file_shares WHERE token = ?").bind(token).run();
          return errRes(request, 410, "Share link has expired (3-hour limit)");
        }

        if (!isDownload) {
          if (share.target_type === "file") {
            const file = await env.DB.prepare(
              "SELECT id, name, mime_type, size_bytes, created_at FROM file_items WHERE id = ? AND user_id = ? AND is_trashed = 0"
            )
              .bind(share.target_id, share.user_id)
              .first();
            if (!file) return errRes(request, 404, "Shared file no longer exists");
            return jsonRes(request, {
              ok: true,
              targetType: "file",
              expiresAt: share.expires_at,
              remainingSeconds: Number(share.expires_at) - nowSec,
              file,
            });
          } else {
            const folder = await env.DB.prepare(
              "SELECT id, name, color, created_at FROM file_folders WHERE id = ? AND user_id = ? AND is_trashed = 0"
            )
              .bind(share.target_id, share.user_id)
              .first();
            if (!folder) return errRes(request, 404, "Shared folder no longer exists");

            const subFolderId = url.searchParams.get("folderId") || share.target_id;
            const allowed = await isFolderDescendant(env, share.user_id, share.target_id, subFolderId);
            if (!allowed) return errRes(request, 403, "Folder outside share scope");

            const folders = await env.DB.prepare(
              "SELECT id, name, color, created_at FROM file_folders WHERE user_id = ? AND parent_id = ? AND is_trashed = 0 ORDER BY name ASC"
            )
              .bind(share.user_id, subFolderId)
              .all();
            const files = await env.DB.prepare(
              "SELECT id, name, mime_type, size_bytes, created_at FROM file_items WHERE user_id = ? AND folder_id = ? AND is_trashed = 0 ORDER BY name ASC"
            )
              .bind(share.user_id, subFolderId)
              .all();

            const crumbs = [];
            let cur = subFolderId;
            let guard = 0;
            while (cur && guard < 25) {
              const cf = await env.DB.prepare(
                "SELECT id, parent_id, name FROM file_folders WHERE id = ? AND user_id = ? AND is_trashed = 0"
              )
                .bind(cur, share.user_id)
                .first();
              if (!cf) break;
              crumbs.unshift({ id: cf.id, name: cf.name });
              if (cf.id === share.target_id) break;
              cur = cf.parent_id;
              guard++;
            }

            return jsonRes(request, {
              ok: true,
              targetType: "folder",
              rootFolder: folder,
              currentFolderId: subFolderId,
              breadcrumbs: crumbs,
              expiresAt: share.expires_at,
              remainingSeconds: Number(share.expires_at) - nowSec,
              folders: folders.results || [],
              files: files.results || [],
            });
          }
        } else {
          let fileRow = null;
          if (share.target_type === "file") {
            fileRow = await env.DB.prepare(
              "SELECT * FROM file_items WHERE id = ? AND user_id = ? AND is_trashed = 0"
            )
              .bind(share.target_id, share.user_id)
              .first();
          } else {
            const reqFileId = url.searchParams.get("fileId");
            if (!reqFileId) return errRes(request, 400, "Missing fileId");
            const candidate = await env.DB.prepare(
              "SELECT * FROM file_items WHERE id = ? AND user_id = ? AND is_trashed = 0"
            )
              .bind(reqFileId, share.user_id)
              .first();
            if (candidate && (await isFolderDescendant(env, share.user_id, share.target_id, candidate.folder_id))) {
              fileRow = candidate;
            }
          }

          if (!fileRow) return errRes(request, 404, "Shared file not found");
          if (url.searchParams.get("thumb") === "1") {
            return serveThumbnailResponse(request, env, fileRow);
          }
          const plain = await decryptFileFromR2(env, fileRow);
          if (!plain) return errRes(request, 404, "Encrypted object missing in R2");

          return safeDownloadResponse(request, plain, fileRow, false);
        }
      }

      // POST /api/shares/:token/save (Add shared file/folder to authenticated user's My Drive)
      if (path.startsWith("/api/shares/") && path.endsWith("/save") && method === "POST") {
        const recipient = await authenticateUser(request, env, url);
        if (!recipient) return errRes(request, 401, "Please sign in with Spac2 to save to My Drive");
        const recipientUid = recipient.user_id;

        const token = decodeURIComponent(path.slice("/api/shares/".length, -"/save".length));
        const nowSec = Math.floor(Date.now() / 1000);
        const share = await env.DB.prepare("SELECT * FROM file_shares WHERE token = ?").bind(token).first();
        if (!share) return errRes(request, 404, "Share link not found");
        if (nowSec >= Number(share.expires_at)) {
          await env.DB.prepare("DELETE FROM file_shares WHERE token = ?").bind(token).run();
          return errRes(request, 410, "Share link has expired");
        }

        const body = await request.json().catch(() => ({}));
        const itemType = body.itemType === "folder" ? "folder" : (body.itemType === "file" ? "file" : share.target_type);
        const itemId = body.itemId ? String(body.itemId) : share.target_id;

        const quotaBytes = Number(env.FREE_QUOTA_BYTES || DEFAULT_FREE_QUOTA_BYTES);
        const usageRow = await env.DB.prepare(
          "SELECT COALESCE(SUM(size_bytes), 0) AS usedBytes FROM file_items WHERE user_id = ?"
        )
          .bind(recipientUid)
          .first();
        let currentUsed = Number(usageRow?.usedBytes || 0);

        const copySharedFileToUser = async (srcFile, destFolderId) => {
          if (currentUsed + Number(srcFile.size_bytes || 0) > quotaBytes) {
            throw new Error("Storage quota exceeded (1 GB free limit).");
          }
          const plain = await decryptFileFromR2(env, srcFile);
          if (!plain) throw new Error("Shared file data missing");
          const newId = crypto.randomUUID();
          const encRes = await encryptFileForR2(env, recipientUid, newId, plain);
          const r2Key = `vault/${recipientUid}/${newId}.enc`;
          await env.FILE_BUCKET.put(r2Key, encRes.ciphertext, {
            httpMetadata: { contentType: "application/octet-stream" },
            customMetadata: { encrypted: "aes-256-gcm", userId: String(recipientUid) },
          });
          await env.DB.prepare(
            `INSERT INTO file_items (
              id, user_id, folder_id, name, mime_type, size_bytes, encrypted_size_bytes,
              r2_key, wrapped_dek, dek_iv, file_iv, sha256_plain
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              newId,
              recipientUid,
              destFolderId,
              srcFile.name,
              srcFile.mime_type,
              srcFile.size_bytes,
              encRes.ciphertext.byteLength,
              r2Key,
              encRes.wrappedDek,
              encRes.dekIv,
              encRes.fileIv,
              encRes.sha256Plain
            )
            .run();
          currentUsed += Number(srcFile.size_bytes || 0);
        };

        const copySharedFolderRecursive = async (srcFolderId, destParentId) => {
          const srcFolder = await env.DB.prepare(
            "SELECT id, name, color FROM file_folders WHERE id = ? AND user_id = ? AND is_trashed = 0"
          )
            .bind(srcFolderId, share.user_id)
            .first();
          if (!srcFolder) return;

          const newFolderId = crypto.randomUUID();
          await env.DB.prepare(
            "INSERT INTO file_folders (id, user_id, parent_id, name, color) VALUES (?, ?, ?, ?, ?)"
          )
            .bind(newFolderId, recipientUid, destParentId, srcFolder.name, srcFolder.color || "orange")
            .run();

          const filesRes = await env.DB.prepare(
            "SELECT * FROM file_items WHERE user_id = ? AND folder_id = ? AND is_trashed = 0"
          )
            .bind(share.user_id, srcFolderId)
            .all();
          for (const f of filesRes.results || []) {
            await copySharedFileToUser(f, newFolderId);
          }

          const subRes = await env.DB.prepare(
            "SELECT id FROM file_folders WHERE user_id = ? AND parent_id = ? AND is_trashed = 0"
          )
            .bind(share.user_id, srcFolderId)
            .all();
          for (const sub of subRes.results || []) {
            await copySharedFolderRecursive(sub.id, newFolderId);
          }
        };

        if (itemType === "file") {
          const srcFile = await env.DB.prepare(
            "SELECT * FROM file_items WHERE id = ? AND user_id = ? AND is_trashed = 0"
          )
            .bind(itemId, share.user_id)
            .first();
          if (!srcFile) return errRes(request, 404, "Shared file not found");
          if (share.target_type === "file" && srcFile.id !== share.target_id) {
            return errRes(request, 403, "Outside share scope");
          }
          if (share.target_type === "folder" && !(await isFolderDescendant(env, share.user_id, share.target_id, srcFile.folder_id))) {
            return errRes(request, 403, "Outside share scope");
          }
          await copySharedFileToUser(srcFile, null);
        } else {
          if (share.target_type !== "folder" || !(await isFolderDescendant(env, share.user_id, share.target_id, itemId))) {
            return errRes(request, 403, "Outside share scope");
          }
          await copySharedFolderRecursive(itemId, null);
        }

        await addNotification(env, recipientUid, "Saved to My Drive", "Added shared item to your My Drive.", "success");
        return jsonRes(request, { ok: true });
      }

      // ---- Protected User Routes ----
      const user = await authenticateUser(request, env, url);
      if (!user) return errRes(request, 401, "Unauthorized: Please sign in with Spac2");
      const uid = user.user_id;

      // GET /api/me
      if (path === "/api/me" && method === "GET") {
        let profileUser = user;
        if (!profileUser.avatar) {
          const token = extractToken(request, url);
          const remote = token ? await fetchAuthServerProfile(env, token) : null;
          if (remote) {
            profileUser = {
              ...profileUser,
              username: profileUser.username || remote.username,
              email: profileUser.email || remote.email,
              avatar: remote.avatar || "",
              name: profileUser.name || remote.name || "",
            };
          }
        }

        const [usage, photoUsage, unread] = await Promise.all([
          env.DB.prepare(
            `SELECT
              COALESCE(SUM(CASE WHEN is_trashed = 0 THEN size_bytes ELSE 0 END), 0) AS usedBytes,
              COALESCE(SUM(CASE WHEN is_trashed = 1 THEN size_bytes ELSE 0 END), 0) AS trashedBytes,
              COALESCE(SUM(CASE WHEN is_trashed = 0 THEN 1 ELSE 0 END), 0) AS fileCount,
              COALESCE(SUM(CASE WHEN is_trashed = 1 THEN 1 ELSE 0 END), 0) AS trashedCount
             FROM file_items WHERE user_id = ?`
          ).bind(uid).first(),
          env.PHOTOS_DB
            ? env.PHOTOS_DB.prepare("SELECT COALESCE(SUM(size_bytes), 0) AS photoBytes FROM photo_items WHERE user_id = ?").bind(uid).first().catch(() => null)
            : Promise.resolve(null),
          env.DB.prepare("SELECT COUNT(*) AS cnt FROM file_notifications WHERE user_id = ? AND is_read = 0").bind(uid).first(),
        ]);

        const quotaBytes = Number(env.FREE_QUOTA_BYTES || DEFAULT_FREE_QUOTA_BYTES);
        const activeBytes = Number(usage?.usedBytes || 0);
        const trashedBytes = Number(usage?.trashedBytes || 0);
        const photoBytes = Number(photoUsage?.photoBytes || 0);
        const totalBytes = activeBytes + trashedBytes + photoBytes;
        return jsonRes(request, {
          ok: true,
          user: profileUser,
          storage: {
            usedBytes: totalBytes,
            fileBytes: activeBytes + trashedBytes,
            photoBytes,
            trashedBytes,
            totalBytes,
            quotaBytes,
            fileCount: Number(usage?.fileCount || 0),
            trashedCount: Number(usage?.trashedCount || 0),
            sharedEcosystemQuota: Boolean(env.PHOTOS_DB),
          },
          unreadNotifications: Number(unread?.cnt || 0),
        });
      }

      // GET /api/items
      if (path === "/api/items" && method === "GET") {
        if (ctx && typeof ctx.waitUntil === "function") {
          ctx.waitUntil(drainR2DeleteQueue(env, 1000).catch(() => {}));
        }
        const view = url.searchParams.get("view") || "all";
        const folderId = url.searchParams.get("folderId") || null;
        const q = (url.searchParams.get("q") || "").trim().toLowerCase();

        let folders = [];
        let files = [];

        if (q) {
          const like = `%${q}%`;
          const fRes = await env.DB.prepare(
            "SELECT id, parent_id, name, color, is_trashed, created_at, updated_at FROM file_folders WHERE user_id = ? AND is_trashed = 0 AND LOWER(name) LIKE ? ORDER BY name ASC"
          )
            .bind(uid, like)
            .all();
          const iRes = await env.DB.prepare(
            "SELECT id, folder_id, name, mime_type, size_bytes, sha256_plain, is_starred, is_trashed, created_at, updated_at FROM file_items WHERE user_id = ? AND is_trashed = 0 AND LOWER(name) LIKE ? ORDER BY updated_at DESC"
          )
            .bind(uid, like)
            .all();
          folders = fRes.results || [];
          files = iRes.results || [];
        } else if (view === "starred") {
          const iRes = await env.DB.prepare(
            "SELECT id, folder_id, name, mime_type, size_bytes, sha256_plain, is_starred, is_trashed, created_at, updated_at FROM file_items WHERE user_id = ? AND is_starred = 1 AND is_trashed = 0 ORDER BY updated_at DESC"
          )
            .bind(uid)
            .all();
          files = iRes.results || [];
        } else if (view === "recent") {
          const iRes = await env.DB.prepare(
            "SELECT id, folder_id, name, mime_type, size_bytes, sha256_plain, is_starred, is_trashed, created_at, updated_at FROM file_items WHERE user_id = ? AND is_trashed = 0 ORDER BY updated_at DESC LIMIT 50"
          )
            .bind(uid)
            .all();
          files = iRes.results || [];
        } else if (view === "trash") {
          const fRes = await env.DB.prepare(
            "SELECT id, parent_id, name, color, is_trashed, created_at, updated_at FROM file_folders WHERE user_id = ? AND is_trashed = 1 ORDER BY updated_at DESC"
          )
            .bind(uid)
            .all();
          const iRes = await env.DB.prepare(
            "SELECT id, folder_id, name, mime_type, size_bytes, sha256_plain, is_starred, is_trashed, created_at, updated_at FROM file_items WHERE user_id = ? AND is_trashed = 1 ORDER BY updated_at DESC"
          )
            .bind(uid)
            .all();
          folders = fRes.results || [];
          files = iRes.results || [];
        } else {
          const fRes = folderId
            ? await env.DB.prepare(
                "SELECT id, parent_id, name, color, is_trashed, created_at, updated_at FROM file_folders WHERE user_id = ? AND parent_id = ? AND is_trashed = 0 ORDER BY name ASC"
              )
                .bind(uid, folderId)
                .all()
            : await env.DB.prepare(
                "SELECT id, parent_id, name, color, is_trashed, created_at, updated_at FROM file_folders WHERE user_id = ? AND parent_id IS NULL AND is_trashed = 0 ORDER BY name ASC"
              )
                .bind(uid)
                .all();

          const iRes = folderId
            ? await env.DB.prepare(
                "SELECT id, folder_id, name, mime_type, size_bytes, sha256_plain, is_starred, is_trashed, created_at, updated_at FROM file_items WHERE user_id = ? AND folder_id = ? AND is_trashed = 0 ORDER BY name ASC"
              )
                .bind(uid, folderId)
                .all()
            : await env.DB.prepare(
                "SELECT id, folder_id, name, mime_type, size_bytes, sha256_plain, is_starred, is_trashed, created_at, updated_at FROM file_items WHERE user_id = ? AND folder_id IS NULL AND is_trashed = 0 ORDER BY name ASC"
              )
                .bind(uid)
                .all();

          folders = fRes.results || [];
          files = iRes.results || [];
        }

        const breadcrumbs = view === "all" && !q ? await getBreadcrumbs(env, uid, folderId) : [];
        return jsonRes(request, { ok: true, folders, files, breadcrumbs });
      }

      // POST /api/folders
      if (path === "/api/folders" && method === "POST") {
        const body = await request.json().catch(() => ({}));
        const name = sanitizeName(body.name, "New Folder");
        const parentId = body.parentId || null;
        const color = sanitizeFolderColor(body.color, "orange");
        const id = crypto.randomUUID();

        await env.DB.prepare(
          "INSERT INTO file_folders (id, user_id, parent_id, name, color) VALUES (?, ?, ?, ?, ?)"
        )
          .bind(id, uid, parentId, name, color)
          .run();

        return jsonRes(request, { ok: true, folder: { id, parent_id: parentId, name, color } }, 201);
      }

      // PATCH /api/folders/:id
      if (path.startsWith("/api/folders/") && method === "PATCH") {
        const id = decodeURIComponent(path.slice("/api/folders/".length));
        const body = await request.json().catch(() => ({}));
        const existing = await env.DB.prepare("SELECT * FROM file_folders WHERE id = ? AND user_id = ?")
          .bind(id, uid)
          .first();
        if (!existing) return errRes(request, 404, "Folder not found");

        const name = body.name !== undefined ? sanitizeName(body.name, existing.name) : existing.name;
        const isTrashed = body.isTrashed !== undefined ? (body.isTrashed ? 1 : 0) : existing.is_trashed;
        const parentId = body.parentId !== undefined ? body.parentId : existing.parent_id;
        const color = body.color !== undefined
          ? sanitizeFolderColor(body.color, existing.color || "orange")
          : (existing.color || "orange");

        if (parentId !== undefined && parentId !== null) {
          if (parentId === id) return errRes(request, 400, "Cannot move a folder into itself");
          if (await isFolderDescendant(env, uid, id, parentId)) {
            return errRes(request, 400, "Cannot move a folder into its own subfolder");
          }
        }

        await env.DB.prepare(
          "UPDATE file_folders SET name = ?, is_trashed = ?, parent_id = ?, color = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND user_id = ?"
        )
          .bind(name, isTrashed, parentId, color, id, uid)
          .run();

        if (body.isTrashed !== undefined) {
          await setFolderTrashedRecursive(env, uid, id, isTrashed);
        }

        return jsonRes(request, { ok: true });
      }

      // DELETE /api/folders/:id
      if (path.startsWith("/api/folders/") && method === "DELETE") {
        const id = decodeURIComponent(path.slice("/api/folders/".length));
        const existing = await env.DB.prepare("SELECT id, name FROM file_folders WHERE id = ? AND user_id = ?")
          .bind(id, uid)
          .first();
        if (!existing) return errRes(request, 404, "Folder not found");

        await deleteFolderRecursive(env, uid, id);
        await addNotification(env, uid, "Folder Deleted", `Permanently deleted "${existing.name}"`, "warn");
        return jsonRes(request, { ok: true });
      }

      // POST /api/files/presign (Issue Direct-to-R2 Presigned PUT URL for client-side encrypted upload)
      if (path === "/api/files/presign" && method === "POST") {
        const body = await request.json().catch(() => ({}));
        const sizeBytes = Number(body.sizeBytes || 0);
        const maxBytes = Number(env.MAX_FILE_SIZE_BYTES || DEFAULT_MAX_FILE_BYTES);
        const quotaBytes = Number(env.FREE_QUOTA_BYTES || DEFAULT_FREE_QUOTA_BYTES);

        if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
          return errRes(request, 400, "Invalid file size");
        }
        if (sizeBytes > maxBytes) {
          return errRes(request, 413, `File exceeds ${Math.round(maxBytes / 1048576)}MB limit`);
        }

        const usedBytes = await getUserUsedBytes(env, uid);
        if (usedBytes + sizeBytes > quotaBytes) {
          return errRes(
            request,
            413,
            "Storage quota exceeded (1 GB free limit). Upgrade your plan at spac2.com/acc."
          );
        }

        if (!isDirectR2Configured(env)) {
          return jsonRes(request, { ok: true, mode: "proxy" });
        }

        const fileId = crypto.randomUUID();
        const r2Key = `vault/${uid}/${fileId}.enc`;
        const uploadUrl = await createR2PresignedPutUrl(env, r2Key, 900);
        return jsonRes(request, {
          ok: true,
          mode: "direct",
          userId: uid,
          fileId,
          r2Key,
          uploadUrl,
        });
      }

      // POST /api/files/commit (Finalize Direct-to-R2 client-encrypted upload in D1)
      if (path === "/api/files/commit" && method === "POST") {
        const body = await request.json().catch(() => ({}));
        const fileId = String(body.fileId || "").trim();
        const r2Key = String(body.r2Key || "").trim();
        const expectedKey = `vault/${uid}/${fileId}.enc`;
        if (!fileId || r2Key !== expectedKey) {
          return errRes(request, 400, "Invalid fileId or r2Key");
        }

        const sizeBytes = Number(body.sizeBytes || 0);
        const maxBytes = Number(env.MAX_FILE_SIZE_BYTES || DEFAULT_MAX_FILE_BYTES);
        const quotaBytes = Number(env.FREE_QUOTA_BYTES || DEFAULT_FREE_QUOTA_BYTES);
        if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > maxBytes) {
          return errRes(request, 400, "Invalid sizeBytes");
        }

        const rawDekB64 = String(body.rawDekB64 || "");
        const fileIv = String(body.fileIv || "");
        if (!rawDekB64 || !fileIv) {
          return errRes(request, 400, "Missing encryption metadata");
        }

        const [headObj, kek, usedBytes] = await Promise.all([
          env.FILE_BUCKET.head(r2Key),
          getOrCreateUserKek(env, uid),
          getUserUsedBytes(env, uid),
        ]);
        if (!headObj) {
          return errRes(request, 400, "Encrypted object not found in R2");
        }
        if (usedBytes + sizeBytes > quotaBytes) {
          await deleteR2KeysInBatches(env, [r2Key]).catch(() => {});
          return errRes(
            request,
            413,
            "Storage quota exceeded (1 GB free limit). Upgrade your plan at spac2.com/acc."
          );
        }

        const rawDekBytes = fromB64Url(rawDekB64);
        if (rawDekBytes.byteLength !== 32) {
          return errRes(request, 400, "Invalid DEK length");
        }

        const wrapped = await wrapRawDekForUser(env, uid, fileId, rawDekBytes, kek);
        const safeName = sanitizeName(body.name, "file");
        const mimeType = String(body.mimeType || "application/octet-stream").slice(0, 180);
        const folderId = body.folderId ? String(body.folderId) : null;
        const sha256Plain = String(body.sha256Plain || "").slice(0, 64);
        const encSizeBytes = Number(headObj.size || body.encryptedSizeBytes || sizeBytes);

        try {
          await env.DB.prepare(
            `INSERT INTO file_items (
              id, user_id, folder_id, name, mime_type, size_bytes, encrypted_size_bytes,
              r2_key, wrapped_dek, dek_iv, file_iv, sha256_plain
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              fileId,
              uid,
              folderId,
              safeName,
              mimeType,
              sizeBytes,
              encSizeBytes,
              r2Key,
              wrapped.wrappedDek,
              wrapped.dekIv,
              fileIv,
              sha256Plain
            )
            .run();
        } catch (dbErr) {
          await deleteR2KeysInBatches(env, [r2Key]).catch(() => {});
          throw dbErr;
        }
        adjustUserQuotaCache(uid, sizeBytes);

        return jsonRes(
          request,
          {
            ok: true,
            file: {
              id: fileId,
              folder_id: folderId,
              name: safeName,
              mime_type: mimeType,
              size_bytes: sizeBytes,
              sha256_plain: sha256Plain,
            },
          },
          201
        );
      }

      // POST /api/files/upload (Fast raw binary or Multipart -> Parallel AES-256-GCM Encrypt -> R2 + D1)
      if (path === "/api/files/upload" && method === "POST") {
        const reqContentType = (request.headers.get("Content-Type") || "").toLowerCase();
        const maxBytes = Number(env.MAX_FILE_SIZE_BYTES || DEFAULT_MAX_FILE_BYTES);
        const quotaBytes = Number(env.FREE_QUOTA_BYTES || DEFAULT_FREE_QUOTA_BYTES);

        let plainBuffer = null;
        let safeName = "file";
        let mimeType = "application/octet-stream";
        let folderId = null;
        let thumbBuf = null;
        let kek = null;
        let usedBytes = 0;

        if (!reqContentType.includes("multipart/form-data")) {
          const rawName = request.headers.get("X-File-Name") || "file";
          let decodedName = rawName;
          try { decodedName = decodeURIComponent(rawName); } catch {}
          safeName = sanitizeName(decodedName, "file");
          mimeType = request.headers.get("X-File-Mime") || "application/octet-stream";
          const hdrFolder = request.headers.get("X-Folder-Id");
          folderId = hdrFolder ? String(hdrFolder) : null;

          [plainBuffer, kek, usedBytes] = await Promise.all([
            request.arrayBuffer(),
            getOrCreateUserKek(env, uid),
            getUserUsedBytes(env, uid),
          ]);
        } else {
          const [form, fetchedKek, fetchedUsedBytes] = await Promise.all([
            request.formData(),
            getOrCreateUserKek(env, uid),
            getUserUsedBytes(env, uid),
          ]);
          kek = fetchedKek;
          usedBytes = fetchedUsedBytes;
          const file = form.get("file");
          folderId = form.get("folderId") ? String(form.get("folderId")) : null;
          if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
            return errRes(request, 400, "Missing file");
          }
          safeName = sanitizeName(file.name, "file");
          mimeType = file.type || "application/octet-stream";
          const thumbFile = form.get("thumb");
          const hasThumb =
            thumbFile &&
            typeof thumbFile !== "string" &&
            typeof thumbFile.arrayBuffer === "function" &&
            thumbFile.size > 0 &&
            thumbFile.size <= 131072;
          [plainBuffer, thumbBuf] = await Promise.all([
            file.arrayBuffer(),
            hasThumb ? thumbFile.arrayBuffer() : Promise.resolve(null),
          ]);
        }

        if (!plainBuffer || plainBuffer.byteLength === 0) {
          return errRes(request, 400, "Empty file");
        }
        if (plainBuffer.byteLength > maxBytes) {
          return errRes(request, 413, `File exceeds ${Math.round(maxBytes / 1048576)}MB limit`);
        }

        if (usedBytes + plainBuffer.byteLength > quotaBytes) {
          return errRes(
            request,
            413,
            "Storage quota exceeded (1 GB free limit). Upgrade your plan at spac2.com/acc."
          );
        }

        const fileId = crypto.randomUUID();
        const [encResult, thumbEnc] = await Promise.all([
          encryptFileForR2(env, uid, fileId, plainBuffer, { kek }),
          thumbBuf ? encryptFileForR2(env, uid, `${fileId}:thumb`, thumbBuf, { kek, skipDigest: true }) : Promise.resolve(null),
        ]);

        const r2Key = `vault/${uid}/${fileId}.enc`;
        let thumbR2Key = null;
        let thumbWrappedDek = null;
        let thumbDekIv = null;
        let thumbIv = null;

        const r2Puts = [
          env.FILE_BUCKET.put(r2Key, encResult.ciphertext, {
            httpMetadata: { contentType: "application/octet-stream" },
            customMetadata: { encrypted: "aes-256-gcm", userId: String(uid) },
          }),
        ];

        if (thumbEnc) {
          thumbR2Key = `vault/${uid}/${fileId}.thumb.enc`;
          thumbWrappedDek = thumbEnc.wrappedDek;
          thumbDekIv = thumbEnc.dekIv;
          thumbIv = thumbEnc.fileIv;
          r2Puts.push(
            env.FILE_BUCKET.put(thumbR2Key, thumbEnc.ciphertext, {
              httpMetadata: { contentType: "application/octet-stream" },
              customMetadata: { encrypted: "aes-256-gcm", kind: "thumb", userId: String(uid) },
            })
          );
        }

        await Promise.all(r2Puts);

        try {
          await env.DB.prepare(
            `INSERT INTO file_items (
              id, user_id, folder_id, name, mime_type, size_bytes, encrypted_size_bytes,
              r2_key, wrapped_dek, dek_iv, file_iv, sha256_plain,
              thumb_r2_key, thumb_wrapped_dek, thumb_dek_iv, thumb_iv
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              fileId,
              uid,
              folderId,
              safeName,
              mimeType,
              plainBuffer.byteLength,
              encResult.ciphertext.byteLength,
              r2Key,
              encResult.wrappedDek,
              encResult.dekIv,
              encResult.fileIv,
              encResult.sha256Plain,
              thumbR2Key,
              thumbWrappedDek,
              thumbDekIv,
              thumbIv
            )
            .run();
        } catch (dbErr) {
          await deleteR2KeysInBatches(env, [r2Key, thumbR2Key]).catch(() => {});
          throw dbErr;
        }
        adjustUserQuotaCache(uid, plainBuffer.byteLength);

        return jsonRes(
          request,
          {
            ok: true,
            file: {
              id: fileId,
              folder_id: folderId,
              name: safeName,
              mime_type: mimeType,
              size_bytes: plainBuffer.byteLength,
              sha256_plain: encResult.sha256Plain,
            },
          },
          201
        );
      }

      // POST /api/files/:id/thumb (Save encrypted lightweight thumbnail for an existing image)
      if (path.startsWith("/api/files/") && path.endsWith("/thumb") && method === "POST") {
        const id = decodeURIComponent(path.slice("/api/files/".length, -"/thumb".length));
        const existing = await env.DB.prepare("SELECT id, thumb_r2_key FROM file_items WHERE id = ? AND user_id = ?")
          .bind(id, uid)
          .first();
        if (!existing) return errRes(request, 404, "File not found");

        const form = await request.formData();
        const thumbFile = form.get("thumb");
        if (!thumbFile || typeof thumbFile === "string" || typeof thumbFile.arrayBuffer !== "function") {
          return errRes(request, 400, "Missing thumb");
        }
        if (thumbFile.size <= 0 || thumbFile.size > 131072) {
          return errRes(request, 413, "Thumbnail too large");
        }

        const thumbBuf = await thumbFile.arrayBuffer();
        const thumbEnc = await encryptFileForR2(env, uid, `${id}:thumb`, thumbBuf);
        const thumbR2Key = `vault/${uid}/${id}.thumb.enc`;

        await env.FILE_BUCKET.put(thumbR2Key, thumbEnc.ciphertext, {
          httpMetadata: { contentType: "application/octet-stream" },
          customMetadata: { encrypted: "aes-256-gcm", kind: "thumb", userId: String(uid) },
        });

        await env.DB.prepare(
          "UPDATE file_items SET thumb_r2_key = ?, thumb_wrapped_dek = ?, thumb_dek_iv = ?, thumb_iv = ? WHERE id = ? AND user_id = ?"
        )
          .bind(thumbR2Key, thumbEnc.wrappedDek, thumbEnc.dekIv, thumbEnc.fileIv, id, uid)
          .run();

        return jsonRes(request, { ok: true });
      }

      // GET /api/files/:id (File metadata for direct SPA ?file= links)
      if (path.startsWith("/api/files/") && !path.endsWith("/download") && !path.endsWith("/thumb") && method === "GET") {
        const id = decodeURIComponent(path.slice("/api/files/".length));
        const fileRow = await env.DB.prepare(
          `SELECT id, folder_id, name, mime_type, size_bytes, encrypted_size_bytes,
                  sha256_plain, is_starred, is_trashed, created_at, updated_at,
                  CASE WHEN thumb_r2_key IS NOT NULL THEN 1 ELSE 0 END AS has_thumb
           FROM file_items WHERE id = ? AND user_id = ?`
        )
          .bind(id, uid)
          .first();
        if (!fileRow) return errRes(request, 404, "File not found");
        return jsonRes(request, { ok: true, file: fileRow });
      }

      // GET /api/files/:id/download
      if (path.startsWith("/api/files/") && path.endsWith("/download") && method === "GET") {
        const id = decodeURIComponent(path.slice("/api/files/".length, -"/download".length));
        const fileRow = await env.DB.prepare("SELECT * FROM file_items WHERE id = ? AND user_id = ?")
          .bind(id, uid)
          .first();
        if (!fileRow) return errRes(request, 404, "File not found");

        if (url.searchParams.get("thumb") === "1") {
          return serveThumbnailResponse(request, env, fileRow);
        }

        const plain = await decryptFileFromR2(env, fileRow);
        if (!plain) return errRes(request, 404, "Encrypted object missing in R2");

        const inline = url.searchParams.get("inline") === "1";
        return safeDownloadResponse(request, plain, fileRow, inline);
      }

      // PATCH /api/files/:id
      if (path.startsWith("/api/files/") && method === "PATCH") {
        const id = decodeURIComponent(path.slice("/api/files/".length));
        const body = await request.json().catch(() => ({}));
        const existing = await env.DB.prepare("SELECT * FROM file_items WHERE id = ? AND user_id = ?")
          .bind(id, uid)
          .first();
        if (!existing) return errRes(request, 404, "File not found");

        const name = body.name !== undefined ? sanitizeName(body.name, existing.name) : existing.name;
        const isStarred = body.isStarred !== undefined ? (body.isStarred ? 1 : 0) : existing.is_starred;
        const isTrashed = body.isTrashed !== undefined ? (body.isTrashed ? 1 : 0) : existing.is_trashed;
        const folderId = body.folderId !== undefined ? body.folderId : existing.folder_id;

        await env.DB.prepare(
          "UPDATE file_items SET name = ?, is_starred = ?, is_trashed = ?, folder_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND user_id = ?"
        )
          .bind(name, isStarred, isTrashed, folderId, id, uid)
          .run();

        return jsonRes(request, { ok: true });
      }

      // DELETE /api/files/:id
      if (path.startsWith("/api/files/") && method === "DELETE") {
        const id = decodeURIComponent(path.slice("/api/files/".length));
        const existing = await env.DB.prepare("SELECT id, name, r2_key, thumb_r2_key FROM file_items WHERE id = ? AND user_id = ?")
          .bind(id, uid)
          .first();
        if (!existing) return errRes(request, 404, "File not found");

        await deleteR2KeysInBatches(env, [existing.r2_key, existing.thumb_r2_key]);
        await env.DB.prepare("DELETE FROM file_shares WHERE user_id = ? AND target_type = 'file' AND target_id = ?")
          .bind(uid, id)
          .run();
        await env.DB.prepare("DELETE FROM file_items WHERE id = ? AND user_id = ?").bind(id, uid).run();
        invalidateUserQuotaCache(uid);
        await addNotification(env, uid, "File Deleted", `Permanently deleted "${existing.name}"`, "warn");

        return jsonRes(request, { ok: true });
      }

      // DELETE /api/trash (Empty all trashed folders & files from D1 + R2 in bulk)
      if (path === "/api/trash" && method === "DELETE") {
        const [allFoldersRes, allFilesRes] = await Promise.all([
          env.DB.prepare("SELECT id, parent_id, is_trashed FROM file_folders WHERE user_id = ?").bind(uid).all(),
          env.DB.prepare("SELECT id, folder_id, is_trashed, r2_key, thumb_r2_key FROM file_items WHERE user_id = ?").bind(uid).all(),
        ]);

        const allFolders = allFoldersRes.results || [];
        const childrenByParent = new Map();
        const trashedFolderIds = new Set();

        for (const f of allFolders) {
          if (f.parent_id) {
            let list = childrenByParent.get(f.parent_id);
            if (!list) {
              list = [];
              childrenByParent.set(f.parent_id, list);
            }
            list.push(f.id);
          }
          if (Number(f.is_trashed) === 1) {
            trashedFolderIds.add(f.id);
          }
        }

        // Expand to any descendant folders of trashed folders just in case
        const bfsQueue = Array.from(trashedFolderIds);
        while (bfsQueue.length) {
          const curId = bfsQueue.shift();
          const kids = childrenByParent.get(curId) || [];
          for (const kidId of kids) {
            if (!trashedFolderIds.has(kidId)) {
              trashedFolderIds.add(kidId);
              bfsQueue.push(kidId);
            }
          }
        }

        const allFiles = allFilesRes.results || [];
        const trashedFileIds = [];
        const r2KeysToDelete = [];
        const extraFolderIds = [];

        for (const f of allFolders) {
          if (trashedFolderIds.has(f.id) && Number(f.is_trashed) !== 1) {
            extraFolderIds.push(f.id);
          }
        }

        const extraFileIds = [];
        for (const f of allFiles) {
          const inTrashedFolder = f.folder_id && trashedFolderIds.has(f.folder_id);
          if (Number(f.is_trashed) === 1 || inTrashedFolder) {
            trashedFileIds.push(f.id);
            if (f.r2_key) r2KeysToDelete.push(f.r2_key);
            if (f.thumb_r2_key) r2KeysToDelete.push(f.thumb_r2_key);
            if (Number(f.is_trashed) !== 1) extraFileIds.push(f.id);
          }
        }

        // Persist R2 keys to outbox BEFORE deleting D1 rows so failed R2 deletes never orphan storage
        if (r2KeysToDelete.length) {
          await enqueueR2Deletes(env, r2KeysToDelete);
        }

        // Bulk delete shares, files, and folders in D1 (single-statement SQL + chunks only for any non-flagged descendants)
        const nowSec = Math.floor(Date.now() / 1000);
        await Promise.all([
          env.DB.prepare(
            "DELETE FROM file_shares WHERE user_id = ? AND target_type = 'file' AND target_id IN (SELECT id FROM file_items WHERE user_id = ? AND is_trashed = 1)"
          ).bind(uid, uid).run(),
          env.DB.prepare(
            "DELETE FROM file_shares WHERE user_id = ? AND target_type = 'folder' AND target_id IN (SELECT id FROM file_folders WHERE user_id = ? AND is_trashed = 1)"
          ).bind(uid, uid).run(),
          env.DB.prepare("DELETE FROM file_shares WHERE user_id = ? AND expires_at <= ?").bind(uid, nowSec).run(),
        ]);

        const deleteByIdChunks = async (table, ids, hasTargetType = null) => {
          for (let i = 0; i < ids.length; i += 80) {
            const chunk = ids.slice(i, i + 80);
            const placeholders = chunk.map(() => "?").join(",");
            if (hasTargetType) {
              await env.DB.prepare(
                `DELETE FROM file_shares WHERE user_id = ? AND target_type = ? AND target_id IN (${placeholders})`
              ).bind(uid, hasTargetType, ...chunk).run();
            } else {
              await env.DB.prepare(
                `DELETE FROM ${table} WHERE user_id = ? AND id IN (${placeholders})`
              ).bind(uid, ...chunk).run();
            }
          }
        };

        if (extraFileIds.length) {
          await deleteByIdChunks("file_shares", extraFileIds, "file");
          await deleteByIdChunks("file_items", extraFileIds);
        }
        if (extraFolderIds.length) {
          await deleteByIdChunks("file_shares", extraFolderIds, "folder");
          await deleteByIdChunks("file_folders", extraFolderIds);
        }

        await Promise.all([
          env.DB.prepare("DELETE FROM file_items WHERE user_id = ? AND is_trashed = 1").bind(uid).run(),
          env.DB.prepare("DELETE FROM file_folders WHERE user_id = ? AND is_trashed = 1").bind(uid).run(),
        ]);

        invalidateUserQuotaCache(uid);

        const bgCleanup = async () => {
          await drainR2DeleteQueue(env, 5000).catch(() => {});
          await addNotification(
            env,
            uid,
            "Trash Emptied",
            `Permanently deleted ${trashedFileIds.length} file(s) and ${trashedFolderIds.size} folder(s).`,
            "warn"
          );
        };

        if (ctx && typeof ctx.waitUntil === "function") {
          ctx.waitUntil(bgCleanup());
        } else {
          await bgCleanup();
        }

        return jsonRes(request, {
          ok: true,
          deletedFiles: trashedFileIds.length,
          deletedFolders: trashedFolderIds.size,
        });
      }

      // POST /api/shares (Create 3-hour expiring share link)
      if (path === "/api/shares" && method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetType = body.targetType === "folder" ? "folder" : "file";
        const targetId = String(body.targetId || "").trim();
        if (!targetId) return errRes(request, 400, "Missing targetId");

        const target =
          targetType === "folder"
            ? await env.DB.prepare("SELECT id, name FROM file_folders WHERE id = ? AND user_id = ? AND is_trashed = 0")
                .bind(targetId, uid)
                .first()
            : await env.DB.prepare("SELECT id, name FROM file_items WHERE id = ? AND user_id = ? AND is_trashed = 0")
                .bind(targetId, uid)
                .first();

        if (!target) return errRes(request, 404, "Target not found");

        const ttl = Number(env.SHARE_TTL_SECONDS || DEFAULT_SHARE_TTL_SEC);
        const nowSec = Math.floor(Date.now() / 1000);
        const expiresAt = nowSec + ttl;
        const token = randomToken(24);

        await env.DB.prepare(
          "INSERT INTO file_shares (token, user_id, target_type, target_id, expires_at) VALUES (?, ?, ?, ?, ?)"
        )
          .bind(token, uid, targetType, targetId, expiresAt)
          .run();

        await addNotification(
          env,
          uid,
          "3-Hour Share Link Created",
          `Shared "${target.name}" (expires in 3 hours).`,
          "info"
        );

        return jsonRes(
          request,
          {
            ok: true,
            token,
            targetType,
            targetName: target.name,
            expiresAt,
            ttlSeconds: ttl,
          },
          201
        );
      }

      // GET /api/notifications
      if (path === "/api/notifications" && method === "GET") {
        const res = await env.DB.prepare(
          "SELECT id, title, message, type, is_read, created_at FROM file_notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30"
        )
          .bind(uid)
          .all();
        return jsonRes(request, { ok: true, notifications: res.results || [] });
      }

      // POST /api/notifications/read
      if (path === "/api/notifications/read" && method === "POST") {
        await env.DB.prepare("UPDATE file_notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0")
          .bind(uid)
          .run();
        return jsonRes(request, { ok: true });
      }

      return errRes(request, 404, "Not found");
    } catch (err) {
      return errRes(request, 500, err?.message || "Internal Server Error");
    }
  },
};
