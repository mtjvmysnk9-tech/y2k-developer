# 千禧显影机（Y2K Expression Developer）交付包

把想说的话冲印成一张 Y2K（千禧年）风格的图，或把一张照片一键变成千禧 CCD。带登录：游客一键进入 / 用户名 + 密码注册登录；管理员后台只看「谁登录过、每个人生成了几次」，看不到用户输入的文字和生成的图片。前端是静态站点（GitHub Pages），后端是 Supabase 免费版 Edge Function（单文件接口，函数名 `y2k`），数据存 PostgreSQL。

## 线上地址

- **网站**：`https://mtjvmysnk9-tech.github.io/y2k-developer/`
- **管理后台**：`https://mtjvmysnk9-tech.github.io/y2k-developer/admin.html`
- **接口**：`https://fqbkcxyojogknhbashng.supabase.co/functions/v1/y2k`（健康检查：`.../y2k/api/health`）

## 管理员

- 账号：`admin`
- 初始口令：`y2k-admin-2026`

## 目录结构

| 路径 | 内容 |
| --- | --- |
| `index.html` | 主页面：登录 → 显影（写一句话 / 传张照片）· 记录 · 我的 |
| `admin.html` | 管理后台：登录名单 + 每人生成次数 + 今日统计 |
| `css/style.css` | 蓝白 App 风格样式（卡片、底部标签栏） |
| `js/poster.js` | 本机海报引擎：5 种变体、铬字排版、颗粒 / 扫描线 / 日期戳 |
| `js/ccd.js` | 照片 CCD 滤镜 + AI 图合成（底部裁水印、字幕叠放） |
| `js/ai.js` | AI 插画通道：翻译 → FLUX.1-schnell → Pollinations 兜底（402 自动排队） |
| `js/api.js` / `js/config.js` | 接口封装 / 接口地址 |
| `js/app.js` / `js/admin.js` | 主页面交互 / 后台交互 |
| `supabase/y2k-schema.sql` | 建表脚本（含管理员种子） |
| `supabase/y2k-function.ts` | Edge Function 单文件源码（部署时文件名 `index.ts`） |
| `DEPLOY.md` | 部署手册（Supabase 两步 + GitHub 建仓库） |

## 隐私边界

- 前端只上报「生成了一次」计数：`POST /api/gen` 不带任何文字或图片；输入的文字、上传的照片、生成的图片都只留在浏览器里。
- 后台接口只返回：昵称、游客/账号、生成次数、注册时间、最近活跃、最近生成；不存也不返回任何内容。
- 显影记录（缩略图）只存本机 localStorage，最多 10 张，清空本机数据即删除。

## 本地运行（可选）

```
cd y2k-developer
python -m http.server 8787 --bind 127.0.0.1
```

另开终端起本地接口（内存模式，关掉即清空）：

```
Y2K_PORT=8789 deno run --allow-net --allow-env supabase/y2k-function.ts
```

浏览器打开 `http://127.0.0.1:8787/index.html?api=http://127.0.0.1:8789`（`?api=` 只用于本地联调，线上不带）。
