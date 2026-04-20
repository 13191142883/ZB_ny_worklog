/**
 * 从 Excel 导入历史工作日志数据
 * 用法: npx tsx scripts/import-excel.ts <excel文件路径>
 */
import { getDb } from '../src/db/migrate.js'
import bcrypt from 'bcrypt'
import XLSX from 'xlsx'
const { readFile, utils } = XLSX

const filePath = process.argv[2]
if (!filePath) {
  console.error('用法: npx tsx scripts/import-excel.ts <excel文件路径>')
  process.exit(1)
}

const wb = readFile(filePath)
const db = getDb()

// 提取人员名（去掉sheet名前面的数字序号）
const memberNames = wb.SheetNames.map(name => {
  return name.replace(/^\d+/, '').trim()
})
console.log(`发现 ${memberNames.length} 个成员:`, memberNames.join(', '))

// 默认密码
const defaultPassword = await bcrypt.hash('123456', 10)

// 1. 创建用户
const insertUser = db.prepare(
  "INSERT OR IGNORE INTO users (name, phone, password, type, status) VALUES (?, ?, ?, 'member', 'active')"
)
const userMap = new Map<string, number>()

for (let i = 0; i < memberNames.length; i++) {
  const name = memberNames[i]
  const phone = `138${String(i + 1).padStart(8, '0')}` // 生成唯一手机号

  // 检查是否已存在
  const existing = db.prepare('SELECT id FROM users WHERE name = ?').get(name) as { id: number } | undefined
  if (existing) {
    userMap.set(name, existing.id)
    console.log(`  用户 ${name} 已存在 (id=${existing.id})`)
  } else {
    const result = insertUser.run(name, phone, defaultPassword)
    userMap.set(name, result.lastInsertRowid as number)
    console.log(`  创建用户 ${name} (phone=${phone}, 密码=123456)`)
  }
}

// 2. 从日志中提取项目名称
const projectSet = new Set<string>()

for (const sheetName of wb.SheetNames) {
  const sheet = wb.Sheets[sheetName]
  const rows = utils.sheet_to_json<string[]>(sheet, { header: 1 })

  for (const row of rows) {
    const content = String(row[3] || '')
    // 匹配 "项目名称：xxx" 或 "项目名称: xxx"
    const matches = content.matchAll(/项目名称[：:]\s*(.+)/g)
    for (const m of matches) {
      let projectName = m[1].trim()
      // 清理项目名
      projectName = projectName.replace(/\s*$/, '').replace(/\n.*/, '')
      if (projectName && projectName.length < 50) {
        projectSet.add(projectName)
      }
    }
  }
}

// 3. 创建项目
const projectColors = ['#4f96e8', '#4caf50', '#ff9800', '#e65c5c', '#9c27b0', '#00bcd4', '#795548', '#607d8b']
const insertProject = db.prepare(
  'INSERT OR IGNORE INTO projects (name, color) VALUES (?, ?)'
)
const projectMap = new Map<string, number>()

const projectNames = Array.from(projectSet).sort()
console.log(`\n发现 ${projectNames.length} 个项目`)

for (let i = 0; i < projectNames.length; i++) {
  const name = projectNames[i]
  const existing = db.prepare('SELECT id FROM projects WHERE name = ?').get(name) as { id: number } | undefined
  if (existing) {
    projectMap.set(name, existing.id)
  } else {
    const color = projectColors[i % projectColors.length]
    const result = insertProject.run(name, color)
    projectMap.set(name, result.lastInsertRowid as number)
  }
}
console.log('项目列表:')
for (const [name, id] of projectMap) {
  console.log(`  [${id}] ${name}`)
}

// 4. 导入日志
const insertLog = db.prepare(`
  INSERT INTO daily_logs (user_id, project_id, log_date, content, hours, problem, followup)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`)

let logCount = 0

function matchProject(content: string): number | null {
  const m = content.match(/项目名称[：:]\s*(.+)/)
  if (!m) return null
  const rawName = m[1].trim().replace(/\s*$/, '').replace(/\n.*/, '')
  // 精确匹配
  if (projectMap.has(rawName)) return projectMap.get(rawName)!
  // 模糊匹配
  for (const [name, id] of projectMap) {
    if (rawName.includes(name) || name.includes(rawName)) return id
  }
  return null
}

function extractHours(content: string): number {
  const m = content.match(/耗时[：:]\s*(\d+)h/i)
  if (m) return Number(m[1])
  return 4 // 默认4小时
}

function extractProblem(content: string): string {
  const m = content.match(/问题记录[：:]\s*(.+?)(?:\n|$)/s)
  if (m && m[1].trim() !== '无') return m[1].trim()
  return ''
}

const importLogs = db.transaction(() => {
  for (const sheetName of wb.SheetNames) {
    const memberName = sheetName.replace(/^\d+/, '').trim()
    const userId = userMap.get(memberName)
    if (!userId) continue

    const sheet = wb.Sheets[sheetName]
    const rows = utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false })

    for (const row of rows) {
      const dateVal = row[2]
      const content = String(row[3] || '').trim()

      if (!dateVal || !content || content === 'nan') continue

      // 解析日期
      let logDate: string
      const dateStr = String(dateVal).trim()
      if (dateStr === '日期' || dateStr === 'nan') continue
      const isoMatch = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
      const slashMatch = dateStr.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/)
      const dateMatch = isoMatch || slashMatch
      if (dateMatch) {
        logDate = `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`
      } else if (dateStr.match(/^\d+$/)) {
        const d = new Date((Number(dateStr) - 25569) * 86400000)
        logDate = d.toISOString().slice(0, 10)
      } else {
        continue
      }

      // 可能一天有多条内容（按序号分段）
      const segments = content.split(/(?=\d+\.\s*项目名称)/).filter(s => s.trim())

      for (const seg of segments) {
        const projectId = matchProject(seg)
        const hours = extractHours(seg)
        const problem = extractProblem(seg)

        // 提取任务内容
        const taskMatch = seg.match(/任务内容[：:]\s*(.+?)(?=\s*(耗时|问题记录|成果|$))/s)
        const logContent = taskMatch ? taskMatch[1].trim() : seg.replace(/^\d+\.\s*/, '').trim()

        // 检查是否已存在
        const exists = db.prepare(
          'SELECT id FROM daily_logs WHERE user_id = ? AND log_date = ? AND content = ?'
        ).get(userId, logDate, logContent)

        if (!exists && logContent) {
          insertLog.run(userId, projectId, logDate, logContent, hours, problem, '')
          logCount++
        }
      }
    }
  }
})

importLogs()

// 5. 导入周计划和评价
let planCount = 0

const importPlans = db.transaction(() => {
  for (const sheetName of wb.SheetNames) {
    const memberName = sheetName.replace(/^\d+/, '').trim()
    const userId = userMap.get(memberName)
    if (!userId) continue

    const sheet = wb.Sheets[sheetName]
    const rows = utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false })

    for (const row of rows) {
      const weekCol = String(row[0] || '').trim()
      const planContent = String(row[1] || '').trim()
      const review = String(row[6] || '').trim()

      const weekMatch = weekCol.match(/第(\d+)周/)
      if (!weekMatch) continue

      const weekNo = Number(weekMatch[1])
      const year = 2026

      // 检查是否已存在
      const exists = db.prepare(
        'SELECT id FROM week_plans WHERE user_id = ? AND year = ? AND week_no = ?'
      ).get(userId, year, weekNo) as { id: number } | undefined

      if (!exists && (planContent || review)) {
        const weekLabel = `2026年第${weekNo}周`
        const result = db.prepare(
          'INSERT INTO week_plans (user_id, week_no, year, week_label, review) VALUES (?, ?, ?, ?, ?)'
        ).run(userId, weekNo, year, weekLabel, (review && review !== 'nan') ? review : null)
        planCount++
      }
    }
  }
})

importPlans()

// 统计
const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }
const projectCount = db.prepare('SELECT COUNT(*) as c FROM projects').get() as { c: number }
const totalLogs = db.prepare('SELECT COUNT(*) as c FROM daily_logs').get() as { c: number }
const totalPlans = db.prepare('SELECT COUNT(*) as c FROM week_plans').get() as { c: number }

console.log(`\n=== 导入完成 ===`)
console.log(`用户: ${userCount.c}`)
console.log(`项目: ${projectCount.c}`)
console.log(`日志: ${totalLogs.c} (本次新增 ${logCount})`)
console.log(`周计划: ${totalPlans.c} (本次新增 ${planCount})`)
