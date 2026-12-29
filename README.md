# 千禧显影机（Y2K Expression Developer）交付包

把想说的话冲印成一张 Y2K（千禧年）风格的图，或把一张照片一键变成千禧 CCD。带登录：游客一键进入 / 用户名 + 密码注册登录，游客和账号都能在「我的 → 编辑资料」里改自己的昵称和头像（16 个预设头像或上传照片）；**管理员用管理员账号在同一个登录框登录，就直接进入管理后台**（登录名单 + 每人生成次数），看不到用户输入的文字和生成的图片。只有一个页面：前端是静态站点（GitHub Pages），后端是 Supabase 免费版 Edge Function（单文件接口，函数名 `y2k`），数据存 PostgreSQL。

## 线上地址

- **网站（唯一入口）**：`https://mtjvmysnk9-tech.github.io/y2k-developer/`
- **接口**：`https://fqbkcxyojogknhbashng.supabase.co/functions/v1/y2k`（健康检查：`.../y2k/api/health`）

## AI 出图通道（都由后端代理，密钥只放 Supabase Secrets）

1. **绘图指令**：直接用你写的那句话当关键词——「帮我生成一张 Y2K 风格的图片，我的关键词是：<你写的句子>」+ 英文风格词，不改写、不换主体（写小猫就会画小猫）
2. **出图**（服务器配了哪家的密钥就按顺序用哪家）：`ARK_API_KEY` 豆包 Seedream（火山方舟，约 0.13 元/张）→ `MODELSCOPE_API_KEY` ModelScope 免费模型（默认 `Tongyi-MAI/Z-Image-Turbo`，免费池排队 1–9 分钟，页面分次来查任务）→ `ZHIPU_API_KEY` 智谱 CogView-3-Flash（免费，秒出；生成的图先由服务器分路取回，取不到就让浏览器直接下）
3. 一家出图密钥都没配才走免费公共通道（FLUX 公共空间 → Pollinations 公共算力，慢且糊）；配了密钥后自动优先用，不用改前端
4. 某家欠费 / 免费额度用完 / Key 不对时：后端返回具体原因（`ark_billing`、`ark_quota`、`zhipu_auth`、`ms_auth` …），页面立刻换下一家并在图下小字注明，例如「AI 生成 · 智谱 CogView 在线生成…（豆包欠费，已跳过）」；所有在线模型都没成时直接在图上显示「没画出来 · 豆包欠费」这类提示，**不会**悄悄换成公共糊图；上游没出图不计入当日次数；充值/补 Key 后下一次冲印自动用回
5. 文字模式只有 AI 插画一个结果区：绘制中显示「智谱绘制中…」等状态，画好自动出现；每人的 AI 每日上限默认 30 张图（`AI_IMAGE_DAILY_LIMIT` 可改）

## 管理员

- 账号：`admin`
- 初始口令：`y2k-admin-2026`
- 用法：打开网站 → 在登录框填管理员账号密码 → 登录 → 直接进入管理后台

## 目录结构

| 路径 | 内容 |
| --- | --- |
| `index.html` | 唯一页面：登录 → 显影（写一句话 / 传张照片）· 记录 · 我的；管理员登录后同一页面显示管理后台 |
| `css/style.css` | 蓝白 App 风格样式（卡片、底部标签栏） |
| `js/poster.js` | 海报绘制工具库：排版、贴纸、颗粒 / 扫描线 / 日期戳（照片 CCD 与 AI 成品合成共用） |
| `js/ccd.js` | 照片 CCD 滤镜 + AI 图合成（铺满、底部字幕、日期戳） |
| `js/ai.js` | AI 插画通道：用户原话 + Y2K 风格词拼成绘图指令 → 在线出图（豆包 / ModelScope / 智谱，按已配置的顺序）→ 一家都没配才走公共通道；欠费/额度原因会显性提示并跳过 |
| `js/api.js` / `js/config.js` | 接口封装 / 接口地址 |
| `js/app.js` | 页面交互：登录注册、编辑资料（昵称 + 头像）、显影、记录、我的、管理后台 |
| `supabase/y2k-schema.sql` | 建表脚本（含管理员种子） |
| `supabase/y2k-function.ts` | Edge Function 单文件源码（部署时文件名 `index.ts`） |
| `DEPLOY.md` | 部署手册（Supabase 两步 + GitHub 建仓库） |

## 隐私边界

- 前端只上报「生成了一次」计数：`POST /api/gen` 不带任何文字或图片；上传的照片只在本机处理。
- 点「冲印」时，那一句话会经后端发给 AI 模型（豆包 / ModelScope / 智谱）用来画图，后端不保存文字、不保存生成的图片；后台接口只返回：昵称、头像、游客/账号、生成次数、注册时间、最近活跃、最近生成。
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
