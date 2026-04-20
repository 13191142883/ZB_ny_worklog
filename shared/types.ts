// ============ 数据库模型 ============

export interface User {
  id: number
  name: string
  phone: string
  password: string
  dept: string
  type: 'member' | 'admin' | 'super_admin'
  status: 'pending' | 'active' | 'inactive'
  created_at: string
  updated_at: string
}

export interface Project {
  id: number
  name: string
  color: string
  category: string
  region: string | null   // 地市/区域
  project_code: string | null
  client: string | null
  status: string
  created_by: number
  created_at: string
}

export interface WeekPlan {
  id: number
  user_id: number
  week_no: number
  year: number
  week_label: string | null
  date_range: string | null
  review: string | null
  reviewed_by: number | null
  reviewed_at: string | null
  created_at: string
}

export interface PlanItem {
  id: number
  plan_id: number
  project_id: number
  tasks: string // JSON array
  done: string  // JSON array
  carryover: string | null
  sort_order: number
}

export interface DailyLog {
  id: number
  user_id: number
  project_id: number | null
  work_type: string
  log_date: string
  content: string
  hours: number
  progress: number | null
  tags: string  // JSON array
  problem: string
  followup: string
  admin_comment?: string
  created_at: string
  updated_at: string
}

export interface LLMConfig {
  id: number
  provider: 'deepseek' | 'qwen' | 'ollama' | 'openai' | 'anthropic' | 'custom'
  base_url: string
  model: string
  api_key: string
  is_active: number
  remark: string | null
  created_at: string
  updated_at: string
}

export interface Prompt {
  id: number
  slug: string
  name: string
  description: string | null
  system_prompt: string
  variables: string // JSON array
  is_active: number
  version: number
  updated_by: number | null
  updated_at: string
}

// ============ API 通用 ============

export interface ApiResponse<T = unknown> {
  code: number
  message: string
  data: T
}

// ============ Auth ============

export interface LoginRequest {
  phone: string
  password: string
}

export interface LoginResponse {
  token: string
  user: Omit<User, 'password'>
}

export interface RegisterRequest {
  name: string
  phone: string
  password: string
  dept?: string
}
