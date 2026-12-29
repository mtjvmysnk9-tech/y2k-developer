-- 千禧显影机 · Supabase 数据库结构
-- 用法：Supabase 控制台 → SQL Editor → New query → 整段粘贴 → Run
-- 只存「登录名单 + 昵称头像 + 每人生成次数」。不存任何输入文字、生成图片。

create schema if not exists app;

create table if not exists app.y2k_users (
  id bigserial primary key,
  kind text not null check (kind in ('guest', 'account')),
  username text unique,
  pass_hash text,
  name text not null,
  avatar text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  gens integer not null default 0,
  last_gen_at timestamptz
);

create table if not exists app.y2k_sessions (
  id bigserial primary key,
  token_hash text not null unique,
  user_id bigint not null references app.y2k_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists y2k_sessions_user_idx on app.y2k_sessions (user_id);

create table if not exists app.y2k_admins (
  id bigserial primary key,
  username text not null unique,
  pass_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists app.y2k_admin_sessions (
  id bigserial primary key,
  token_hash text not null unique,
  admin_id bigint not null references app.y2k_admins(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists app.y2k_daily (
  day date primary key,
  gens integer not null default 0
);

-- 初始管理员：admin / y2k-admin-2026
-- （想改密码：重新生成 pbkdf2 哈希后 update app.y2k_admins set pass_hash = '...' where username = 'admin';）
insert into app.y2k_admins (username, pass_hash)
values ('admin', 'pbkdf2$120000$XFHho246GMtWDcZcgI8N6Q==$67215042aa3a2b6fa67fb8450edb172933ace9d9a36ef624248a4250ee0af795')
on conflict (username) do nothing;

-- 旧库升级（新版 y2k 函数启动时也会自动执行，重复运行无副作用）：
-- 1) 用户表补「头像」列
alter table app.y2k_users add column if not exists avatar text;

-- 2) 每个用户每天用 AI 模型（豆包/DeepSeek）的次数（用来限额，不存内容）
create table if not exists app.y2k_ai_usage (
  user_id bigint not null references app.y2k_users(id) on delete cascade,
  day date not null,
  kind text not null,
  count integer not null default 0,
  primary key (user_id, day, kind)
);
