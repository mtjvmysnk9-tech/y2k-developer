// @ts-nocheck
// 千禧显影机 · Supabase Edge Function（函数名必须是 y2k；代码文件名必须是 index.ts）
//
// 接口（前缀 /api）：
//   POST /api/auth/guest     游客登录，直接建一个游客
//   POST /api/auth/register  注册（用户名 + 密码）
//   POST /api/auth/login     账号登录
//   POST /api/auth/logout    退出
//   GET  /api/auth/me        当前登录者 + 生成次数
//   POST /api/auth/profile   改昵称 / 头像（游客和账号都可以）
//   POST /api/gen            生成次数 +1（只记次数，不存内容）
//   POST /api/admin/login    管理员登录
//   POST /api/admin/logout   管理员退出
//   GET  /api/admin/overview 登录名单 + 每人生成次数（看不到任何输入文字/图片）
//   GET  /api/ai/status      哪些在线模型已配置（doubao / modelscope / zhipu / deepseek）
//   POST /api/ai/prompt      用 DeepSeek 把一句话润色成英文画面描述（需配置 DEEPSEEK_API_KEY）
//   POST /api/ai/image       用豆包 Seedream 出图，返回 base64 图片（需配置 ARK_API_KEY）
//   POST /api/ai/image/modelscope  提交 ModelScope 免费出图任务 → 返回 task_id（需配置 MODELSCOPE_API_KEY）
//   GET  /api/ai/image/modelscope/task?id=  查任务：出好了返回 base64 图片，没好返回 {status:"pending"}
//   POST /api/ai/image/zhipu       用智谱 CogView 出图（需配置 ZHIPU_API_KEY）
//   GET  /api/health         存活检查
//
// 可选密钥（Supabase → Edge Functions → Secrets，或本地环境变量）：
//   ARK_API_KEY        火山引擎方舟 API Key（豆包 Seedream 出图）
//   ARK_IMAGE_MODEL    默认 doubao-seedream-5-5-261028
//   ARK_IMAGE_SIZE     默认 2K
//   ZHIPU_API_KEY      智谱 BigModel API Key（cogview-3-flash 免费出图）
//   ZHIPU_IMAGE_MODEL  默认 cogview-3-flash
//   ZHIPU_IMAGE_SIZE   默认 864x1152
//   ZHIPU_DL_PROXY_BASE 取不到智谱原图时的图片中转（默认 https://wsrv.nl/?url=）
//   MODELSCOPE_API_KEY ModelScope 访问令牌 ms-…（免费出图，需绑定实名阿里云账号）
//   MODELSCOPE_IMAGE_MODEL 默认 Tongyi-MAI/Z-Image-Turbo
//   DEEPSEEK_API_KEY   DeepSeek API Key（润色提示词）
//   DEEPSEEK_MODEL     默认 deepseek-flash
//
// 本地调试（不配 SUPABASE_DB_URL 时用内存数据，关掉即清空）：
//   Y2K_PORT=8789 deno run --allow-net --allow-env supabase/y2k-function.ts

import postgres from 'npm:postgres@3.4.5';

const BODY_LIMIT_BYTES = 4096;
const PROFILE_BODY_LIMIT_BYTES = 64 * 1024;
const AVATAR_PRESET_RE = /^p(0[1-9]|1[0-6])$/;
const AVATAR_DATA_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
const AVATAR_MAX_LEN = 60000;
const SESSION_DAYS = 30;
const ADMIN_SESSION_HOURS = 12;
const PBKDF2_ITERATIONS = 120000;

const ARK_API_KEY = Deno.env.get('ARK_API_KEY') ?? '';
const ARK_API_BASE = (Deno.env.get('ARK_API_BASE') || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/+$/, '');
const ARK_IMAGE_MODEL = Deno.env.get('ARK_IMAGE_MODEL') || 'doubao-seedream-5-5-261028';
const ARK_IMAGE_SIZE = Deno.env.get('ARK_IMAGE_SIZE') || '2K';
const DEEPSEEK_API_KEY = Deno.env.get('DEEPSEEK_API_KEY') ?? '';
const DEEPSEEK_API_BASE = (Deno.env.get('DEEPSEEK_API_BASE') || 'https://api.deepseek.com').replace(/\/+$/, '');
const DEEPSEEK_MODEL = Deno.env.get('DEEPSEEK_MODEL') || 'deepseek-flash';
const ZHIPU_API_KEY = Deno.env.get('ZHIPU_API_KEY') ?? '';
const ZHIPU_API_BASE = (Deno.env.get('ZHIPU_API_BASE') || 'https://open.bigmodel.cn/api/paas/v4').replace(/\/+$/, '');
const ZHIPU_IMAGE_MODEL = Deno.env.get('ZHIPU_IMAGE_MODEL') || 'cogview-3-flash';
const ZHIPU_IMAGE_SIZE = Deno.env.get('ZHIPU_IMAGE_SIZE') || '864x1152';
const ZHIPU_DL_PROXY_BASE = Deno.env.get('ZHIPU_DL_PROXY_BASE') || 'https://wsrv.nl/?url=';
const MODELSCOPE_API_KEY = Deno.env.get('MODELSCOPE_API_KEY') ?? '';
const MODELSCOPE_API_BASE = (Deno.env.get('MODELSCOPE_API_BASE') || 'https://api-inference.modelscope.cn').replace(/\/+$/, '');
const MODELSCOPE_IMAGE_MODEL = Deno.env.get('MODELSCOPE_IMAGE_MODEL') || 'Tongyi-MAI/Z-Image-Turbo';
const AI_IMAGE_DAILY_LIMIT = Math.max(1, parseInt(Deno.env.get('AI_IMAGE_DAILY_LIMIT') || '30', 10) || 30);
const AI_PROMPT_DAILY_LIMIT = Math.max(1, parseInt(Deno.env.get('AI_PROMPT_DAILY_LIMIT') || '120', 10) || 120);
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

async function readJson(request, limitBytes = BODY_LIMIT_BYTES) {
  if (request.method === 'GET' || request.method === 'HEAD') return {};
  const declared = parseInt(request.headers.get('content-length') || '', 10);
  if (Number.isFinite(declared) && declared > limitBytes) throw new AppError('body_too_large', 413);
  const reader = request.body?.getReader();
  if (!reader) return {};
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limitBytes) throw new AppError('body_too_large', 413);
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
  let migrated = false;
  return {
    async ready() {
      try {
        const r = await sql`select to_regclass('app.y2k_users') is not null as ok`;
        if (r[0]?.ok !== true) return false;
        if (!migrated) {
          // 老库自动补列 / 补表（幂等），不用再手动跑 SQL
          try {
            await sql`alter table app.y2k_users add column if not exists avatar text`;
            await sql`create table if not exists app.y2k_ai_usage (
              user_id bigint not null references app.y2k_users(id) on delete cascade,
              day date not null,
              kind text not null,
              count integer not null default 0,
              primary key (user_id, day, kind)
            )`;
            migrated = true;
          } catch (e) {
            console.error('[y2k] migrate failed:', e);
          }
        }
        return true;
      } catch {
        return false;
      }
    },
    async createGuest() {
      const ins = await sql`insert into app.y2k_users (kind, name) values ('guest', '') returning id`;
      const id = ins[0].id;
      const name = '游客-' + String(id).padStart(4, '0');
      const upd = await sql`update app.y2k_users set name = ${name} where id = ${id}
        returning id, kind, username, name, avatar, gens, created_at, last_seen_at, last_gen_at`;
      return upd[0];
    },
    async createAccount(username, passHash) {
      try {
        const r = await sql`insert into app.y2k_users (kind, username, pass_hash, name)
          values ('account', ${username}, ${passHash}, ${username})
          returning id, kind, username, name, avatar, gens, created_at, last_seen_at, last_gen_at`;
        return r[0];
      } catch (e) {
        if (e && (e.code === '23505' || String(e.message || '').includes('duplicate key'))) return null;
        throw e;
      }
    },
    async findUserByUsername(username) {
      const r = await sql`select id, kind, username, name, avatar, gens, created_at, last_seen_at, last_gen_at, pass_hash
        from app.y2k_users where username = ${username} limit 1`;
      return r[0] || null;
    },
    async touchUser(userId) {
      const r = await sql`update app.y2k_users set last_seen_at = now() where id = ${userId}
        returning id, kind, username, name, avatar, gens, created_at, last_seen_at, last_gen_at`;
      return r[0] || null;
    },
    async updateProfile(userId, name, avatar) {
      const r = await sql`update app.y2k_users set name = ${name}, avatar = ${avatar} where id = ${userId}
        returning id, kind, username, name, avatar, gens, created_at, last_seen_at, last_gen_at`;
      return r[0] || null;
    },
    async createSession(userId, tokenHash, expiresAt) {
      await sql`insert into app.y2k_sessions (token_hash, user_id, expires_at) values (${tokenHash}, ${userId}, ${expiresAt})`;
    },
    async sessionUser(tokenHash) {
      const r = await sql`update app.y2k_users u set last_seen_at = now()
        from app.y2k_sessions s
        where s.token_hash = ${tokenHash} and s.expires_at > now() and u.id = s.user_id
        returning u.id, u.kind, u.username, u.name, u.avatar, u.gens, u.created_at, u.last_seen_at, u.last_gen_at`;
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
    async bumpAiUsage(userId, kind, limit) {
      const day = shanghaiDayStr(Date.now());
      const r = await sql`insert into app.y2k_ai_usage (user_id, day, kind, count)
        values (${userId}, ${day}::date, ${kind}, 1)
        on conflict (user_id, day, kind) do update set count = app.y2k_ai_usage.count + 1
        returning count`;
      const used = Number(r[0]?.count || 0);
      if (used > limit) throw new AppError('ai_limit', 429);
      return used;
    },
    async refundAiUsage(userId, kind) {
      // 上游没出图就不占用户的当日次数
      await sql`update app.y2k_ai_usage set count = greatest(count - 1, 0)
        where user_id = ${userId} and day = ${shanghaiDayStr(Date.now())}::date and kind = ${kind}`;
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
      const users = await sql`select name, kind, avatar, gens, created_at, last_seen_at, last_gen_at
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
  const aiUsage = new Map();

  function row(u) {
    return {
      id: u.id,
      kind: u.kind,
      username: u.username,
      name: u.name,
      avatar: u.avatar ?? null,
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
        avatar: null,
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
        avatar: null,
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
    async updateProfile(userId, name, avatar) {
      const u = users.find((x) => x.id === userId);
      if (!u) return null;
      u.name = name;
      u.avatar = avatar;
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
    async bumpAiUsage(userId, kind, limit) {
      const key = userId + ':' + shanghaiDayStr(Date.now()) + ':' + kind;
      const used = (aiUsage.get(key) || 0) + 1;
      aiUsage.set(key, used);
      if (used > limit) throw new AppError('ai_limit', 429);
      return used;
    },
    async refundAiUsage(userId, kind) {
      const key = userId + ':' + shanghaiDayStr(Date.now()) + ':' + kind;
      const used = aiUsage.get(key) || 0;
      if (used > 0) aiUsage.set(key, used - 1);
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
            avatar: r.avatar,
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
    avatar: u.avatar ?? null,
    gens: Number(u.gens) || 0,
    created_at: u.created_at,
    last_seen_at: u.last_seen_at,
    last_gen_at: u.last_gen_at ?? null,
  };
}

/* ---------- 在线模型代理：DeepSeek 润色提示词 / 豆包 · 智谱 · ModelScope 出图 ---------- */

const PROMPT_SYSTEM = 'You are an art director for Y2K (year 2000) aesthetic poster illustrations. Read the user\'s Chinese sentence and write ONE vivid English image prompt (max 35 words) for a dreamy Y2K illustration or scenery scene that captures its mood. Prefer objects and places (CDs, flip phones, chrome hearts, CRT screens, beaches, skies) over people; no faces, no text, no watermark. Output the English prompt only, without quotes.';

function cleanPromptText(s) {
  const out = String(s ?? '').trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').replace(/\s+/g, ' ');
  if (out.length < 8 || out.length > 300) return '';
  if (/[^\x20-\x7E]/.test(out)) return '';
  return out;
}

async function deepseekPrompt(text) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 25000);
  try {
    let resp = null;
    try {
      resp = await fetch(DEEPSEEK_API_BASE + '/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + DEEPSEEK_API_KEY },
        body: JSON.stringify({
          model: DEEPSEEK_MODEL,
          messages: [
            { role: 'system', content: PROMPT_SYSTEM },
            { role: 'user', content: text },
          ],
          max_tokens: 160,
          temperature: 1.0,
          stream: false,
        }),
        signal: ac.signal,
      });
    } catch {
      throw new AppError('ai_upstream', 502);
    }
    if (!resp.ok) {
      const detail = await resp.text().catch(() => '');
      console.error('[y2k] deepseek http', resp.status, detail.slice(0, 200));
      throw new AppError('ai_upstream', 502);
    }
    const data = await resp.json().catch(() => null);
    const msg = data?.choices?.[0]?.message;
    const cleaned = cleanPromptText(typeof msg?.content === 'string' ? msg.content : '');
    if (!cleaned) throw new AppError('ai_upstream', 502);
    return cleaned;
  } finally {
    clearTimeout(timer);
  }
}

function bytesToB64Chunked(bytes) {
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchImageAsB64(url, signal) {
  let ir = null;
  try {
    ir = await fetch(url, { signal });
  } catch {
    throw new AppError('ai_upstream', 502);
  }
  if (!ir.ok) throw new AppError('ai_upstream', 502);
  let bytes;
  try {
    bytes = new Uint8Array(await ir.arrayBuffer());
  } catch {
    throw new AppError('ai_upstream', 502);
  }
  if (bytes.length < 600) throw new AppError('ai_upstream', 502);
  let mime = 'image/jpeg';
  const ct = (ir.headers.get('content-type') || '').split(';')[0].trim();
  if (ct.indexOf('image/') === 0) mime = ct;
  return { b64: bytesToB64Chunked(bytes), mime };
}

// 火山方舟把「欠费 / 免费额度用完 / 模型没开通」都藏在 error.code 里，不拆开的话页面只能看到笼统的 502
function arkError(data, status, message) {
  const code = String(data?.error?.code ?? '');
  const msg = String(data?.error?.message ?? message ?? '');
  if (code === 'AccountOverdueError' || code === 'OperationDenied.ServiceOverdue' || /overdue/i.test(msg)) {
    return new AppError('ark_billing', 402);
  }
  if (code === 'QuotaExceeded' || /free trial quota|usage limit/i.test(msg)) return new AppError('ark_quota', 429);
  if (
    status === 401 || status === 403 || code === 'AccessDenied' || code === 'ModelNotOpen' ||
    code === 'InvalidEndpointOrModel.NotFound' || code === 'AuthenticationError' ||
    /not activated|not open|no permission|暂未开通/i.test(msg)
  ) {
    return new AppError('ark_forbidden', 403);
  }
  return new AppError('ai_upstream', 502);
}

async function arkImage(prompt) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 100000);
  try {
    let resp = null;
    try {
      resp = await fetch(ARK_API_BASE + '/images/generations', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + ARK_API_KEY },
        body: JSON.stringify({
          model: ARK_IMAGE_MODEL,
          prompt,
          size: ARK_IMAGE_SIZE,
          response_format: 'b64_json',
          output_format: 'jpeg',
          watermark: false,
        }),
        signal: ac.signal,
      });
    } catch {
      throw new AppError('ai_upstream', 502);
    }
    const data = await resp.json().catch(() => null);
    if (!resp.ok) {
      console.error('[y2k] ark http', resp.status, JSON.stringify(data).slice(0, 300));
      throw arkError(data, resp.status);
    }
    const item = data?.data?.[0];
    if (typeof item?.b64_json === 'string' && item.b64_json.length >= 800) return { b64: item.b64_json, mime: 'image/jpeg' };
    if (typeof item?.url === 'string') return await fetchImageAsB64(item.url, ac.signal);
    throw new AppError('ai_upstream', 502);
  } finally {
    clearTimeout(timer);
  }
}

// 智谱把生成的图放在国内图床（aigc-files.bigmodel.cn），Supabase 的服务器跨网去下经常卡死：
// 依次试 直连 18 秒 → http 10 秒 → 图片中转 18 秒；都不行就把原图地址带回页面，让浏览器自己下
async function zhipuFetchOnce(url, timeoutMs) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    return await fetchImageAsB64(url, ac.signal);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function zhipuDownload(url) {
  const plan = [
    ['direct', url, 18000],
    ['http', url.replace(/^https:/i, 'http:'), 10000],
    ['proxy', ZHIPU_DL_PROXY_BASE + encodeURIComponent(url), 18000],
  ];
  for (const [name, u, ms] of plan) {
    if (name !== 'direct' && u === url) continue;
    const t = Date.now();
    const out = await zhipuFetchOnce(u, ms);
    if (out) {
      console.error('[y2k] zhipu dl ok', name, Date.now() - t, 'ms', out.b64.length);
      return out;
    }
    console.error('[y2k] zhipu dl fail', name, Date.now() - t, 'ms');
  }
  return null;
}

// 生成和下载分开计时：哪一段卡住要能分辨（生成超时 / 取图失败），不然只能笼统报 502
async function zhipuImage(prompt) {
  const t0 = Date.now();
  const gac = new AbortController();
  const gtimer = setTimeout(() => gac.abort(), 60000);
  try {
    let resp = null;
    try {
      resp = await fetch(ZHIPU_API_BASE + '/images/generations', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + ZHIPU_API_KEY },
        body: JSON.stringify({ model: ZHIPU_IMAGE_MODEL, prompt, size: ZHIPU_IMAGE_SIZE, watermark_enabled: false }),
        signal: gac.signal,
      });
    } catch {
      console.error('[y2k] zhipu gen fail', gac.signal.aborted ? 'timeout' : 'network', Date.now() - t0, 'ms');
      if (gac.signal.aborted) throw new AppError('zhipu_timeout', 504);
      throw new AppError('ai_upstream', 502);
    }
    const data = await resp.json().catch(() => null);
    console.error('[y2k] zhipu gen', resp.status, Date.now() - t0, 'ms');
    if (!resp.ok) {
      const code = String(data?.error?.code ?? '');
      console.error('[y2k] zhipu http', resp.status, code, JSON.stringify(data).slice(0, 300));
      if (resp.status === 401 || resp.status === 403 || ['1000', '1001', '1002', '1003', '1004', '1005', '1220'].includes(code)) {
        throw new AppError('zhipu_auth', 502);
      }
      if (code === '1113' || resp.status === 402) throw new AppError('zhipu_quota', 402);
      if (code === '1211') throw new AppError('zhipu_auth', 502);
      if (code === '1301') throw new AppError('zhipu_safe', 422);
      if (code === '1302' || code === '1305') throw new AppError('zhipu_busy', 503);
      throw new AppError('ai_upstream', 502);
    }
    const url = data?.data?.[0]?.url;
    if (typeof url !== 'string' || !url) throw new AppError('ai_upstream', 502);
    const out = await zhipuDownload(url);
    if (out) {
      console.error('[y2k] zhipu dl', Date.now() - t0, 'ms', out.b64.length);
      return out;
    }
    const err = new AppError('zhipu_dl', 502);
    err.url = url;
    throw err;
  } finally {
    clearTimeout(gtimer);
  }
}

// ModelScope 免费池排队 1–9 分钟，单次请求等不完：提交拿 task_id，再由页面分次来查
async function modelscopeSubmit(prompt) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 25000);
  try {
    let resp = null;
    try {
      resp = await fetch(MODELSCOPE_API_BASE + '/v1/images/generations', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'authorization': 'Bearer ' + MODELSCOPE_API_KEY,
          'x-modelscope-async-mode': 'true',
        },
        body: JSON.stringify({ model: MODELSCOPE_IMAGE_MODEL, prompt }),
        signal: ac.signal,
      });
    } catch {
      throw new AppError('ai_upstream', 502);
    }
    const data = await resp.json().catch(() => null);
    if (!resp.ok) {
      console.error('[y2k] modelscope submit', resp.status, JSON.stringify(data).slice(0, 300));
      if (resp.status === 401 || resp.status === 403) throw new AppError('ms_auth', 502);
      if (resp.status === 402 || resp.status === 429) throw new AppError('ms_quota', 429);
      throw new AppError('ai_upstream', 502);
    }
    const taskId = typeof data?.task_id === 'string' ? data.task_id : '';
    if (!taskId) throw new AppError('ai_upstream', 502);
    return taskId;
  } finally {
    clearTimeout(timer);
  }
}

// 单次查询最多等约 24 秒（8 次 × 3 秒）：出图了就下载返回，没好返回 { pending: true }
async function modelscopePoll(taskId) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 45000);
  try {
    for (let i = 0; i < 8; i++) {
      if (i > 0) await sleep(3000);
      let pr = null;
      try {
        pr = await fetch(MODELSCOPE_API_BASE + '/v1/tasks/' + encodeURIComponent(taskId), {
          headers: {
            'authorization': 'Bearer ' + MODELSCOPE_API_KEY,
            'x-modelscope-task-type': 'image_generation',
          },
          signal: ac.signal,
        });
      } catch {
        throw new AppError('ai_upstream', 502);
      }
      const pd = await pr.json().catch(() => null);
      if (!pr.ok) {
        console.error('[y2k] modelscope poll', pr.status, JSON.stringify(pd).slice(0, 300));
        if (pr.status === 401 || pr.status === 403) throw new AppError('ms_auth', 502);
        if (pr.status === 402 || pr.status === 429) throw new AppError('ms_quota', 429);
        if (pr.status >= 500 && i < 7) continue;
        throw new AppError('ai_upstream', 502);
      }
      const status = String(pd?.task_status ?? '').toUpperCase();
      if (status === 'SUCCEED') {
        const url = Array.isArray(pd?.output_images) ? pd.output_images[0] : '';
        if (typeof url !== 'string' || !url) throw new AppError('ai_upstream', 502);
        const out = await fetchImageAsB64(url, ac.signal);
        return { pending: false, b64: out.b64, mime: out.mime };
      }
      if (status === 'FAILED' || status === 'CANCELED' || status === 'CANCELLED') {
        console.error('[y2k] modelscope task', status, JSON.stringify(pd).slice(0, 300));
        if (/quota|rate.?limit|exceed|limit/i.test(JSON.stringify(pd ?? {}))) throw new AppError('ms_quota', 429);
        throw new AppError('ai_upstream', 502);
      }
    }
    return { pending: true };
  } finally {
    clearTimeout(timer);
  }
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
  async function withQuota(userId, kind, limit, fn) {
    await store.bumpAiUsage(userId, kind, limit);
    try {
      return await fn();
    } catch (e) {
      try {
        await store.refundAiUsage(userId, kind);
      } catch { /* ignore */ }
      throw e;
    }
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

    'POST /api/auth/profile': async (request, body) => {
      const user = await requireUser(request);
      let name = user.name;
      if (body.name !== undefined) {
        const n = String(body.name ?? '').replace(/\s+/g, ' ').trim();
        if (!n || n.length > 20 || /[\u0000-\u001f\u007f]/.test(n)) throw new AppError('invalid_name', 400);
        name = n;
      }
      let avatar = user.avatar ?? null;
      if (body.avatar !== undefined) {
        if (body.avatar === null || body.avatar === '') {
          avatar = null;
        } else {
          const a = String(body.avatar);
          const ok = AVATAR_PRESET_RE.test(a) || (a.length <= AVATAR_MAX_LEN && AVATAR_DATA_RE.test(a));
          if (!ok) throw new AppError('invalid_avatar', 400);
          avatar = a;
        }
      }
      const updated = await store.updateProfile(user.id, name, avatar);
      if (!updated) throw new AppError('unauthorized', 401);
      return json({ user: publicUser(updated) });
    },

    'POST /api/gen': async (request) => {
      const user = await requireUser(request);
      const result = await store.bumpGen(user.id);
      return json({ gens: result ? result.gens : publicUser(user).gens });
    },

    'GET /api/ai/status': async () => {
      return json({
        providers: {
          doubao: !!ARK_API_KEY,
          modelscope: !!MODELSCOPE_API_KEY,
          zhipu: !!ZHIPU_API_KEY,
          deepseek: !!DEEPSEEK_API_KEY,
        },
      });
    },

    'POST /api/ai/prompt': async (request, body) => {
      const user = await requireUser(request);
      if (!DEEPSEEK_API_KEY) throw new AppError('ai_not_configured', 503);
      const text = String(body.text ?? '').replace(/\s+/g, ' ').trim();
      if (!text || text.length > 200) throw new AppError('invalid_input', 400);
      const prompt = await withQuota(user.id, 'prompt', AI_PROMPT_DAILY_LIMIT, () => deepseekPrompt(text));
      return json({ provider: 'deepseek', model: DEEPSEEK_MODEL, prompt });
    },

    'POST /api/ai/image': async (request, body) => {
      const user = await requireUser(request);
      if (!ARK_API_KEY) throw new AppError('ai_not_configured', 503);
      const prompt = String(body.prompt ?? '').replace(/\s+/g, ' ').trim();
      if (prompt.length < 3 || prompt.length > 1500) throw new AppError('invalid_input', 400);
      const out = await withQuota(user.id, 'image', AI_IMAGE_DAILY_LIMIT, () => arkImage(prompt));
      return json({ provider: 'doubao', model: ARK_IMAGE_MODEL, mime: out.mime, b64: out.b64 });
    },

    'POST /api/ai/image/modelscope': async (request, body) => {
      const user = await requireUser(request);
      if (!MODELSCOPE_API_KEY) throw new AppError('ai_not_configured', 503);
      const prompt = String(body.prompt ?? '').replace(/\s+/g, ' ').trim();
      if (prompt.length < 3 || prompt.length > 1500) throw new AppError('invalid_input', 400);
      const taskId = await withQuota(user.id, 'image', AI_IMAGE_DAILY_LIMIT, () => modelscopeSubmit(prompt));
      return json({ provider: 'modelscope', model: MODELSCOPE_IMAGE_MODEL, task_id: taskId });
    },

    'GET /api/ai/image/modelscope/task': async (request) => {
      await requireUser(request);
      if (!MODELSCOPE_API_KEY) throw new AppError('ai_not_configured', 503);
      const id = new URL(request.url).searchParams.get('id') ?? '';
      if (!/^[A-Za-z0-9_-]{6,100}$/.test(id)) throw new AppError('invalid_input', 400);
      const out = await modelscopePoll(id);
      if (out.pending) return json({ status: 'pending' });
      return json({ status: 'succeed', mime: out.mime, b64: out.b64 });
    },

    'POST /api/ai/image/zhipu': async (request, body) => {
      const user = await requireUser(request);
      if (!ZHIPU_API_KEY) throw new AppError('ai_not_configured', 503);
      const prompt = String(body.prompt ?? '').replace(/\s+/g, ' ').trim();
      if (prompt.length < 3 || prompt.length > 1500) throw new AppError('invalid_input', 400);
      const out = await withQuota(user.id, 'image', AI_IMAGE_DAILY_LIMIT, () => zhipuImage(prompt));
      return json({ provider: 'zhipu', model: ZHIPU_IMAGE_MODEL, mime: out.mime, b64: out.b64 });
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
      const body = method === 'POST'
        ? await readJson(request, path === '/api/auth/profile' ? PROFILE_BODY_LIMIT_BYTES : BODY_LIMIT_BYTES)
        : {};
      return await handler(request, body);
    } catch (error) {
      if (error instanceof AppError) {
        if (error.url) return json({ error: error.code, url: error.url }, error.status);
        return errorJson(error.code, error.status);
      }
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
