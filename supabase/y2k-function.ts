// @ts-nocheck
// 千禧显影机 · Supabase Edge Function（函数名必须是 y2k；代码文件名必须是 index.ts）
//
// 接口（前缀 /api）：
//   POST /api/auth/guest     游客登录，直接建一个游客
//   POST /api/auth/register  注册（用户名 + 密码）
//   POST /api/auth/login     账号登录
//   POST /api/auth/logout    退出
//   GET  /api/auth/me        当前登录者 + 生成次数
//   POST /api/gen            生成次数 +1（只记次数，不存内容）
//   POST /api/admin/login    管理员登录
//   POST /api/admin/logout   管理员退出
//   GET  /api/admin/overview 登录名单 + 每人生成次数（看不到任何输入文字/图片）
//   GET  /api/health         存活检查
//
// 本地调试（不配 SUPABASE_DB_URL 时用内存数据，关掉即清空）：
//   Y2K_PORT=8789 deno run --allow-net --allow-env supabase/y2k-function.ts

import postgres from 'npm:postgres@3.4.5';

const BODY_LIMIT_BYTES = 4096;
const SESSION_DAYS = 30;
const ADMIN_SESSION_HOURS = 12;
const PBKDF2_ITERATIONS = 120000;
const USERNAME_RE = /^[A-Za-z0-9_\u4e00-\u9fa5]{2,20}$/;
// 与 y2k-schema.sql 里种子管理员一致：admin / y2k-admin-2026（仅内存模式使用）
const SEED_ADMIN_HASH = 'pbkdf2$120000$XFHho246GMtWDcZcgI8N6Q==$67215042aa3a2b6fa67fb8450edb172933ace9d9a36ef624248a4250ee0af795';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-max-age': '86400',
};
const NO_STORE = { 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer', ...CORS_HEADERS };

class AppError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
  }
}

function json(value, status = 200) {
  return Response.json(value, { status, headers: NO_STORE });
}
function errorJson(code, status = 400) {
  return json({ error: code }, status);
}
function preflight() {
  return new Response(null, { status: 204, headers: NO_STORE });
}

// 网关可能把函数名段改写成 y2k-xxxx 或先剥掉 /functions/v1；统一按 /api/... 取路由
function routePath(request) {
  const pathname = new URL(request.url).pathname;
  const match = pathname.match(/(\/api\/.*)$/);
  if (!match) throw new AppError('not_found', 404);
  return match[1];
}

function bearer(request) {
  const header = request.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

async function readJson(request) {
  if (request.method === 'GET' || request.method === 'HEAD') return {};
  const declared = parseInt(request.headers.get('content-length') || '', 10);
  if (Number.isFinite(declared) && declared > BODY_LIMIT_BYTES) throw new AppError('body_too_large', 413);
  const reader = request.body?.getReader();
  if (!reader) return {};
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > BODY_LIMIT_BYTES) throw new AppError('body_too_large', 413);
    chunks.push(value);
  }
  if (!size) return {};
  const ct = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (ct !== 'application/json') throw new AppError('invalid_input', 400);
  const all = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder().decode(all));
  } catch {
    throw new AppError('invalid_input', 400);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  return parsed;
}

/* ---------- 加密小工具 ---------- */

const encoder = new TextEncoder();

function bytesToHex(bytes) {
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}
function bytesToB64(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function b64ToBytes(text) {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function randomToken() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return bytesToB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return bytesToHex(new Uint8Array(digest));
}
async function pbkdf2Hex(password, saltB64, iterations) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: b64ToBytes(saltB64), iterations },
    key,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}
async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const saltB64 = bytesToB64(salt);
  const hash = await pbkdf2Hex(password, saltB64, PBKDF2_ITERATIONS);
  return 'pbkdf2$' + PBKDF2_ITERATIONS + '$' + saltB64 + '$' + hash;
}
function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1000 || iterations > 1000000) return false;
  try {
    const hash = await pbkdf2Hex(password, parts[2], iterations);
    return timingSafeEqualHex(hash, parts[3]);
  } catch {
    return false;
  }
}

/* ---------- 两种存储：Supabase Postgres（正式）/ 内存（本地调试） ---------- */

function createPgStore(connectionString) {
  const sql = postgres(connectionString, { prepare: false, ssl: 'require', max: 2, idle_timeout: 20, connect_timeout: 15 });
  return {
    async ready() {
      try {
        const r = await sql`select to_regclass('app.y2k_users') is not null as ok`;
        return r[0]?.ok === true;
      } catch {
        return false;
      }
    },
    async createGuest() {
      const ins = await sql`insert into app.y2k_users (kind, name) values ('guest', '') returning id`;
      const id = ins[0].id;
      const name = '游客-' + String(id).padStart(4, '0');
      const upd = await sql`update app.y2k_users set name = ${name} where id = ${id}
        returning id, kind, username, name, gens, created_at, last_seen_at, last_gen_at`;
      return upd[0];
    },
    async createAccount(username, passHash) {
      try {
        const r = await sql`insert into app.y2k_users (kind, username, pass_hash, name)
          values ('account', ${username}, ${passHash}, ${username})
          returning id, kind, username, name, gens, created_at, last_seen_at, last_gen_at`;
        return r[0];
      } catch (e) {
        if (e && (e.code === '23505' || String(e.message || '').includes('duplicate key'))) return null;
        throw e;
      }
    },
    async findUserByUsername(username) {
      const r = await sql`select id, kind, username, name, gens, created_at, last_seen_at, last_gen_at, pass_hash
        from app.y2k_users where username = ${username} limit 1`;
      return r[0] || null;
    },
    async touchUser(userId) {
      const r = await sql`update app.y2k_users set last_seen_at = now() where id = ${userId}
        returning id, kind, username, name, gens, created_at, last_seen_at, last_gen_at`;
      return r[0] || null;
    },
    async createSession(userId, tokenHash, expiresAt) {
      await sql`insert into app.y2k_sessions (token_hash, user_id, expires_at) values (${tokenHash}, ${userId}, ${expiresAt})`;
    },
    async sessionUser(tokenHash) {
      const r = await sql`update app.y2k_users u set last_seen_at = now()
        from app.y2k_sessions s
        where s.token_hash = ${tokenHash} and s.expires_at > now() and u.id = s.user_id
        returning u.id, u.kind, u.username, u.name, u.gens, u.created_at, u.last_seen_at, u.last_gen_at`;
      return r[0] || null;
    },
    async deleteSession(tokenHash) {
      await sql`delete from app.y2k_sessions where token_hash = ${tokenHash}`;
    },
    async bumpGen(userId) {
      const r = await sql`update app.y2k_users set gens = gens + 1, last_gen_at = now(), last_seen_at = now()
        where id = ${userId} returning gens`;
      if (!r[0]) return null;
      await sql`insert into app.y2k_daily (day, gens) values ((now() at time zone 'Asia/Shanghai')::date, 1)
        on conflict (day) do update set gens = app.y2k_daily.gens + 1`;
      return { gens: Number(r[0].gens) };
    },
    async findAdmin(username) {
      const r = await sql`select id, username, pass_hash from app.y2k_admins where username = ${username} limit 1`;
      return r[0] || null;
    },
    async createAdminSession(adminId, tokenHash, expiresAt) {
      await sql`insert into app.y2k_admin_sessions (token_hash, admin_id, expires_at) values (${tokenHash}, ${adminId}, ${expiresAt})`;
    },
    async adminBySession(tokenHash) {
      const r = await sql`select a.id, a.username from app.y2k_admin_sessions s
        join app.y2k_admins a on a.id = s.admin_id
        where s.token_hash = ${tokenHash} and s.expires_at > now() limit 1`;
      return r[0] || null;
    },
    async deleteAdminSession(tokenHash) {
      await sql`delete from app.y2k_admin_sessions where token_hash = ${tokenHash}`;
    },
    async overview() {
      const agg = await sql`select
        (select count(*) from app.y2k_users)::int as users,
        (select count(*) from app.y2k_users where kind = 'account')::int as accounts,
        (select count(*) from app.y2k_users where kind = 'guest')::int as guests,
        (select coalesce(sum(gens), 0) from app.y2k_users)::int as gens,
        (select count(*) from app.y2k_users
           where last_seen_at >= (date_trunc('day', now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai'))::int as today_active,
        (select coalesce((select gens from app.y2k_daily where day = (now() at time zone 'Asia/Shanghai')::date), 0))::int as today_gens`;
      const users = await sql`select name, kind, gens, created_at, last_seen_at, last_gen_at
        from app.y2k_users order by last_seen_at desc limit 500`;
      return { totals: agg[0], users };
    },
  };
}

function shanghaiDayStr(ms) {
  return new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
function shanghaiDayStartMs(ms) {
  return Date.parse(shanghaiDayStr(ms) + 'T00:00:00+08:00');
}

function createMemoryStore() {
  const users = [];
  let nextUserId = 1;
  const sessions = new Map();
  const admins = [{ id: 1, username: 'admin', pass_hash: SEED_ADMIN_HASH }];
  const adminSessions = new Map();
  const daily = new Map();

  function row(u) {
    return {
      id: u.id,
      kind: u.kind,
      username: u.username,
      name: u.name,
      gens: u.gens,
      created_at: new Date(u.createdAt),
      last_seen_at: new Date(u.lastSeenAt),
      last_gen_at: u.lastGenAt ? new Date(u.lastGenAt) : null,
    };
  }

  return {
    async ready() {
      return true;
    },
    async createGuest() {
      const id = nextUserId++;
      const u = {
        id,
        kind: 'guest',
        username: null,
        pass_hash: null,
        name: '游客-' + String(id).padStart(4, '0'),
        gens: 0,
        createdAt: Date.now(),
        lastSeenAt: Date.now(),
        lastGenAt: null,
      };
      users.push(u);
      return row(u);
    },
    async createAccount(username, passHash) {
      if (users.some((u) => u.username === username)) return null;
      const id = nextUserId++;
      const u = {
        id,
        kind: 'account',
        username,
        pass_hash: passHash,
        name: username,
        gens: 0,
        createdAt: Date.now(),
        lastSeenAt: Date.now(),
        lastGenAt: null,
      };
      users.push(u);
      return row(u);
    },
    async findUserByUsername(username) {
      const u = users.find((x) => x.username === username);
      return u ? { ...row(u), pass_hash: u.pass_hash } : null;
    },
    async touchUser(userId) {
      const u = users.find((x) => x.id === userId);
      if (!u) return null;
      u.lastSeenAt = Date.now();
      return row(u);
    },
    async createSession(userId, tokenHash, expiresAt) {
      sessions.set(tokenHash, { userId, expiresAt: expiresAt.getTime() });
    },
    async sessionUser(tokenHash) {
      const s = sessions.get(tokenHash);
      if (!s || s.expiresAt <= Date.now()) return null;
      const u = users.find((x) => x.id === s.userId);
      if (!u) return null;
      u.lastSeenAt = Date.now();
      return row(u);
    },
    async deleteSession(tokenHash) {
      sessions.delete(tokenHash);
    },
    async bumpGen(userId) {
      const u = users.find((x) => x.id === userId);
      if (!u) return null;
      u.gens += 1;
      u.lastGenAt = Date.now();
      u.lastSeenAt = Date.now();
      const day = shanghaiDayStr(Date.now());
      daily.set(day, (daily.get(day) || 0) + 1);
      return { gens: u.gens };
    },
    async findAdmin(username) {
      return admins.find((a) => a.username === username) || null;
    },
    async createAdminSession(adminId, tokenHash, expiresAt) {
      adminSessions.set(tokenHash, { adminId, expiresAt: expiresAt.getTime() });
    },
    async adminBySession(tokenHash) {
      const s = adminSessions.get(tokenHash);
      if (!s || s.expiresAt <= Date.now()) return null;
      return admins.find((a) => a.id === s.adminId) || null;
    },
    async deleteAdminSession(tokenHash) {
      adminSessions.delete(tokenHash);
    },
    async overview() {
      const now = Date.now();
      const dayStart = shanghaiDayStartMs(now);
      const totals = {
        users: users.length,
        accounts: users.filter((u) => u.kind === 'account').length,
        guests: users.filter((u) => u.kind === 'guest').length,
        gens: users.reduce((sum, u) => sum + u.gens, 0),
        today_active: users.filter((u) => u.lastSeenAt >= dayStart).length,
        today_gens: daily.get(shanghaiDayStr(now)) || 0,
      };
      const list = users
        .slice()
        .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
        .slice(0, 500)
        .map((u) => {
          const r = row(u);
          return {
            name: r.name,
            kind: r.kind,
            gens: r.gens,
            created_at: r.created_at,
            last_seen_at: r.last_seen_at,
            last_gen_at: r.last_gen_at,
          };
        });
      return { totals, users: list };
    },
  };
}

/* ---------- 业务 ---------- */

function publicUser(u) {
  return {
    name: u.name,
    kind: u.kind,
    gens: Number(u.gens) || 0,
    created_at: u.created_at,
    last_seen_at: u.last_seen_at,
    last_gen_at: u.last_gen_at ?? null,
  };
}

function createApp(store) {
  let readyCache = false;
  async function ensureReady() {
    if (readyCache) return;
    if (await store.ready()) {
      readyCache = true;
      return;
    }
    throw new AppError('db_not_ready', 503);
  }

  async function requireUser(request) {
    const token = bearer(request);
    if (!token) throw new AppError('unauthorized', 401);
    const user = await store.sessionUser(await sha256Hex(token));
    if (!user) throw new AppError('unauthorized', 401);
    return user;
  }
  async function requireAdmin(request) {
    const token = bearer(request);
    if (!token) throw new AppError('unauthorized', 401);
    const admin = await store.adminBySession(await sha256Hex(token));
    if (!admin) throw new AppError('unauthorized', 401);
    return admin;
  }
  async function issueSession(userId) {
    const token = randomToken();
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
    await store.createSession(userId, await sha256Hex(token), expiresAt);
    return token;
  }

  const routes = {
    'POST /api/auth/guest': async (request, body) => {
      const user = await store.createGuest();
      const token = await issueSession(user.id);
      return json({ token, user: publicUser(user) }, 201);
    },

    'POST /api/auth/register': async (request, body) => {
      const username = String(body.username ?? '').trim();
      const password = String(body.password ?? '');
      if (!USERNAME_RE.test(username) || username.startsWith('游客')) throw new AppError('invalid_username', 400);
      if (password.length < 6 || password.length > 64) throw new AppError('weak_password', 400);
      const passHash = await hashPassword(password);
      const user = await store.createAccount(username, passHash);
      if (!user) throw new AppError('username_taken', 409);
      const token = await issueSession(user.id);
      return json({ token, user: publicUser(user) }, 201);
    },

    'POST /api/auth/login': async (request, body) => {
      const username = String(body.username ?? '').trim();
      const password = String(body.password ?? '');
      const user = username ? await store.findUserByUsername(username) : null;
      const ok = user && user.pass_hash ? await verifyPassword(password, user.pass_hash) : false;
      if (!user || !ok) throw new AppError('invalid_credentials', 401);
      const fresh = (await store.touchUser(user.id)) || user;
      const token = await issueSession(user.id);
      return json({ token, user: publicUser(fresh) });
    },

    'POST /api/auth/logout': async (request) => {
      const token = bearer(request);
      if (token) await store.deleteSession(await sha256Hex(token));
      return json({ ok: true });
    },

    'GET /api/auth/me': async (request) => {
      const user = await requireUser(request);
      return json({ user: publicUser(user) });
    },

    'POST /api/gen': async (request) => {
      const user = await requireUser(request);
      const result = await store.bumpGen(user.id);
      return json({ gens: result ? result.gens : publicUser(user).gens });
    },

    'POST /api/admin/login': async (request, body) => {
      const username = String(body.username ?? '').trim();
      const password = String(body.password ?? '');
      const admin = username ? await store.findAdmin(username) : null;
      const ok = admin ? await verifyPassword(password, admin.pass_hash) : false;
      if (!admin || !ok) throw new AppError('invalid_credentials', 401);
      const token = randomToken();
      const expiresAt = new Date(Date.now() + ADMIN_SESSION_HOURS * 3600 * 1000);
      await store.createAdminSession(admin.id, await sha256Hex(token), expiresAt);
      return json({ token, admin: { username: admin.username }, expires_at: expiresAt.toISOString() });
    },

    'POST /api/admin/logout': async (request) => {
      const token = bearer(request);
      if (token) await store.deleteAdminSession(await sha256Hex(token));
      return json({ ok: true });
    },

    'GET /api/admin/overview': async (request) => {
      await requireAdmin(request);
      const data = await store.overview();
      return json({ ...data, generated_at: new Date().toISOString() });
    },
  };

  return async function handle(request) {
    try {
      if (request.method === 'OPTIONS') return preflight();
      const path = routePath(request);
      const method = request.method.toUpperCase();
      if (method === 'GET' && path === '/api/health') {
        let db = false;
        try {
          db = await store.ready();
        } catch {
          db = false;
        }
        return json({ ok: true, db, time: new Date().toISOString() });
      }
      const handler = routes[method + ' ' + path];
      if (!handler) throw new AppError('not_found', 404);
      await ensureReady();
      const body = method === 'POST' ? await readJson(request) : {};
      return await handler(request, body);
    } catch (error) {
      if (error instanceof AppError) return errorJson(error.code, error.status);
      console.error('[y2k] unexpected error:', error);
      return errorJson('server_error', 500);
    }
  };
}

/* ---------- 启动 ---------- */

const connectionString = Deno.env.get('SUPABASE_DB_URL') ?? '';
const store = connectionString ? createPgStore(connectionString) : createMemoryStore();
const handle = createApp(store);

const localPort = Deno.env.get('Y2K_PORT');
if (localPort) {
  Deno.serve({ port: Number(localPort) }, handle);
} else {
  Deno.serve(handle);
}
