# 工作日志系统 — Claude Code 开发计划（修订版）

## 1. 技术选型

| 层次 | 选型 | 说明 |
|------|------|------|
| 前端框架 | **UniApp + Vue 3 + TypeScript** | 编译为微信小程序，保持 Vue 3 开发体验 |
| 状态管理 | Pinia | 沿用 ref/computed 模式 |
| UI 组件 | **uv-ui / uni-ui** | UniApp 生态移动端组件库 |
| 后端框架 | Fastify + TypeScript | handler 模式与 Electron 主进程一致 |
| 数据库 | SQLite + better-sqlite3 | 沿用，10人团队足够 |
| AI 调用 | **可配置多 Provider** | 移植 llm_client.py 模式到 TypeScript |
| 支持模型 | DeepSeek / Qwen / Ollama / 自定义 | OpenAI 兼容格式统一适配 |
| 提示词 | **后台可配置** | 存数据库，管理端可编辑 |
| 认证 | JWT + bcrypt | |
| 部署 | 云服务器，Fastify 提供 API | 小程序直连后端 API |

### 与现有项目的技术对齐

```
Electron 主进程 handler    →  Fastify handler（模式一致）
Vue 3 渲染进程             →  UniApp Vue 3 页面（语法一致）
Pinia store                →  Pinia store（完全一致）
SQLite + schema.ts         →  SQLite + schema.ts（完全一致）
llm_client.py 6-provider   →  llm_client.ts 同样模式（TypeScript 移植）
prompts/*.txt              →  数据库 prompts 表 + 管理界面
```

## 2. 项目结构

```
team-worklog/
├── server/                        # 后端
│   ├── src/
│   │   ├── index.ts               # Fastify 启动入口
│   │   ├── handlers/
│   │   │   ├── auth.handler.ts    # 注册/登录/JWT
│   │   │   ├── user.handler.ts    # 用户管理/审批
│   │   │   ├── project.handler.ts # 项目库 CRUD
│   │   │   ├── plan.handler.ts    # 周计划 CRUD
│   │   │   ├── log.handler.ts     # 日志 CRUD
│   │   │   ├── review.handler.ts  # 负责人评价
│   │   │   ├── ai.handler.ts      # AI 日志解析（调用 llm_client）
│   │   │   └── config.handler.ts  # 系统配置管理（提示词/模型）
│   │   ├── llm/
│   │   │   ├── llm_client.ts      # ★ 多 Provider LLM 客户端
│   │   │   └── providers.ts       # Provider 默认配置
│   │   ├── db/
│   │   │   ├── schema.ts
│   │   │   ├── migrate.ts
│   │   │   └── queries.ts
│   │   └── middleware/
│   │       └── auth.ts
│   ├── package.json
│   └── tsconfig.json
│
├── miniapp/                       # 微信小程序（UniApp）
│   ├── src/
│   │   ├── App.vue
│   │   ├── main.ts
│   │   ├── pages.json             # UniApp 页面路由配置
│   │   ├── manifest.json          # 小程序配置（AppID 等）
│   │   ├── stores/
│   │   │   ├── auth.store.ts
│   │   │   ├── log.store.ts
│   │   │   ├── plan.store.ts
│   │   │   └── project.store.ts
│   │   ├── pages/
│   │   │   ├── login/
│   │   │   │   └── index.vue      # 登录注册
│   │   │   ├── today/
│   │   │   │   └── index.vue      # 今天（录入 + AI解析）
│   │   │   ├── week/
│   │   │   │   └── index.vue      # 本周（计划 + 总结）
│   │   │   ├── projects/
│   │   │   │   └── index.vue      # 我的项目
│   │   │   ├── admin-approval/
│   │   │   │   └── index.vue      # 审批
│   │   │   ├── admin-team/
│   │   │   │   └── index.vue      # 团队总览
│   │   │   └── admin-projects/
│   │   │       └── index.vue      # 项目全景
│   │   ├── components/
│   │   │   ├── LogCard.vue
│   │   │   ├── PlanCard.vue
│   │   │   ├── AiInput.vue
│   │   │   └── WeekBar.vue
│   │   └── api/
│   │       └── request.ts         # uni.request 封装（自动带 JWT）
│   ├── package.json
│   └── vite.config.ts
│
├── shared/                        # 前后端共享
│   └── types.ts
│
├── config/
│   └── default.json               # 系统配置
└── CLAUDE.md
```

## 3. 数据库设计（7张表）

在原有 5 张表基础上，新增 LLM 配置表和提示词表：

```sql
-- ============ 原有 5 张表保持不变 ============

-- 用户表
CREATE TABLE users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL UNIQUE,
  password    TEXT NOT NULL,
  dept        TEXT DEFAULT '能源事业部',
  type        TEXT DEFAULT 'member',       -- member / admin
  status      TEXT DEFAULT 'pending',      -- pending / active / inactive
  created_at  TEXT DEFAULT (datetime('now','localtime')),
  updated_at  TEXT DEFAULT (datetime('now','localtime'))
);

-- 项目表
CREATE TABLE projects (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  color       TEXT DEFAULT '#94a3b8',
  status      TEXT DEFAULT '进行中',
  created_by  INTEGER REFERENCES users(id),
  created_at  TEXT DEFAULT (datetime('now','localtime'))
);

-- 周计划表
CREATE TABLE week_plans (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  week_no     INTEGER NOT NULL,
  year        INTEGER NOT NULL,
  week_label  TEXT,
  date_range  TEXT,
  review      TEXT,
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT,
  created_at  TEXT DEFAULT (datetime('now','localtime')),
  UNIQUE(user_id, year, week_no)
);

-- 周计划-项目子任务
CREATE TABLE plan_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id     INTEGER NOT NULL REFERENCES week_plans(id),
  project_id  INTEGER NOT NULL REFERENCES projects(id),
  tasks       TEXT NOT NULL DEFAULT '[]',
  done        TEXT NOT NULL DEFAULT '[]',
  carryover   TEXT,
  sort_order  INTEGER DEFAULT 0
);

-- 每日日志
CREATE TABLE daily_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  project_id  INTEGER REFERENCES projects(id),
  log_date    TEXT NOT NULL,
  content     TEXT NOT NULL,
  hours       REAL DEFAULT 4,
  progress    INTEGER,
  tags        TEXT DEFAULT '[]',
  problem     TEXT DEFAULT '',
  followup    TEXT DEFAULT '',
  created_at  TEXT DEFAULT (datetime('now','localtime')),
  updated_at  TEXT DEFAULT (datetime('now','localtime'))
);

CREATE INDEX idx_logs_user_date ON daily_logs(user_id, log_date);
CREATE INDEX idx_logs_project ON daily_logs(project_id);

-- ============ 新增 2 张表 ============

-- LLM 配置表（管理员可切换模型）
CREATE TABLE llm_config (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  provider    TEXT NOT NULL DEFAULT 'deepseek',
                -- deepseek / qwen / ollama / openai / custom
  base_url    TEXT NOT NULL DEFAULT 'https://api.deepseek.com',
  model       TEXT NOT NULL DEFAULT 'deepseek-chat',
  api_key     TEXT NOT NULL DEFAULT '',
  is_active   INTEGER DEFAULT 1,           -- 当前启用的配置
  remark      TEXT,
  created_at  TEXT DEFAULT (datetime('now','localtime')),
  updated_at  TEXT DEFAULT (datetime('now','localtime'))
);

-- 提示词模板表（管理员可编辑）
CREATE TABLE prompts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,          -- 标识符
                -- daily_log_parse: 日志解析
                -- week_summary:   周总结生成
                -- plan_suggest:   周计划建议
  name        TEXT NOT NULL,                 -- 显示名称
  description TEXT,                          -- 用途说明
  system_prompt TEXT NOT NULL,               -- system prompt 模板
  variables   TEXT DEFAULT '[]',             -- 可注入变量列表 JSON
                -- 如 ["project_list", "week_plan", "user_name"]
  is_active   INTEGER DEFAULT 1,
  version     INTEGER DEFAULT 1,
  updated_by  INTEGER REFERENCES users(id),
  updated_at  TEXT DEFAULT (datetime('now','localtime'))
);
```

## 4. LLM 客户端（TypeScript 移植）

从你的 Python `llm_client.py` 移植到 TypeScript，保持相同的 6 Provider 架构：

```typescript
// server/src/llm/providers.ts

export const PROVIDER_DEFAULTS: Record<string, ProviderConfig> = {
  deepseek: {
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    format: 'openai',     // OpenAI 兼容格式
  },
  qwen: {
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode',
    model: 'qwen-plus',
    format: 'openai',
  },
  ollama: {
    baseUrl: 'http://localhost:11434',
    model: 'qwen2.5:7b',
    format: 'openai',
  },
  openai: {
    baseUrl: 'https://api.openai.com',
    model: 'gpt-4o',
    format: 'openai',
  },
  anthropic: {
    baseUrl: 'https://api.anthropic.com',
    model: 'claude-sonnet-4-20250514',
    format: 'anthropic',  // Anthropic 原生格式
  },
  custom: {
    baseUrl: '',
    model: '',
    format: 'openai',
  },
};
```

```typescript
// server/src/llm/llm_client.ts
// 核心接口：从数据库读配置 → 调用对应 Provider → 返回结果

export async function callLLM(
  systemPrompt: string,
  userMessage: string,
  options?: { temperature?: number; maxTokens?: number }
): Promise<string> {
  // 1. 从 llm_config 表读取当前启用的配置
  // 2. 根据 provider 选择调用格式（openai / anthropic）
  // 3. 统一返回 text 内容
}
```

## 5. 提示词管理

提示词存在数据库里，支持模板变量动态注入：

```
模板内容（prompts.system_prompt）中用 {{变量名}} 占位：

"你是工作日志解析助手。用户用自然语言描述工作，你解析为结构化JSON。
已知项目库：{{project_list}}
本周计划：{{week_plan}}
当前用户：{{user_name}}
输出JSON数组..."

调用时动态替换：
  {{project_list}} → 从 projects 表实时查询
  {{week_plan}}    → 从 plan_items 表实时查询
  {{user_name}}    → 当前登录用户
```

管理端提供提示词编辑界面：
- 选择提示词模板（日志解析 / 周总结生成 / 周计划建议）
- 编辑 system prompt 内容
- 预览可用变量列表
- 版本记录（每次修改 version +1）

## 6. 开发步骤（Claude Code 指令）

### Phase 1：项目骨架（第1天）

```bash
cc "创建 team-worklog 项目，monorepo 结构：
    - server/：Fastify + TypeScript + better-sqlite3
    - miniapp/：UniApp + Vue 3 + TypeScript（目标平台微信小程序）
    - shared/：共享类型定义
    搭好目录结构，配置 package.json、tsconfig、vite.config。
    miniapp 用 @dcloudio/uni-app + vite 初始化。
    server 配置 cors 允许小程序域名。"
```

### Phase 2：后端基础（第1-2天）

```bash
cc "实现后端基础设施：
    - db/schema.ts：7张表的建表SQL
    - db/migrate.ts：自动建表（检测不存在则创建）
    - middleware/auth.ts：JWT 验证
    - handlers/auth.handler.ts：注册(status=pending)/登录(JWT)/token刷新
    - handlers/user.handler.ts：审批/用户列表/停用启用
    接口路径：POST /api/auth/register, POST /api/auth/login,
              GET /api/users, PUT /api/users/:id/approve"
```

### Phase 3：LLM 客户端 + 提示词（第2天）

```bash
cc "实现 LLM 调用层和提示词管理：
    - llm/providers.ts：6个 Provider 默认配置
    - llm/llm_client.ts：统一调用接口，从 llm_config 表读配置
      OpenAI 格式和 Anthropic 格式两个分支
      参考项目 procurement-analyzer/scripts/llm_client.py 的设计模式
    - handlers/config.handler.ts：
      GET/PUT /api/config/llm — LLM 配置读写
      GET/PUT /api/config/prompts — 提示词模板读写
    - db 初始化时插入默认提示词（daily_log_parse, week_summary, plan_suggest）
    - 提示词支持 {{variable}} 模板变量动态替换"
```

### Phase 4：核心业务接口（第2-3天）

```bash
cc "实现核心业务 handler：
    - project.handler.ts：项目 CRUD + 按用户使用频率排序
    - plan.handler.ts：周计划 CRUD + 自动带入上周未完成 + 负责人评价
    - log.handler.ts：日志 CRUD + 按日期/项目查询 + 统计汇总
    - review.handler.ts：评价提交，关联到 week_plans.review
    - ai.handler.ts：
      1. 从 prompts 表取 daily_log_parse 模板
      2. 注入当前用户的项目库和本周计划
      3. 调用 llm_client.callLLM()
      4. 解析返回的 JSON 数组
      5. 返回结构化日志条目"
```

### Phase 5：小程序 - 登录+录入（第3-4天）

```bash
cc "实现小程序核心页面：
    - api/request.ts：uni.request 封装，自动带 JWT，baseURL 可配置
    - pages/login/index.vue：登录注册页，Vant/uni-ui 组件
    - pages/today/index.vue：成员录入主页面
      折叠式周计划 + AI输入框 + 今日记录列表
    - components/AiInput.vue：文本输入 + 语音（wx.startRecord）+ AI解析
    - components/LogCard.vue：日志卡片，内联编辑/删除
    - stores/auth.store.ts：登录态 + 角色判断
    - pages.json 配置 tabBar（今天/本周/项目）"
```

### Phase 6：小程序 - 分析+管理（第4-5天）

```bash
cc "实现小程序其余页面：
    - pages/week/index.vue：本周计划 + 完成率 + 历史周报
    - pages/projects/index.vue：我的项目列表 + 项目时间线
    - pages/admin-approval/index.vue：审批页面
    - pages/admin-team/index.vue：团队总览 + 成员详情 + 写评价
    - pages/admin-projects/index.vue：项目全景
    - 根据 auth.store 中的 type 字段控制 tabBar 显示
      member：今天/本周/项目
      admin：审批/团队/项目"
```

### Phase 7：联调部署（第5-6天）

```bash
cc "联调和部署：
    - 写数据迁移脚本：从现有 Excel 导入历史数据
    - 微信小程序真机调试
    - 后端部署脚本（pm2 或 systemd）
    - 配置微信小程序服务器域名（request合法域名）
    - 管理端增加 LLM 配置界面和提示词编辑界面
    - 错误处理：网络异常、AI解析失败兜底"
```

## 7. CLAUDE.md

```markdown
# team-worklog

能源事业部工作日志管理系统 — 微信小程序

## 技术栈
- 小程序端：UniApp + Vue 3 + TypeScript + Pinia
- 后端：Fastify + TypeScript + better-sqlite3
- AI：可配置多 Provider（DeepSeek/Qwen/Ollama/OpenAI/Anthropic/自定义）
  参考 procurement-analyzer/scripts/llm_client.py 的多 Provider 模式

## 架构约定
- 后端 handler 模式：src/handlers/xxx.handler.ts 注册到 Fastify
- 前端 store 模式：Pinia + ref/computed
- 数据库：SQLite，schema 在 server/src/db/schema.ts
- 类型共享：shared/types.ts
- LLM 配置存数据库 llm_config 表，管理端可切换
- 提示词存数据库 prompts 表，支持 {{variable}} 模板变量
- API 路径：/api/auth/*, /api/users/*, /api/projects/*, /api/plans/*,
           /api/logs/*, /api/config/*

## 关键文件
- server/src/llm/llm_client.ts — 多 Provider LLM 调用
- server/src/handlers/ai.handler.ts — 日志 AI 解析
- server/src/handlers/config.handler.ts — 系统配置管理
- miniapp/src/pages/today/index.vue — 成员录入主页面
- miniapp/src/components/AiInput.vue — AI 输入框

## LLM Provider 切换
管理端 → 系统设置 → LLM 配置
支持：deepseek / qwen / ollama / openai / anthropic / custom
所有 Provider 统一走 OpenAI 兼容格式（Anthropic 单独适配）

## 提示词管理
管理端 → 系统设置 → 提示词模板
可编辑模板：daily_log_parse / week_summary / plan_suggest
变量：{{project_list}} {{week_plan}} {{user_name}}

## 运行
- 后端开发：cd server && npm run dev
- 小程序开发：cd miniapp && npm run dev:mp-weixin
- 小程序构建：cd miniapp && npm run build:mp-weixin
  → 输出到 miniapp/dist/build/mp-weixin，用微信开发者工具打开
```

## 8. 注意事项

1. **UniApp + Vue 3** 是关键选择 — 你的 Vue 3 经验直接复用，
   编写 .vue 文件和普通 Vue 项目几乎一样，编译时自动转换为小程序代码。

2. **微信小程序不能直接调 LLM API** — 必须通过你自己的后端中转，
   小程序 → Fastify → LLM Provider。这也是为什么 LLM 配置放在后端数据库里。

3. **提示词动态注入** — 每次调用 AI 解析时，从 prompts 表取模板，
   用用户实际的项目库和周计划替换 {{变量}}，再发给 LLM。
   换了模型效果不好时，管理员可以直接在小程序里改提示词调优。

4. **语音录入** — 微信小程序原生支持 wx.startRecord + wx.stopRecord，
   录音后调微信语音转文字 API（或对接讯飞等），文字结果送 AI 解析。

5. **小程序审核** — 需要有营业执照和 AppID，
   服务器域名需在小程序后台配置为合法请求域名（HTTPS）。
