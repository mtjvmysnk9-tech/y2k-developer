# 千禧显影机 · 部署手册

分三块：**接口 + 数据库**（Supabase，用已有的项目 `fqbkcxyojogknhbashng`，不用新建项目）、**网页**（GitHub Pages，Agent 来推）、**线上复验**（Agent 来做）。

---

## 第 1 步：建数据库表（约 1 分钟）

1. 浏览器打开 https://supabase.com/dashboard/project/fqbkcxyojogknhbashng/sql/new （没登录就先登录）。
2. 打开本项目的 `supabase/y2k-schema.sql`，全选复制，粘贴进编辑器。
3. 点右下角 **Run**（或 Ctrl+Enter）。

✅ 成功标志：下方提示 **"Success. No rows returned"**。

> 这一步只新建 5 张 `app.y2k_*` 表，并写入初始管理员；不会动这个项目里已有的其他数据。

## 第 2 步：部署接口函数 `y2k`（约 2 分钟）

1. 左侧栏点 **Edge Functions** → 点 **Deploy a new function** → 选 **Via Editor**。
2. **Function name** 必须填 **`y2k`**（小写，不能改）。
3. **代码文件名必须是 `index.ts`**：左侧 FILES 面板里的文件名要是 `index.ts`。
   如果不是，鼠标移到文件名上 → **···**（或右键）→ **Rename** → 改成 `index.ts`。
4. 编辑器里的默认代码**全选删除**，打开本项目的 `supabase/y2k-function.ts`，全选复制，粘贴进编辑器。
5. 如果创建窗口或部署页有 **Verify JWT** 开关，**关掉**；
   没有的话，部署完成后进函数页 **Settings** 标签，把 **Verify JWT** 关掉并保存。
6. 点 **Deploy**，等 30–60 秒。

✅ 成功标志：浏览器打开
`https://fqbkcxyojogknhbashng.supabase.co/functions/v1/y2k/api/health`
看到 `{"ok":true,"db":true,"time":"..."}`。（直接打开接口地址不是网站，显示 JSON 属正常。）

> 报错 `Entrypoint path does not exist … /source/index.ts` = 第 3 条没做到：代码文件不叫 `index.ts`。把文件重命名再 Deploy，代码内容不用动。
> 打开健康检查是 401 或 `{"code":"UNAUTHORIZED_...`= Verify JWT 没关，回第 5 条。
> 本次新版函数（带「编辑资料」+ 豆包/DeepSeek/智谱/ModelScope 代理 + 欠费错误识别）Deploy 后会自动给数据库补上「头像」列和 AI 用量表，不需要再跑 SQL。

## 第 2.5 步：给 AI 模型配密钥（可选，约 2 分钟）

不配也能用（走免费公共通道，慢、质量一般）。配了之后自动优先用。出图渠道按下面顺序优先，配了哪家就用哪家；某家欠费/没额度/Key 不对会自动换下一家，并在图下小字注明（如「豆包欠费，已跳过」）：

| 出图渠道 | Secret 名 | 费用 | 速度 | 门槛 |
| --- | --- | --- | --- | --- |
| 豆包 Seedream（火山方舟） | `ARK_API_KEY` | 约 0.13 元/张，欠费会停 | 10 秒左右 | 火山引擎充值 |
| ModelScope 免费模型 | `MODELSCOPE_API_KEY` | 免费（每天登录送魔粒） | 免费池排队 1–9 分钟 | 绑定实名阿里云账号 |
| 智谱 CogView-3-Flash | `ZHIPU_API_KEY` | 免费 | 10–20 秒 | 手机号注册 |

另有 **DeepSeek（备用）**：`DEEPSEEK_API_KEY`。绘图指令现在直接用你写的那句话当关键词（「帮我画一张千禧年 Y2K 风格的精美插画，画面主题严格围绕这句话：「…」……」+ 详细风格要求），不再经过 DeepSeek 改写，不配也不影响出图。

**智谱 CogView-3-Flash（免费、秒出，最省事）**
1. 浏览器打开 https://bigmodel.cn ，点右上角**登录 / 注册**，用手机号注册并登录（如页面提示实名认证，按提示完成）。
2. 打开 https://bigmodel.cn/usercenter/proj-mgmt/apikeys （或登录后右上角头像 → **API Key**），点创建 / **添加新的 API Key**，复制这串 key。
   ⚠️ 要用标准 API 的 key，别用 Coding Plan（编程套餐）专用的 key。
3. 回到 Supabase 项目 → 左侧 **Edge Functions** → 点函数 **y2k** → **Secrets**（Manage secrets）→ 新增一行：Key 填 `ZHIPU_API_KEY`，Value 粘贴这串 key → **Save**。

**豆包 Seedream（出图，按量付费）**
1. 浏览器打开 https://ark.volcengine.com/region:cn-beijing/apikey ，用火山引擎账号登录。
2. 页面上点 **创建 API Key**，复制生成的那串 key。
   如果控制台提示还没开通模型：到左侧「开通管理」里开通 **Doubao-Seedream** 图像模型（按量计费，约 0.13 元/张）。
3. 回到 Supabase 项目 → 左侧 **Edge Functions** → 点函数 **y2k** → **Secrets**（Manage secrets）→ 新增一行：Key 填 `ARK_API_KEY`，Value 粘贴这串 key → **Save**。
4. 收到火山引擎「账号欠费 / 服务关停」通知时：打开火山引擎控制台 → 右上角**费用中心** → **充值**（10 元大约能画 75 张），充完下一次冲印自动恢复用豆包；不想充就用下面的免费渠道。

**ModelScope 免费模型（画质更好，但要绑定实名阿里云账号）**
1. 浏览器打开 https://modelscope.cn ，注册并登录。
2. 右上角头像 → **绑定阿里云账号** → 去阿里云授权（权限选「全部权限」；阿里云账号需已实名认证）。
3. 打开 https://modelscope.cn/my/settings/account 完成邮箱验证。
4. 打开 https://modelscope.cn/my/myaccesstoken → 新建访问令牌 → 复制 `ms-` 开头的这串。
5. Supabase → Edge Functions → y2k → Secrets → 新增 `MODELSCOPE_API_KEY` = 这串 `ms-…` → **Save**。

**DeepSeek（备用，不配也能出图）**
1. 浏览器打开 https://platform.deepseek.com/api_keys ，登录后点 **创建 API Key**，复制。
2. 同样的地方（Edge Functions → y2k → Secrets）新增：Key 填 `DEEPSEEK_API_KEY`，Value 粘贴 → **Save**。

✅ 成功标志：浏览器打开 `https://fqbkcxyojogknhbashng.supabase.co/functions/v1/y2k/api/ai/status`，看到类似 `{"providers":{"doubao":true,"modelscope":false,"zhipu":true,"deepseek":true}}`（doubao / modelscope / zhipu 哪项 true 就是哪家出图通道配好了；deepseek 是备用项，不影响出图）。

> 可选 Secret：`ARK_IMAGE_MODEL`（默认 `doubao-seedream-5-5-261028`）、`ARK_IMAGE_SIZE`（默认 `2K`）、`ZHIPU_IMAGE_MODEL`（默认 `cogview-3-flash`）、`ZHIPU_IMAGE_SIZE`（默认 `864x1152`）、`MODELSCOPE_IMAGE_MODEL`（默认 `Tongyi-MAI/Z-Image-Turbo`，想换 `Qwen/Qwen-Image` 等更慢更高清的模型就填对应模型 ID）、`AI_IMAGE_DAILY_LIMIT`（每人每天 AI 出图上限，默认 30）、`AI_PROMPT_DAILY_LIMIT`（备用润色接口每人每天上限，默认 120）、`ZHIPU_DL_PROXY_BASE`（智谱原图取不回来时的图片中转，默认 `https://wsrv.nl/?url=`）。改完 Secret 不用重新部署。

## 第 3 步：建 GitHub 仓库（约 1 分钟，Agent 推代码）

1. 浏览器打开 https://github.com/new （用你的账号 `mtjvmysnk9-tech` 登录）。
2. **Repository name** 填 `y2k-developer`，选 **Public**。
3. **不要勾** Add a README / .gitignore / license（保持空仓库）。
4. 点 **Create repository**。

✅ 成功标志：仓库页显示 "Quick setup"，地址栏是 `github.com/mtjvmysnk9-tech/y2k-developer`。
回一句「建好了」，Agent 会把代码推上去（`main` 分支给 GitHub Pages + `gh-pages` 分支），再线上复验：
`https://mtjvmysnk9-tech.github.io/y2k-developer/`。

## 管理员与使用

- 网站只有一个页面：`https://mtjvmysnk9-tech.github.io/y2k-developer/`
- 管理员账号：`admin`　初始口令：`y2k-admin-2026`
- 用法：打开网站 → 登录框填管理员账号密码 → 登录 → 同一页面直接显示管理后台（登录名单：昵称、游客/账号、生成次数、注册时间、最近活跃、最近生成 + 今日统计）；**看不到**任何用户输入的文字或生成的图片——这些数据从未发给服务器。普通用户和游客登录后只看到显影 / 记录 / 我的，没有后台入口。
- 改管理员口令：重新生成 pbkdf2 哈希（`pbkdf2$120000$盐$哈希`）后在 SQL Editor 执行
  `update app.y2k_admins set pass_hash = '...' where username = 'admin';`

## 常见问题

| 现象 | 原因与处理 |
| --- | --- |
| 健康检查提示 `{"ok":true,"db":false}` | 第 1 步建表没执行或没跑完。回 SQL Editor 重跑 `supabase/y2k-schema.sql`，不要改函数 |
| 登录报「连不上服务器」 | 函数 `y2k` 没部署好（404）或被 Verify JWT 拦住（401）。看健康检查地址返回什么 |
| 部署报错 `Entrypoint path does not exist … /source/index.ts` | 代码文件没叫 `index.ts`：FILES 面板里 Rename 成 `index.ts`（函数名仍叫 `y2k`），再 Deploy |
| 7 天没人使用，项目自动暂停 | 进 Supabase 控制台点 Restore / Resume project，数据不丢 |
| 改了接口/网页后怎么更新 | 接口：Edge Functions → y2k → 粘贴新的 `y2k-function.ts` → **Deploy updates**；网页：让 Agent 重新推两个分支 |
| 粘贴长代码时编辑器卡住 | 刷新页面再粘；仍不行就分两段粘贴，内容要完整 |
| 页面提示「豆包欠费」/ 收到火山引擎欠费短信 | 火山方舟账号余额 ≤ 0（免费额度或代金券用完后转为后付费，欠费会关停方舟模型服务）。打开火山引擎控制台 → 右上角**费用中心** → **充值**即可恢复（约 0.13 元/张）；不充就配免费的 `ZHIPU_API_KEY`（智谱）顶上去 |
| 页面提示「智谱 Key 错」「MS 未授权」 | `ZHIPU_API_KEY` 填错（或用了 Coding Plan 专用 key）；ModelScope 没绑定实名阿里云账号 / 没验证邮箱 / 令牌不是 `ms-` 开头。按第 2.5 步重做后改 Secret |

## 安全提醒

- 网站和后台都不需要 `service_role` key，也不要把 Database Password 发给任何人。
- 用户会话令牌存浏览器 localStorage（30 天有效），管理员会话 12 小时有效；数据库里只存令牌的 SHA-256 哈希和密码的 PBKDF2 哈希。
