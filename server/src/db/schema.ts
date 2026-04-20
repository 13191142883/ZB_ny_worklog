export const CREATE_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL UNIQUE,
  password    TEXT NOT NULL,
  dept        TEXT DEFAULT '能源事业部',
  type        TEXT DEFAULT 'member',
  status      TEXT DEFAULT 'pending',
  created_at  TEXT DEFAULT (datetime('now','localtime')),
  updated_at  TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS projects (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  color       TEXT DEFAULT '#94a3b8',
  category    TEXT DEFAULT '项目',
  region      TEXT DEFAULT '',
  project_code TEXT,
  client      TEXT,
  status      TEXT DEFAULT '进行中',
  created_by  INTEGER REFERENCES users(id),
  created_at  TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS week_plans (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  week_no     INTEGER NOT NULL,
  year        INTEGER NOT NULL,
  week_label  TEXT,
  date_range  TEXT,
  content     TEXT DEFAULT '',
  review      TEXT,
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT,
  created_at  TEXT DEFAULT (datetime('now','localtime')),
  UNIQUE(user_id, year, week_no)
);

CREATE TABLE IF NOT EXISTS plan_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id     INTEGER NOT NULL REFERENCES week_plans(id),
  project_id  INTEGER NOT NULL REFERENCES projects(id),
  tasks       TEXT NOT NULL DEFAULT '[]',
  done        TEXT NOT NULL DEFAULT '[]',
  carryover   TEXT,
  sort_order  INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS daily_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  project_id  INTEGER REFERENCES projects(id),
  work_type   TEXT DEFAULT '项目',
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

CREATE INDEX IF NOT EXISTS idx_logs_user_date ON daily_logs(user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_logs_project ON daily_logs(project_id);

CREATE TABLE IF NOT EXISTS project_members (
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (project_id, user_id)
);

CREATE TABLE IF NOT EXISTS llm_config (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  provider    TEXT NOT NULL DEFAULT 'deepseek',
  base_url    TEXT NOT NULL DEFAULT 'https://api.deepseek.com',
  model       TEXT NOT NULL DEFAULT 'deepseek-chat',
  api_key     TEXT NOT NULL DEFAULT '',
  is_active   INTEGER DEFAULT 1,
  remark      TEXT,
  created_at  TEXT DEFAULT (datetime('now','localtime')),
  updated_at  TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS prompts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  description TEXT,
  system_prompt TEXT NOT NULL,
  variables   TEXT DEFAULT '[]',
  is_active   INTEGER DEFAULT 1,
  version     INTEGER DEFAULT 1,
  updated_by  INTEGER REFERENCES users(id),
  updated_at  TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS week_reviews (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  year        INTEGER NOT NULL,
  week_no     INTEGER NOT NULL,
  review      TEXT NOT NULL,
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT DEFAULT (datetime('now','localtime')),
  UNIQUE(user_id, year, week_no)
);
`;

export const SEED_PROMPTS_SQL = `
INSERT OR IGNORE INTO prompts (slug, name, description, system_prompt, variables) VALUES
('daily_log_parse', '日志解析', '将自然语言工作描述解析为结构化日志',
'你是工作日志解析助手。用户用自然语言描述工作内容，你需要解析为结构化JSON。
已知项目库：{{project_list}}
本周计划：{{week_plan}}
当前用户：{{user_name}}

请输出JSON数组，每个元素包含：
- project_id: 匹配的项目ID（没有匹配则为null）
- content: 工作内容描述
- hours: 预估工时（小时）
- progress: 完成进度百分比（0-100，不确定则为null）
- problem: 遇到的问题（没有则为空字符串）
- followup: 后续计划（没有则为空字符串）

只输出JSON，不要其他内容。',
'["project_list","week_plan","user_name"]'),

('week_summary', '周总结生成', '根据本周日志生成周总结',
'你是工作周报生成助手。根据用户本周的工作日志，生成一份简洁的周工作总结。
用户：{{user_name}}
本周日志：{{week_logs}}

请按项目分组总结，突出完成的关键工作和遇到的问题。输出纯文本。',
'["user_name","week_logs"]'),

('plan_suggest', '周计划建议', '根据历史数据建议下周计划',
'你是工作计划助手。根据用户的历史工作记录和未完成任务，建议下周工作计划。
用户：{{user_name}}
上周计划完成情况：{{last_week_plan}}
未完成任务：{{carryover_tasks}}

请输出JSON数组，每个元素包含：
- project_id: 项目ID
- tasks: 建议任务列表（字符串数组）

只输出JSON，不要其他内容。',
'["user_name","last_week_plan","carryover_tasks"]'),

('project_summary', '项目进展总结', '根据项目工作日志生成进展摘要',
'你是项目进展分析助手。根据提供的项目工作日志，用3-5句话简要总结：
1. 项目当前整体进展与完成情况
2. 主要成果或关键里程碑
3. 存在的问题或待解决事项

输出纯文本，简洁专业，不要使用列表格式。',
'[]');
`;
