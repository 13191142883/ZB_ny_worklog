/**
 * 导入正式立项项目 + 归并现有日志
 * 用法: npx tsx scripts/import-formal-projects.ts
 */
import Database from 'better-sqlite3'

const db = new Database('./data/worklog.db')
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

// 加字段（如果不存在）
try { db.prepare('ALTER TABLE projects ADD COLUMN project_code TEXT').run() } catch {}
try { db.prepare('ALTER TABLE projects ADD COLUMN client TEXT').run() } catch {}

// ============ 60 个正式立项项目 ============
const formalProjects = [
  { name: '复杂环境下配电网台区保护技术研究', client: '内蒙古东部电力有限公司经济技术研究院', code: '18-NY-03' },
  { name: '基于多源数据融合及配电台区拓扑识别的精益线损管控关键技术研究', client: '内蒙古东部电力有限公司经济技术研究院', code: '20-NY-01' },
  { name: '晋北1000千伏变电站主变扩建工程', client: '华雁智能科技（集团）股份有限公司', code: '21-NY-07' },
  { name: '晋中1000千伏变电站主变扩建工程', client: '华雁智能科技（集团）股份有限公司', code: '21-NY-08' },
  { name: '晋北500KV厂区扩建项目', client: '华雁智能科技（集团）股份有限公司', code: '21-NY-10' },
  { name: '晋中、晋北1000KV新增工程', client: '华雁智能科技（集团）股份有限公司', code: '22-NY-01' },
  { name: '基于电场检测的电力电缆故障诊断关键技术研究项目', client: '内蒙古东部电力有限公司兴安供电公司', code: '22-NY-16' },
  { name: '基于多端协同的变电站运行数字化物理平台技术研究', client: '长治供电公司（龙为）', code: '22-NY-17' },
  { name: '标签自动打印系统技术服务', client: '长治供电公司', code: '22-NY-19' },
  { name: '工单异常告警自动化流程机器人技术服务', client: '长治供电公司', code: '22-NY-22' },
  { name: '批量换表全流程自动化机器人技术服务', client: '长治供电公司', code: '22-NY-23' },
  { name: '2023年售电基础数据采集及数据分析技术支持服务项目', client: '国网山西综合能源服务有限公司', code: '23-NY-01' },
  { name: '多谱段光谱视频智能巡检技术研究', client: '浙江安吉通用电力发展有限公司', code: '23-NY-02' },
  { name: '榆林市公安局网安项目', client: '榆林市公安局', code: '23-NY-03' },
  { name: '智能化生产指挥决策系统软件测试项目', client: '泰豪软件股份有限公司', code: '23-NY-09' },
  { name: '基于边缘计算的分布式能源智能管控技术及应用', client: '运城供电公司（龙为）', code: '23-NY-05' },
  { name: '基于模型驱动的变电站边缘计算融合技术研究', client: '长治供电公司', code: '23-NY-04' },
  { name: '声学成像仪设备检测', client: '山西电科院（郑州精铖）', code: '23-NY-08' },
  { name: '用电现场检查服务平台测试', client: '太原灵图科技有限公司', code: '23-NY-10' },
  { name: '国网长治供电公司23年群众创新项目', client: '长治供电公司（合邦）', code: '23-NY-06' },
  { name: '国网长治供电公司23年科技骨干创新项目', client: '长治供电公司（合邦）', code: '23-NY-07' },
  { name: '专变用户用电异常监测模块', client: '太原灵图科技有限公司', code: '23-NY-11' },
  { name: '数字化营销动态全景监测系统建设', client: '太原灵图科技有限公司', code: '23-NY-12' },
  { name: '客户服务过程管控网格化强前端大后台建设', client: '太原灵图科技有限公司', code: '23-NY-13' },
  { name: '国网山西电力朔州供电公司-2023年RPA个性化场景建设-业务运营项目', client: '朔州供电公司', code: '23-NY-14' },
  { name: '国网山西电力大同供电公司-2024年RPA个性化场景建设-业务运营项目', client: '大同供电公司', code: '23-NY-15' },
  { name: '国网山西电力运城供电公司-2023年RPA个性化场景建设-业务运营项目', client: '运城供电公司（合邦）', code: '23-NY-16' },
  { name: '国网朔州供电公司RPA电网营销数字化管理应用', client: '朔州供电公司（灵图）', code: '23-NY-17' },
  { name: '国网山西营销服务中心2023年营销业务管理助手', client: '太原灵图科技有限公司', code: '24-NY-01' },
  { name: '2023年长治营销业务RPA服务运营体系数字化建设', client: '长治供电公司（前景无忧）', code: '24-NY-02' },
  { name: '基于智能拟态技术的场景融合交互式培训模式研究', client: '吕梁供电公司', code: '24-NY-03' },
  { name: '变电站GIS设备亚健康状态重点监护关键技术研究与应用', client: '朔州供电公司', code: '24-NY-04' },
  { name: '国网长治供电公司2024年科技骨干创新项目', client: '长治供电公司', code: '24-NY-05' },
  { name: '国网长治供电公司2024年群众性创新项目', client: '长治供电公司', code: '24-NY-06' },
  { name: '国网山西大同供电公司2024年RPA个性化场景建设项目', client: '大同供电公司', code: '24-NY-07' },
  { name: '国网山西吕梁供电公司2024年营销RPA个性化场景建设', client: '吕梁供电公司（龙为）', code: '24-NY-08' },
  { name: '国网山西电力运城供电公司2024年RPA个性化场景运营', client: '运城供电公司（东润）', code: '24-NY-09' },
  { name: '国网山西电力运城供电公司2024年RPA个性化场景运营（第二批）', client: '运城供电公司（东润）', code: '24-NY-13' },
  { name: '国网太原供电公司2024年RPA多专业应用业务运营项目', client: '太原供电公司', code: '24-NY-12' },
  { name: '国网山西电力长治站变压器声纹项目', client: '浙江讯飞智能', code: '24-NY-14' },
  { name: '国网山西吕梁供电公司2024年数字化审计建模设计技术支持服务', client: '吕梁供电公司（上海颐坤）', code: '24-NY-15' },
  { name: '北京化工大学工业传声器采购合同', client: '北京化工大学', code: '24-NY-16' },
  { name: '基于深度学习的变电设备超声局放声纹人工智能识别及故障诊断技术研究', client: '浙江讯飞智能科技有限公司（蒙东电科院）', code: '24-NY-17' },
  { name: '基于人工智能声学的输电线路绝缘子放电特征分析及轻量化机载监测设备研制', client: '浙江讯飞智能科技有限公司（蒙东兴安盟）', code: '24-NY-18' },
  { name: '标准作业票卡包智能语音识别服务', client: '科大讯飞股份有限公司', code: '24-NY-19' },
  { name: '国网山西电力朔州供电公司-2024年RPA场景落地支撑及新场景运营', client: '朔州供电公司（合邦）', code: '24-NY-11' },
  { name: '国网朔州供电公司-2025年RPA场景落地支撑及新场景运营-业务运营项目', client: '朔州供电公司', code: '25-NY-03' },
  { name: '国网运城供电公司2025年营销系统基础及跨专业数据质量合规性管理服务', client: '运城供电公司', code: '25-NY-05' },
  { name: '国网临汾供电公司2025年流程优化技术服务', client: '临汾供电公司（积成电子）', code: '25-NY-06' },
  { name: '国网长治供电公司2025年RPA运维', client: '长治供电公司', code: '25-NY-07' },
  { name: '国网山西吕梁供电公司2025年数智审计能力提升业务技术支持服务', client: '吕梁供电公司（龙为）', code: '25-NY-08' },
  { name: '国网山西电力阳泉供电公司-2025年人工智能场景运维-业务运营项目', client: '阳泉供电公司', code: '25-NY-09' },
  { name: '国网太原供电公司2025年基于数字化员工机器人的电力智能平台应用支撑业务运营项目', client: '太原供电公司（龙为）', code: '25-NY-10' },
  { name: '国网吕梁供电公司2025年95598工单业务运营技术支持服务', client: '吕梁供电公司', code: '25-NY-11' },
  { name: '国网大同供电公司-2025年人工智能个性化场景建设业务支撑-业务运营项目', client: '大同供电公司（前景无忧）', code: '25-NY-01' },
  { name: '国网大同供电公司-2025年大数据监测场景大屏展示业务支撑-业务运营项目', client: '大同供电公司（前景无忧）', code: '25-NY-12' },
  { name: '国网大同供电公司-2025年运营监测大厅运营业务支撑-业务运营项目', client: '大同供电公司（前景无忧）', code: '25-NY-13' },
  { name: '国网运城供电公司-2025年RPA个性化场景运营项目-业务运营项目', client: '运城供电公司（汇能）', code: '25-NY-04' },
  { name: '国网阳泉供电公司-2025年12个人工智能场景运维-业务运营项目', client: '阳泉供电公司', code: '25-NY-14' },
  { name: '国网太原供电公司2025年RPA多专业应用业务运营项目', client: '太原供电公司', code: '25-NY-18' },
  { name: '国网山西技培中心行知楼101大数据中心教育培训管控平台改造-系统模块实施服务', client: '国电南瑞南京控制系统有限公司', code: '25-NY-20' },
  { name: '风机叶片裂纹监测与预警改造', client: '河北华电尚义风力发电有限公司', code: '25-NY-26' },
]

// ============ 非正式名 → 正式项目编号 映射 ============
// 每条规则：[正式项目code, 匹配的非正式项目名关键词列表]
const mappingRules: [string, string[]][] = [
  // 长治 RPA 运维
  ['25-NY-07', ['25年长治营销RPA', '25 年长治营销', '国网长治2025年营销RPA', '长治RPA', '25年长治营销RPA运维']],
  ['24-NY-02', ['2023年长治营销业务RPA', '长治营销部RPA看板']],

  // 长治群创/科技骨干
  ['24-NY-05', ['国网长治供电公司2024年科技骨干', '长治科技项目']],
  ['24-NY-06', ['国网长治供电公司2024年群众', '长治群创科技项目', '长治群创项目', '24年长治群创']],
  ['23-NY-06', ['23年群众创新', '23-24年群创项目', '23年及24年长治群创']],

  // 长治边缘计算
  ['23-NY-04', ['长治项目-边缘计算']],

  // 长治声纹
  ['24-NY-14', ['国网长治变压器声纹', '国网山西电力长治站变压器声纹']],

  // 大同 RPA
  ['25-NY-01', ['25年大同数字化RPA', '大同RPA项目', '大同供电所RPA场景']],
  ['25-NY-12', ['大同26年大数据分析', '大同大厅运维']],  // 25年大数据大屏
  ['24-NY-07', ['国网山西大同供电公司2024年RPA']],
  ['23-NY-15', ['国网山西电力大同供电公司-2024年RPA个性化场景建设']],

  // 阳泉 RPA
  ['25-NY-09', ['25年阳泉数字化RPA', '阳泉RPA', '国网阳泉RPA项目', '阳泉RPA相关']],
  ['25-NY-14', ['阳泉计量资产管理', '阳泉计量项目', '阳泉可视化展示']],

  // 运城 RPA
  ['25-NY-04', ['25年运城数字化RPA', '25年运城RPA', '运城数字化RPA', '运城25年RPA项目']],
  ['25-NY-05', ['国网运城供电公司2025年营销系统', '25年运城审计项目', '运城26年供指项目', '26年运城全县域', '26年全县域日常维护', '26年供指全县域', '运城26年全县域']],
  ['24-NY-09', ['国网山西电力运城供电公司2024年RPA个性化场景运营']],
  ['23-NY-05', ['基于边缘计算的分布式能源']],

  // 朔州 RPA
  ['25-NY-03', ['25年朔州数字化RPA', '国网朔州RPA运维', '朔州科技项目']],
  ['24-NY-11', ['国网山西电力朔州供电公司-2024年RPA']],

  // 太原 RPA
  ['25-NY-10', ['太供2025年RPA', '太供RPA项目', '太供RPA', '太原RPA项目', '国网太原2024年RPA多专业']],
  ['25-NY-18', ['国网太原供电公司2025年RPA多专业']],
  ['24-NY-12', ['国网太原供电公司2024年RPA多专业']],

  // 太原供电需求开发（归到太原RPA）
  ['25-NY-10', ['太供发测需求', '太供数据汇总需求', '太供需求开发', '太供智能体', '太供项目合同核对', '太供项目小需求', '太原供电公司程序使用', '太原供电公司需求程序']],

  // 吕梁审计
  ['25-NY-08', ['国网吕梁2025年数字化审计', '吕梁数字化审计', '智能审计产品', '数智审计产品', '国网运城2025年数字化审计']],
  ['24-NY-15', ['国网吕梁2024年数字化审计', '吕梁科技项目']],
  ['24-NY-08', ['吕梁RPA', '吕梁营销RPA', '吕梁供指中心']],
  ['25-NY-11', ['国网吕梁供电公司2025年95598']],

  // 临汾
  ['25-NY-06', ['24年临汾数字化RPA']],

  // 蒙东电科院
  ['24-NY-17', ['蒙东电科院科技项目', '蒙东电科院项目', '蒙东科技项目']],

  // 风机
  ['25-NY-26', ['冀北风机监测']],

  // 安吉
  ['23-NY-02', ['安吉科技项目']],

  // 技培中心
  ['25-NY-20', ['技培中心展厅项目', '技培中心项目', '电科院技培中心']],

  // 运城设计院等
  ['23-NY-05', ['运城设计院项目', '运城设计院需求', '运城设计院角色', '运城智能体']],

  // 晋中RPA
  ['26-NY-晋中', []], // 暂无编号，跳过

  // 电科院配电/暖通
  ['配电', ['电科院配电实验室', '电科院配电室防护', '配电实验中心', '配电实验室项目']],
  ['暖通', ['电科院暖通改造']],
]

// ============ 执行 ============

// 1. 插入正式项目
const colors = ['#4f96e8', '#4caf50', '#ff9800', '#e65c5c', '#9c27b0', '#00bcd4', '#795548', '#607d8b']
const insertProject = db.prepare(
  "INSERT INTO projects (name, project_code, client, category, color) VALUES (?, ?, ?, '已立项项目', ?)"
)
const codeToId = new Map<string, number>()

console.log('=== 导入正式立项项目 ===')
let imported = 0

db.transaction(() => {
  for (let i = 0; i < formalProjects.length; i++) {
    const fp = formalProjects[i]
    // 检查是否已存在
    const existing = db.prepare('SELECT id FROM projects WHERE project_code = ?').get(fp.code) as { id: number } | undefined
    if (existing) {
      codeToId.set(fp.code, existing.id)
      continue
    }
    const color = colors[i % colors.length]
    const result = insertProject.run(fp.name, fp.code, fp.client, color)
    codeToId.set(fp.code, result.lastInsertRowid as number)
    imported++
  }
})()
console.log(`导入 ${imported} 个正式项目（共 ${formalProjects.length} 个）`)

// 2. 归并日志
console.log('\n=== 归并日志 ===')

const updateLog = db.prepare('UPDATE daily_logs SET project_id = ? WHERE project_id = ?')
const archiveProject = db.prepare("UPDATE projects SET status = '已归档' WHERE id = ?")

let totalMigrated = 0
const migrationLog: string[] = []

db.transaction(() => {
  for (const [code, keywords] of mappingRules) {
    if (!keywords.length) continue
    const targetId = codeToId.get(code)
    if (!targetId) continue

    const targetProject = db.prepare('SELECT name FROM projects WHERE id = ?').get(targetId) as { name: string }

    for (const kw of keywords) {
      // 找到匹配的旧项目
      const oldProjects = db.prepare('SELECT id, name FROM projects WHERE name LIKE ? AND id != ?').all(`%${kw}%`, targetId) as { id: number; name: string }[]

      for (const old of oldProjects) {
        const logCount = db.prepare('SELECT COUNT(*) as c FROM daily_logs WHERE project_id = ?').get(old.id) as { c: number }
        if (logCount.c > 0) {
          updateLog.run(targetId, old.id)
          totalMigrated += logCount.c
          migrationLog.push(`  ${old.name} (${logCount.c}条) → [${code}] ${targetProject.name}`)
        }
        archiveProject.run(old.id)
      }
    }
  }
})()

console.log(`归并 ${totalMigrated} 条日志：`)
for (const line of migrationLog) {
  console.log(line)
}

// 3. 统计结果
console.log('\n=== 最终统计 ===')
const stats = db.prepare(`
  SELECT p.category, COUNT(DISTINCT p.id) as projects,
         (SELECT COUNT(*) FROM daily_logs l WHERE l.project_id = p.id) as has_logs
  FROM projects p
  WHERE p.status != '已归档'
  GROUP BY p.category
`).all() as any[]

const activeProjects = db.prepare("SELECT COUNT(*) as c FROM projects WHERE status != '已归档'").get() as { c: number }
const archivedProjects = db.prepare("SELECT COUNT(*) as c FROM projects WHERE status = '已归档'").get() as { c: number }
const formalCount = db.prepare("SELECT COUNT(*) as c FROM projects WHERE project_code IS NOT NULL").get() as { c: number }

console.log(`活跃项目: ${activeProjects.c}`)
console.log(`已归档（被合并）: ${archivedProjects.c}`)
console.log(`有编号的正式项目: ${formalCount.c}`)

// 4. 列出未被映射的已立项项目
console.log('\n=== 未映射到正式项目的（保留原样） ===')
const unmapped = db.prepare(`
  SELECT p.name, COUNT(l.id) as logs
  FROM projects p
  LEFT JOIN daily_logs l ON l.project_id = p.id
  WHERE p.category = '已立项项目' AND p.project_code IS NULL AND p.status != '已归档'
  GROUP BY p.id
  ORDER BY logs DESC
`).all() as any[]
for (const p of unmapped) {
  console.log(`  ${p.name} (${p.logs}条日志)`)
}
