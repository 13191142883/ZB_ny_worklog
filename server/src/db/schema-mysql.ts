export const CREATE_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  name        VARCHAR(255) NOT NULL,
  phone       VARCHAR(50) NOT NULL UNIQUE,
  password    VARCHAR(255) NOT NULL,
  dept        VARCHAR(100) DEFAULT '能源事业部',
  type        VARCHAR(20) DEFAULT 'member',
  status      VARCHAR(20) DEFAULT 'pending',
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  name        VARCHAR(255) NOT NULL,
  color       VARCHAR(20) DEFAULT '#94a3b8',
  category    VARCHAR(50) DEFAULT '项目',
  region      VARCHAR(100) DEFAULT '',
  project_code VARCHAR(100),
  client      VARCHAR(255),
  status      VARCHAR(50) DEFAULT '进行中',
  created_by  INT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS week_plans (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  user_id     INT NOT NULL,
  week_no     INT NOT NULL,
  year        INT NOT NULL,
  week_label  VARCHAR(50),
  date_range  VARCHAR(100),
  content     TEXT,
  review      TEXT,
  reviewed_by INT,
  reviewed_at TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  summary     TEXT,
  UNIQUE KEY uk_user_week (user_id, year, week_no),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS plan_items (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  plan_id     INT NOT NULL,
  project_id  INT NOT NULL,
  tasks       TEXT NOT NULL,
  done        TEXT NOT NULL,
  carryover   TEXT,
  sort_order  INT DEFAULT 0,
  FOREIGN KEY (plan_id) REFERENCES week_plans(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS daily_logs (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  user_id     INT NOT NULL,
  project_id  INT,
  work_type   VARCHAR(50) DEFAULT '项目',
  log_date    DATE NOT NULL,
  content     TEXT NOT NULL,
  hours       DECIMAL(5,2) DEFAULT 4,
  progress    INT,
  tags        TEXT,
  problem     TEXT,
  followup    TEXT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  admin_comment TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX IF NOT EXISTS idx_logs_user_date ON daily_logs(user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_logs_project ON daily_logs(project_id);

CREATE TABLE IF NOT EXISTS project_members (
  project_id  INT NOT NULL,
  user_id     INT NOT NULL,
  PRIMARY KEY (project_id, user_id),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS llm_config (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  provider    VARCHAR(50) NOT NULL DEFAULT 'deepseek',
  base_url    VARCHAR(500) NOT NULL DEFAULT 'https://api.deepseek.com',
  model       VARCHAR(100) NOT NULL DEFAULT 'deepseek-chat',
  api_key     VARCHAR(500) NOT NULL DEFAULT '',
  is_active   TINYINT DEFAULT 1,
  remark      VARCHAR(500),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prompts (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  slug        VARCHAR(50) NOT NULL UNIQUE,
  name        VARCHAR(100) NOT NULL,
  description VARCHAR(500),
  system_prompt TEXT NOT NULL,
  variables   TEXT,
  is_active   TINYINT DEFAULT 1,
  version     INT DEFAULT 1,
  updated_by  INT,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS week_reviews (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  user_id     INT NOT NULL,
  year        INT NOT NULL,
  week_no     INT NOT NULL,
  review      TEXT NOT NULL,
  reviewed_by INT,
  reviewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_week_review (user_id, year, week_no),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

export const SEED_PROMPTS_SQL = `
INSERT IGNORE INTO prompts (slug, name, description, system_prompt, variables) VALUES
('daily_log_parse', '日志解析', '将自然语言工作描述解析为结构化日志',
'你是工作日志解析助手。用户用自然语言描述工作内容，你需要解析为结构化JSON。\n已知项目库：{{project_list}}\n本周计划：{{week_plan}}\n当前用户：{{user_name}}\n\n请输出JSON数组，每个元素包含：\n- project_id: 匹配的项目ID（没有匹配则为null）\n- content: 工作内容描述\n- hours: 预估工时（小时）\n- progress: 完成进度百分比（0-100，不确定则为null）\n- problem: 遇到的问题（没有则为空字符串）\n- followup: 后续计划（没有则为空字符串）\n\n只输出JSON，不要其他内容。',
'["project_list","week_plan","user_name"]'),

('week_summary', '周总结生成', '根据本周日志生成周总结',
'你是工作周报生成助手。根据用户本周的工作日志，生成一份简洁的周工作总结。\n用户：{{user_name}}\n本周日志：{{week_logs}}\n\n请按项目分组总结，突出完成的关键工作和遇到的问题。输出纯文本。',
'["user_name","week_logs"]'),

('plan_suggest', '周计划建议', '根据历史数据建议下周计划',
'你是工作计划助手。根据用户的历史工作记录和未完成任务，建议下周工作计划。\n用户：{{user_name}}\n上周计划完成情况：{{last_week_plan}}\n未完成任务：{{carryover_tasks}}\n\n请输出JSON数组，每个元素包含：\n- project_id: 项目ID\n- tasks: 建议任务列表（字符串数组）\n\n只输出JSON，不要其他内容。',
'["user_name","last_week_plan","carryover_tasks"]'),

('project_summary', '项目进展总结', '根据项目工作日志生成进展摘要',
'你是项目进展分析助手。根据提供的项目工作日志，用3-5句话简要总结：\n1. 项目当前整体进展与完成情况\n2. 主要成果或关键里程碑\n3. 存在的问题或待解决事项\n\n输出纯文本，简洁专业，不要使用列表格式。',
'[]');
`;
