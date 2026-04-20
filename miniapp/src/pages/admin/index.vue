<template>
  <view class="admin-page">
    <!-- 顶部 -->
    <view class="admin-header">
      <view>
        <text class="header-title">能源事业部 · 管理端</text>
        <text class="header-sub">{{ teamData?.week_label }} · {{ teamData?.date_range }} · {{ teamData?.member_count }}名成员</text>
      </view>
      <view class="admin-avatar">管</view>
    </view>

    <!-- ========== 团队 Tab：每日日志流 ========== -->
    <scroll-view v-if="activeTab === 'team'" scroll-y class="tab-content">
      <!-- 日期切换 -->
      <view class="date-nav">
        <text class="date-arrow" @tap="changeDate(-1)">←</text>
        <text class="date-title" @tap="showDateCal = true">{{ viewDateLabel }} ▼</text>
        <text class="date-arrow" :class="{ disabled: isToday }" @tap="changeDate(1)">→</text>
        <text v-if="!isToday" class="back-today" @tap="viewDate = todayStr">回今天</text>
      </view>

      <!-- 汇总 -->
      <view class="day-summary">
        <text class="summary-item">已交 {{ submittedCount }}/{{ dailyData?.members?.length || 0 }}人</text>
        <text class="summary-item">工时 {{ dayTotalHours }}h</text>
      </view>

      <!-- 按人分组的日志 -->
      <view v-for="m in dailyData?.members" :key="m.id" class="person-block">
        <view class="person-header">
          <view class="person-left" @tap="openMemberDetail(m)">
            <view class="person-avatar" :style="{ backgroundColor: memberColor(m.name) }">
              <text>{{ m.name.slice(0, 1) }}</text>
            </view>
            <view class="person-info">
              <text class="person-name">{{ m.name }}</text>
              <text v-if="m.log_count" class="person-stat">{{ m.total_hours }}h · {{ m.log_count }}条</text>
              <text v-else class="person-no-log">未提交</text>
            </view>
          </view>
          <text class="person-toggle" @tap="togglePerson(m.id)">{{ expandedPersons.has(m.id) ? '收起' : '展开' }}</text>
        </view>
        <view v-if="expandedPersons.has(m.id) && m.logs.length" class="person-logs">
          <view v-for="log in m.logs" :key="log.id" class="log-entry">
            <view class="log-entry-header">
              <text class="log-project">{{ log.project_name || '未分类' }}</text>
              <text class="log-hours">{{ log.hours }}h</text>
            </view>
            <text class="log-content">{{ log.content }}</text>
            <text v-if="log.problem" class="log-problem">问题：{{ log.problem }}</text>
          </view>
        </view>
        <view v-if="expandedPersons.has(m.id) && !m.logs.length" class="empty-mini">
          <text>当天无日志</text>
        </view>
      </view>
    </scroll-view>

    <!-- ========== 项目 Tab ========== -->
    <scroll-view v-if="activeTab === 'project' && !projectDetail" scroll-y class="tab-content">
      <!-- 搜索框 -->
      <input v-model="projectKeyword" class="project-search" placeholder="搜索项目名称…" />
      <!-- 分类 + 归档 筛选 -->
      <view class="project-filter-row">
        <text class="proj-chip" :class="{ active: projectCategoryFilter === '' }" @tap="projectCategoryFilter = ''">全部</text>
        <text v-for="t in projectWorkTypes" :key="t" class="proj-chip" :class="{ active: projectCategoryFilter === t }" @tap="projectCategoryFilter = t">{{ t }}</text>
        <text class="proj-chip archived-chip" :class="{ active: showArchivedStats }" @tap="toggleArchivedStats">归档</text>
      </view>
      <text class="project-count-label">共 {{ filteredProjectStats.length }} 个项目</text>
      <view v-for="p in filteredProjectStats" :key="p.id" class="project-stat-card" :style="{ borderLeftColor: p.color }">
        <view @tap="openProjectDetail(p.id)">
          <view class="project-stat-header">
            <view style="flex:1;min-width:0">
              <text v-if="p.project_code" class="project-stat-code">[{{ p.project_code }}]</text>
              <text class="project-stat-name">{{ p.name }}</text>
              <text class="project-stat-members">{{ p.members?.join('、') }} · {{ p.status }}</text>
            </view>
            <view class="project-stat-right">
              <text class="project-stat-hours" :style="{ color: p.color }">{{ p.total_hours }}h</text>
              <text class="project-stat-count">{{ p.member_count }}人参与</text>
            </view>
          </view>
          <view class="progress-bar-bg">
            <view class="progress-bar-fill" :style="{ width: progressWidth(p.total_hours) + '%', backgroundColor: p.color }" />
          </view>
        </view>
        <view class="project-card-actions">
          <text class="ai-inline-btn" :class="{ loading: projectSummaryLoading[p.id] }" @tap.stop="summarizeProject(p.id, p.name)">
            {{ projectSummaryLoading[p.id] ? '生成中...' : 'AI 总结' }}
          </text>
          <text class="detail-link" @tap.stop="openProjectDetail(p.id)">详情 →</text>
        </view>
        <view v-if="projectSummaries[p.id]" class="inline-summary">
          <text class="inline-summary-text">{{ projectSummaries[p.id] }}</text>
        </view>
      </view>
    </scroll-view>

    <!-- 项目详情 -->
    <scroll-view v-if="activeTab === 'project' && projectDetail" scroll-y class="tab-content">
      <view class="detail-back" @tap="projectDetail = null">
        <text>← 返回项目列表</text>
      </view>
      <view class="detail-header">
        <text v-if="projectDetail.project.project_code" class="detail-code">{{ projectDetail.project.project_code }}</text>
        <text class="detail-name">{{ projectDetail.project.name }}</text>
        <view class="detail-stats">
          <text class="detail-stat">{{ projectDetail.total_hours }}h</text>
          <text class="detail-stat-label">总工时</text>
          <text class="detail-stat">{{ projectDetail.member_count }}</text>
          <text class="detail-stat-label">参与人</text>
          <text class="detail-stat">{{ projectDetail.log_count }}</text>
          <text class="detail-stat-label">日志数</text>
        </view>
      </view>

      <!-- 参与人工时 -->
      <view class="detail-section">
        <text class="section-label">参与人工时</text>
        <view v-for="ms in projectDetail.member_stats" :key="ms.name" class="member-hour-row">
          <text class="member-hour-name" :style="{ color: memberColor(ms.name) }">{{ ms.name }}</text>
          <view class="member-hour-bar-bg">
            <view class="member-hour-bar" :style="{ width: (ms.total_hours / projectDetail.total_hours * 100) + '%', backgroundColor: memberColor(ms.name) }" />
          </view>
          <text class="member-hour-val">{{ ms.total_hours }}h</text>
        </view>
      </view>

      <!-- 日志时间线 -->
      <view class="detail-section">
        <text class="section-label">工作时间线</text>
        <view v-for="(logs, date) in projectDetail.timeline" :key="date" class="timeline-day">
          <text class="timeline-date">{{ date }}</text>
          <view v-for="log in logs" :key="log.id" class="timeline-log">
            <text class="timeline-user" :style="{ color: memberColor(log.user_name) }">{{ log.user_name }}</text>
            <text class="timeline-hours">{{ log.hours }}h</text>
            <text class="timeline-content">{{ log.content }}</text>
          </view>
        </view>
      </view>

      <!-- AI 汇总按钮 -->
      <view class="ai-summary-btn" @tap="aiSummarize">
        <text>{{ aiSummaryLoading ? '生成中...' : 'AI 自动汇总项目进展' }}</text>
      </view>
      <view v-if="aiSummaryText" class="ai-summary-card">
        <text class="ai-summary-title">AI 项目进展汇总</text>
        <text class="ai-summary-text">{{ aiSummaryText }}</text>
      </view>
    </scroll-view>

    <!-- ========== 统计 Tab ========== -->
    <scroll-view v-if="activeTab === 'overview'" scroll-y class="tab-content">
      <!-- 维度切换 -->
      <view class="stat-dim-bar">
        <text v-for="dim in statDims" :key="dim.key" class="stat-dim" :class="{ active: statDim === dim.key }" @tap="switchStatDim(dim.key)">{{ dim.label }}</text>
      </view>

      <!-- 时间导航 -->
      <view class="heatmap-nav">
        <text class="date-arrow" @tap="changeStatPeriod(-1)">←</text>
        <text class="heatmap-title">{{ statPeriodLabel }}</text>
        <text class="date-arrow" :class="{ disabled: statOffset >= 0 }" @tap="changeStatPeriod(1)">→</text>
        <text v-if="statOffset < 0" class="back-today" @tap="statOffset = 0; loadStatData()">回当前</text>
      </view>

      <!-- 热力图 -->
      <text class="section-label">工时热力图</text>
      <view class="heatmap-wrap">
        <scroll-view scroll-x class="heatmap-scroll">
          <view class="heatmap-table">
            <view class="heatmap-row header">
              <view class="heatmap-name-cell" />
              <view v-for="d in overviewData?.dates" :key="d" class="heatmap-cell header-cell">
                <text>{{ formatDate(d) }}</text>
              </view>
            </view>
            <view v-for="m in overviewData?.members" :key="m.id" class="heatmap-row">
              <view class="heatmap-name-cell">
                <text class="heatmap-name" :style="{ color: memberColor(m.name) }">{{ m.name }}</text>
              </view>
              <view v-for="d in overviewData?.dates" :key="d" class="heatmap-cell" :style="{ backgroundColor: getCellBg(m, d) }">
                <text class="heatmap-value">{{ getCellValue(m, d) }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>

      <!-- 工时排名 -->
      <text class="section-label" style="margin-top: 32rpx;">成员工时排名（共{{ summaryData?.total_hours || 0 }}h）</text>
      <view v-for="(m, i) in summaryData?.member_ranking" :key="m.id" class="ranking-item">
        <text class="ranking-no">{{ i + 1 }}</text>
        <text class="ranking-name" :style="{ color: memberColor(m.name) }">{{ m.name }}</text>
        <view class="ranking-bar-bg">
          <view class="ranking-bar" :style="{ width: rankWidth(m.total_hours) + '%', backgroundColor: memberColor(m.name) }" />
        </view>
        <text class="ranking-val">{{ m.total_hours }}h</text>
      </view>

      <!-- 项目工时分布 -->
      <text class="section-label" style="margin-top: 32rpx;">项目工时分布 TOP15</text>
      <view v-for="p in summaryData?.project_distribution" :key="p.id" class="proj-dist-item">
        <view class="proj-dist-info">
          <text class="proj-dist-name">{{ p.name }}</text>
          <text class="proj-dist-meta">{{ p.member_count }}人参与</text>
        </view>
        <text class="proj-dist-hours" :style="{ color: p.color }">{{ p.total_hours }}h</text>
      </view>

      <!-- 异常提醒 -->
      <text class="section-label" style="margin-top: 32rpx;">异常提醒</text>
      <view v-for="(alert, i) in overviewData?.alerts" :key="i" class="alert-card">
        <view class="alert-avatar" :style="{ backgroundColor: memberColor(alert.name) }">
          <text>{{ alert.name.slice(0, 1) }}</text>
        </view>
        <text class="alert-name">{{ alert.name }}</text>
        <text class="alert-type">{{ alert.type }}</text>
      </view>
      <view v-if="!overviewData?.alerts?.length" class="empty-tip"><text>暂无异常</text></view>
    </scroll-view>

    <!-- ========== 我的 Tab ========== -->
    <scroll-view v-if="activeTab === 'me'" scroll-y class="tab-content">
      <view class="profile-card">
        <view class="admin-avatar-lg">管</view>
        <view><text class="profile-name">{{ authStore.userName }}</text><text class="profile-role">管理员</text></view>
      </view>
      <view class="menu-list">
        <view class="menu-item" @tap="showUserMgmt = true"><text>人员管理</text><text class="arrow">›</text></view>
        <view v-if="authStore.isSuperAdmin" class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-users/index' })"><text>用户管理</text><text class="arrow">›</text></view>
        <view class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-projects/index' })"><text>项目管理</text><text class="arrow">›</text></view>
        <view class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-approval/index' })"><text>用户审批</text><text class="arrow">›</text></view>
        <view class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-llm/index' })"><text>LLM 配置</text><text class="arrow">›</text></view>
        <view class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-prompts/index' })"><text>提示词管理</text><text class="arrow">›</text></view>
      </view>
      <view class="logout-btn" @tap="handleLogout">退出登录</view>
    </scroll-view>

    <!-- 底部 Tab 栏 -->
    <view class="bottom-tab-bar">
      <view v-for="tab in tabs" :key="tab.key" class="bottom-tab-item" :class="{ active: activeTab === tab.key }" @tap="switchTab(tab.key)">
        <text class="bottom-tab-label">{{ tab.label }}</text>
      </view>
    </view>

    <!-- 成员详情弹窗：周计划 + 本周日志 + 评价 -->
    <view v-if="memberDetail" class="modal-mask" @tap="memberDetail = null">
      <view class="modal-content modal-tall" @tap.stop>
        <view class="modal-header">
          <view class="modal-member-info">
            <view class="person-avatar small" :style="{ backgroundColor: memberColor(memberDetail.name) }">
              <text>{{ memberDetail.name.slice(0, 1) }}</text>
            </view>
            <text class="modal-title">{{ memberDetail.name }}</text>
          </view>
          <text class="modal-close" @tap="memberDetail = null">关闭</text>
        </view>

        <scroll-view scroll-y class="member-detail-scroll">
          <!-- 本周统计 -->
          <view class="md-stats-row">
            <view class="md-stat"><text class="md-stat-val">{{ memberWeekStats.total_hours }}h</text><text class="md-stat-label">工时</text></view>
            <view class="md-stat"><text class="md-stat-val">{{ memberWeekStats.log_count }}</text><text class="md-stat-label">日志</text></view>
            <view class="md-stat"><text class="md-stat-val">{{ memberWeekStats.project_count }}</text><text class="md-stat-label">项目</text></view>
          </view>

          <!-- 本周计划 -->
          <view class="md-section">
            <text class="md-section-title">本周计划</text>
            <view v-if="parsedPlanItems.length" class="md-plan-card">
              <view v-for="(item, i) in parsedPlanItems" :key="i" class="md-plan-row">
                <text class="md-plan-checkbox">{{ item.done ? '☑' : '☐' }}</text>
                <view style="flex:1;min-width:0">
                  <text v-if="(item as any).project_name" class="md-plan-proj">{{ (item as any).project_name }}</text>
                  <text class="md-plan-item" :class="{ 'md-plan-done': item.done }">{{ item.text }}</text>
                </view>
              </view>
            </view>
            <view v-else class="empty-mini"><text>暂无周计划</text></view>
          </view>

          <!-- 本周日志（按天分组） -->
          <view class="md-section">
            <text class="md-section-title">本周日志（{{ memberWeekLogs.length }}条）</text>
            <view v-for="group in memberWeekLogsByDate" :key="group.date" class="md-day-group">
              <view class="md-day-header">
                <text class="md-day-label">{{ group.label }}</text>
                <text class="md-day-meta">{{ group.totalHours }}h · {{ group.logs.length }}条</text>
              </view>
              <view v-for="log in group.logs" :key="log.id" class="md-log-card">
                <view class="log-entry-header">
                  <text class="log-project">{{ log.project_name || '—' }}</text>
                  <text class="log-hours">{{ log.hours }}h</text>
                </view>
                <text class="log-content">{{ log.content }}</text>
                <text v-if="log.problem" class="log-problem">问题：{{ log.problem }}</text>
                <!-- 已有评价 -->
                <view v-if="log.admin_comment && !logCommentEditing[log.id]" class="log-comment-show">
                  <text class="log-comment-text">评: {{ log.admin_comment }}</text>
                  <text class="log-comment-edit" @tap.stop="startEditComment(log)">修改</text>
                </view>
                <!-- 评价输入 -->
                <view v-if="logCommentEditing[log.id] || !log.admin_comment" class="log-comment-input-row">
                  <input
                    :value="logCommentTexts[log.id] || ''"
                    class="log-comment-input"
                    placeholder="评价..."
                    @input="logCommentTexts[log.id] = $event.detail.value"
                    @confirm="submitLogComment(log.id)"
                  />
                  <text class="log-comment-send" @tap.stop="submitLogComment(log.id)">发送</text>
                </view>
              </view>
            </view>
            <view v-if="!memberWeekLogs.length" class="empty-mini"><text>本周暂无日志</text></view>
          </view>
        </scroll-view>

        <!-- 写评价 -->
        <view class="md-review-area">
          <view v-if="memberWeekReview" class="md-review-existing">
            <text class="md-review-label">已有评价：</text>
            <text>{{ memberWeekReview }}</text>
          </view>
          <textarea v-model="reviewText" class="md-review-input" placeholder="输入本周评价..." :maxlength="500" />
          <view class="md-review-btn" @tap="submitMemberReview">提交评价</view>
        </view>
      </view>
    </view>

    <!-- 人员管理弹窗 -->
    <view v-if="showUserMgmt" class="modal-mask" @tap="showUserMgmt = false">
      <view class="modal-content" @tap.stop>
        <view class="modal-header">
          <text class="modal-title">人员管理</text>
          <text class="modal-close" @tap="showUserMgmt = false">关闭</text>
        </view>
        <scroll-view scroll-y class="user-mgmt-scroll">
          <view v-for="u in allUsers" :key="u.id" class="user-mgmt-card">
            <view class="user-mgmt-left">
              <view class="person-avatar" :style="{ backgroundColor: u.status === 'active' ? memberColor(u.name) : '#ccc' }">
                <text>{{ u.name.slice(0, 1) }}</text>
              </view>
              <view>
                <text class="user-mgmt-name">{{ u.name }}</text>
                <text class="user-mgmt-info">{{ u.phone }} · {{ u.type === 'admin' ? '管理员' : '成员' }}</text>
                <text class="user-mgmt-status" :class="u.status">{{ statusLabel(u.status) }}</text>
              </view>
            </view>
            <view v-if="u.type !== 'admin'" class="user-mgmt-actions">
              <view v-if="u.status === 'active'" class="action-disable" @tap.stop="toggleUser(u.id, 'inactive')">
                <text>停用</text>
              </view>
              <view v-else class="action-enable" @tap.stop="toggleUser(u.id, 'active')">
                <text>启用</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>

  <CalendarPicker
    :visible="showDateCal"
    mode="single"
    :value="viewDate"
    :max-date="todayStr"
    @select="viewDate = $event"
    @close="showDateCal = false"
  />
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useAuthStore } from '@/stores/auth.store'
import { request } from '@/api/request'
import type { ApiResponse } from '@shared/types'
import CalendarPicker from '@/components/CalendarPicker.vue'

const authStore = useAuthStore()
const tabs = [{ key: 'team', label: '团队' }, { key: 'project', label: '项目' }, { key: 'overview', label: '统计' }, { key: 'me', label: '我的' }]
const activeTab = ref('team')

// 颜色
const colorPalette = ['#4f96e8', '#4caf50', '#ff9800', '#e65c5c', '#9c27b0', '#00bcd4', '#795548', '#607d8b', '#f44336', '#3f51b5']
const nameColorMap = new Map<string, string>()
function memberColor(name: string): string {
  if (!nameColorMap.has(name)) nameColorMap.set(name, colorPalette[nameColorMap.size % colorPalette.length])
  return nameColorMap.get(name)!
}

// 用本地日期（避免 toISOString 返回 UTC 导致时区偏差）
function localDate(d: Date = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}

function dayLabel(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  const dow = '日一二三四五六'[d.getDay()]
  return `周${dow} ${d.getMonth() + 1}/${d.getDate()}`
}

// ===== 团队 Tab =====
const todayStr = localDate()
const viewDate = ref(todayStr)
const showDateCal = ref(false)
const isToday = computed(() => viewDate.value === todayStr)
const expandedPersons = ref(new Set<number>())

const viewDateLabel = computed(() => {
  const d = new Date(viewDate.value + 'T00:00:00')
  const mmdd = `${d.getMonth() + 1}/${d.getDate()}`
  const week = '日一二三四五六'[d.getDay()]
  if (viewDate.value === todayStr) return `今天 ${mmdd} 周${week}`
  return `${mmdd} 周${week}`
})

interface DailyMember { id: number; name: string; logs: any[]; total_hours: number; log_count: number }
interface DailyData { date: string; members: DailyMember[] }
const dailyData = ref<DailyData | null>(null)

const submittedCount = computed(() => dailyData.value?.members?.filter(m => m.log_count > 0).length || 0)
const dayTotalHours = computed(() => dailyData.value?.members?.reduce((s, m) => s + m.total_hours, 0) || 0)

function changeDate(dir: number) {
  if (dir > 0 && isToday.value) return
  const d = new Date(viewDate.value)
  d.setDate(d.getDate() + dir)
  viewDate.value = localDate(d)
}

function togglePerson(id: number) {
  const s = new Set(expandedPersons.value)
  s.has(id) ? s.delete(id) : s.add(id)
  expandedPersons.value = s
}

async function loadDailyLogs() {
  try {
    const res = await request<ApiResponse<DailyData>>({ url: `/api/admin/daily-logs?date=${viewDate.value}` })
    dailyData.value = res.data
    // 自动展开有日志的人
    const s = new Set<number>()
    for (const m of res.data.members) { if (m.log_count > 0) s.add(m.id) }
    expandedPersons.value = s
  } catch {}
}

watch(viewDate, () => loadDailyLogs())

// ===== 团队统计（周） =====
interface TeamData { week_label: string; date_range: string; member_count: number; team_hours: number; no_log_count: number; members: any[] }
const teamData = ref<TeamData | null>(null)

// ===== 项目 Tab =====
interface ProjectStat { id: number; name: string; color: string; total_hours: number; member_count: number; members: string[]; status: string }
const projectStats = ref<ProjectStat[]>([])
const maxProjectHours = ref(1)
const showArchivedStats = ref(false)
const projectKeyword = ref('')
const projectCategoryFilter = ref('')
const projectWorkTypes = ['项目', '售前', '内务', '研发']

const filteredProjectStats = computed(() => {
  let list = projectStats.value
  if (projectCategoryFilter.value) list = list.filter(p => (p as any).category === projectCategoryFilter.value)
  const key = projectKeyword.value.trim().toLowerCase()
  if (key) list = list.filter(p => p.name.toLowerCase().includes(key))
  return list
})

function progressWidth(h: number) { return Math.min((h / maxProjectHours.value) * 100, 100) }

async function toggleArchivedStats() {
  showArchivedStats.value = !showArchivedStats.value
  const url = showArchivedStats.value ? '/api/projects/stats?include_archived=1' : '/api/projects/stats'
  const res = await request<ApiResponse<ProjectStat[]>>({ url }).catch(() => null)
  if (res) {
    projectStats.value = res.data
    maxProjectHours.value = res.data.length ? res.data[0].total_hours : 1
  }
}

const projectDetail = ref<any>(null)
const aiSummaryText = ref('')
const aiSummaryLoading = ref(false)

// 项目列表内的 AI 总结
const projectSummaries = ref<Record<number, string>>({})
const projectSummaryLoading = ref<Record<number, boolean>>({})

async function summarizeProject(id: number, name: string) {
  if (projectSummaryLoading.value[id]) return
  projectSummaryLoading.value = { ...projectSummaryLoading.value, [id]: true }
  try {
    const detailRes = await request<ApiResponse<any>>({ url: `/api/admin/project-detail/${id}` })
    const detail = detailRes.data
    const logs = Object.entries(detail.timeline as Record<string, any[]>)
      .slice(0, 20) // 最近20天
      .map(([date, items]) => `${date}:\n` + items.map((l: any) => `  ${l.user_name}: ${l.content} (${l.hours}h)`).join('\n'))
      .join('\n')
    const memberInfo = detail.member_stats.map((m: any) => `${m.name} ${m.total_hours}h`).join('、')
    const text = `项目「${name}」，参与人：${memberInfo}，总工时${detail.total_hours}h。\n近期工作日志:\n${logs}\n\n请用3-5句话简要总结该项目当前进展、主要成果和待解决问题。`
    const res = await request<ApiResponse<string>>({ url: '/api/ai/summarize', method: 'POST', data: { text, slug: 'project_summary' } })
    projectSummaries.value = { ...projectSummaries.value, [id]: res.data }
  } catch (e: unknown) {
    projectSummaries.value = { ...projectSummaries.value, [id]: (e as Error).message || 'AI 总结失败' }
  } finally {
    projectSummaryLoading.value = { ...projectSummaryLoading.value, [id]: false }
  }
}

async function openProjectDetail(id: number) {
  try {
    const res = await request<ApiResponse<any>>({ url: `/api/admin/project-detail/${id}` })
    projectDetail.value = res.data
    aiSummaryText.value = ''
  } catch {}
}

async function aiSummarize() {
  if (aiSummaryLoading.value || !projectDetail.value) return
  aiSummaryLoading.value = true
  try {
    // 把项目日志拼成文本送 AI
    const logs = Object.entries(projectDetail.value.timeline as Record<string, any[]>)
      .map(([date, items]) => `${date}:\n` + items.map((l: any) => `  ${l.user_name}: ${l.content} (${l.hours}h)`).join('\n'))
      .join('\n')
    const text = `项目「${projectDetail.value.project.name}」的工作日志:\n${logs}\n\n请汇总该项目的整体进展、各成员贡献和存在的问题。`
    const res = await request<ApiResponse<string>>({ url: '/api/ai/summarize', method: 'POST', data: { text, slug: 'project_summary' } })
    aiSummaryText.value = res.data
  } catch (e: unknown) {
    aiSummaryText.value = (e as Error).message || 'AI 汇总失败'
  } finally {
    aiSummaryLoading.value = false
  }
}

// ===== 统计 Tab =====
interface OverviewData { dates: string[]; members: { id: number; name: string }[]; heatmap: Record<number, Record<string, number>>; alerts: { userId: number; name: string; type: string }[] }
const overviewData = ref<OverviewData | null>(null)
const summaryData = ref<any>(null)

const statDims = [{ key: 'week', label: '周' }, { key: 'month', label: '月' }, { key: 'quarter', label: '季度' }]
const statDim = ref('week')
const statOffset = ref(0)

function getStatRange(): { start: string; end: string } {
  const d = new Date()
  if (statDim.value === 'week') {
    d.setDate(d.getDate() + statOffset.value * 7)
    const dow = d.getDay() || 7
    const mon = new Date(d); mon.setDate(d.getDate() - dow + 1)
    const sun = new Date(mon); sun.setDate(mon.getDate() + 6)
    return { start: localDate(mon), end: localDate(sun) }
  } else if (statDim.value === 'month') {
    d.setMonth(d.getMonth() + statOffset.value)
    const first = new Date(d.getFullYear(), d.getMonth(), 1)
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0)
    return { start: localDate(first), end: localDate(last) }
  } else {
    // 季度
    d.setMonth(d.getMonth() + statOffset.value * 3)
    const q = Math.floor(d.getMonth() / 3)
    const first = new Date(d.getFullYear(), q * 3, 1)
    const last = new Date(d.getFullYear(), q * 3 + 3, 0)
    return { start: localDate(first), end: localDate(last) }
  }
}

const statPeriodLabel = computed(() => {
  const { start, end } = getStatRange()
  const fmt = (s: string) => s.slice(5).replace('-', '.')
  if (statDim.value === 'week') {
    if (statOffset.value === 0) return `本周 ${fmt(start)}-${fmt(end)}`
    if (statOffset.value === -1) return `上周 ${fmt(start)}-${fmt(end)}`
    return `${fmt(start)}-${fmt(end)}`
  } else if (statDim.value === 'month') {
    const d = new Date(start)
    return `${d.getFullYear()}年${d.getMonth() + 1}月`
  } else {
    const d = new Date(start)
    return `${d.getFullYear()}年Q${Math.floor(d.getMonth() / 3) + 1}`
  }
})

function switchStatDim(dim: string) {
  statDim.value = dim
  statOffset.value = 0
  loadStatData()
}

function changeStatPeriod(dir: number) {
  if (dir > 0 && statOffset.value >= 0) return
  statOffset.value += dir
  loadStatData()
}

const maxRankHours = computed(() => {
  if (!summaryData.value?.member_ranking?.length) return 1
  return summaryData.value.member_ranking[0].total_hours || 1
})
function rankWidth(h: number) { return Math.min((h / maxRankHours.value) * 100, 100) }

async function loadStatData() {
  const { start, end } = getStatRange()
  await Promise.all([
    (async () => {
      try {
        const res = await request<ApiResponse<OverviewData>>({ url: `/api/admin/overview?start=${start}&end=${end}` })
        overviewData.value = res.data
      } catch {}
    })(),
    (async () => {
      try {
        const res = await request<ApiResponse<any>>({ url: `/api/admin/summary?start=${start}&end=${end}` })
        summaryData.value = res.data
      } catch {}
    })(),
  ])
}

function formatDate(d: string) { return d.slice(5).replace('-', '.') }
function getCellValue(m: { id: number }, d: string) { const v = overviewData.value?.heatmap?.[m.id]?.[d]; return v ? String(v) : '' }
function getCellBg(m: { id: number; name: string }, d: string) {
  const dateObj = new Date(d)
  const dow = dateObj.getDay()
  if (dow === 0 || dow === 6) {
    return overviewData.value?.heatmap?.[m.id]?.[d] ? memberColor(m.name) : '#e8e8e8'
  }
  return overviewData.value?.heatmap?.[m.id]?.[d] ? memberColor(m.name) : '#f0f0f0'
}

// ===== Tab 切换 =====
function switchTab(key: string) {
  activeTab.value = key
  if (key === 'project') projectDetail.value = null
}

// ===== 成员详情 =====
const memberDetail = ref<any>(null)
const memberWeekLogs = ref<any[]>([])
const memberWeekStats = ref({ total_hours: 0, log_count: 0, project_count: 0 })
const memberPlan = ref<any>(null)
const memberWeekReview = ref('')

const parsedPlanItems = computed<{ text: string; done: boolean }[]>(() => {
  const content = memberPlan.value?.content
  if (!content) return []
  try {
    const arr = JSON.parse(content)
    if (Array.isArray(arr)) return arr.filter((i: any) => i.text?.trim())
  } catch { /* 旧版纯文本，按行拆分 */ }
  return content.split('\n').filter((l: string) => l.trim()).map((l: string) => ({ text: l.trim(), done: false }))
})
const reviewText = ref('')

interface DayGroup { date: string; label: string; totalHours: number; logs: any[] }
const memberWeekLogsByDate = computed<DayGroup[]>(() => {
  const map = new Map<string, DayGroup>()
  for (const log of memberWeekLogs.value) {
    const d = log.log_date as string
    if (!map.has(d)) map.set(d, { date: d, label: dayLabel(d), totalHours: 0, logs: [] })
    const g = map.get(d)!
    g.logs.push(log)
    g.totalHours += Number(log.hours) || 0
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))
})

async function openMemberDetail(m: any) {
  memberDetail.value = m
  // 周范围（用于统计和计划）
  const refDate = new Date(viewDate.value + 'T00:00:00')
  const dayOfWeek = refDate.getDay() || 7
  const monday = new Date(refDate)
  monday.setDate(refDate.getDate() - dayOfWeek + 1)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  const weekStart = localDate(monday)
  const weekEnd = localDate(sunday)

  // 并行加载：当天日志 + 周统计 + 周计划 + 周评价
  const [logsRes, statsRes, planRes, reviewRes] = await Promise.all([
    request<ApiResponse<any[]>>({ url: `/api/logs?user_id=${m.id}&start=${weekStart}&end=${weekEnd}` }).catch(() => ({ data: [] })),
    request<ApiResponse<any>>({ url: `/api/logs/stats?user_id=${m.id}&start=${weekStart}&end=${weekEnd}` }).catch(() => ({ data: { total_hours: 0, log_count: 0, project_count: 0 } })),
    request<ApiResponse<any>>({ url: `/api/plans/current?user_id=${m.id}&date=${viewDate.value}` }).catch(() => ({ data: null })),
    request<ApiResponse<{ review: string } | null>>({ url: `/api/review/weekly?user_id=${m.id}&date=${viewDate.value}` }).catch(() => ({ data: null })),
  ])
  memberWeekLogs.value = logsRes.data || []
  memberWeekStats.value = statsRes.data
  memberPlan.value = planRes.data
  memberWeekReview.value = reviewRes.data?.review || ''
  reviewText.value = memberWeekReview.value
}

// 日志单条评价
const logCommentTexts = ref<Record<number, string>>({})
const logCommentEditing = ref<Record<number, boolean>>({})

function startEditComment(log: any) {
  logCommentTexts.value[log.id] = log.admin_comment || ''
  logCommentEditing.value = { ...logCommentEditing.value, [log.id]: true }
}

async function submitLogComment(logId: number) {
  const text = logCommentTexts.value[logId]?.trim()
  if (!text) return
  try {
    await request({ url: `/api/logs/${logId}/comment`, method: 'PUT', data: { comment: text } })
    // 更新本地数据
    const log = memberWeekLogs.value.find((l: any) => l.id === logId)
    if (log) log.admin_comment = text
    logCommentEditing.value = { ...logCommentEditing.value, [logId]: false }
    uni.showToast({ title: '已评价', icon: 'success' })
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || '评价失败', icon: 'none' })
  }
}

async function submitMemberReview() {
  if (!reviewText.value.trim()) {
    return uni.showToast({ title: '请输入评价内容', icon: 'none' })
  }
  try {
    await request({ url: '/api/review/weekly', method: 'PUT', data: { user_id: memberDetail.value.id, date: viewDate.value, review: reviewText.value } })
    memberWeekReview.value = reviewText.value
    uni.showToast({ title: '评价已提交', icon: 'success' })
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || '提交失败', icon: 'none' })
  }
}

// ===== 人员管理 =====
const showUserMgmt = ref(false)
const allUsers = ref<any[]>([])

function statusLabel(status: string) {
  const map: Record<string, string> = { active: '在职', pending: '待审批', inactive: '已停用' }
  return map[status] || status
}

watch(showUserMgmt, async (show) => {
  if (show) {
    try {
      const res = await request<ApiResponse<any[]>>({ url: '/api/users' })
      allUsers.value = res.data
    } catch {}
  }
})

async function toggleUser(id: number, status: 'active' | 'inactive') {
  const action = status === 'inactive' ? '停用' : '启用'
  uni.showModal({
    title: `确认${action}`,
    content: `${action}后该用户将${status === 'inactive' ? '无法登录' : '恢复登录'}`,
    success: async (res) => {
      if (res.confirm) {
        await request({ url: `/api/users/${id}/toggle`, method: 'PUT', data: { status } })
        // 刷新列表
        const res2 = await request<ApiResponse<any[]>>({ url: '/api/users' })
        allUsers.value = res2.data
        uni.showToast({ title: `已${action}`, icon: 'success' })
      }
    },
  })
}

function handleLogout() {
  uni.showModal({ title: '确认退出', content: '退出后需要重新登录', success: (res) => { if (res.confirm) authStore.logout() } })
}

// ===== 初始化 =====
onMounted(async () => {
  if (!authStore.user) {
    try { const res = await request<ApiResponse<any>>({ url: '/api/auth/me' }); authStore.user = res.data } catch {}
  }
  const [teamRes, projRes] = await Promise.all([
    request<ApiResponse<TeamData>>({ url: '/api/admin/team-stats' }).catch(() => null),
    request<ApiResponse<ProjectStat[]>>({ url: '/api/projects/stats' }).catch(() => null),
  ])
  if (teamRes) teamData.value = teamRes.data
  if (projRes) { projectStats.value = projRes.data; if (projRes.data.length) maxProjectHours.value = projRes.data[0].total_hours }
  loadStatData()
  loadDailyLogs()
})
</script>

<style scoped>
.admin-page { min-height: 100vh; background: #f5f6fa; }

.admin-header { display: flex; justify-content: space-between; align-items: center; padding: 80rpx 32rpx 24rpx; background: #fff; }
.header-title { display: block; font-size: 36rpx; font-weight: bold; color: #333; }
.header-sub { display: block; font-size: 24rpx; color: #999; margin-top: 6rpx; }
.admin-avatar { width: 64rpx; height: 64rpx; border-radius: 50%; background: #333; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 28rpx; font-weight: bold; }

.tab-content { height: calc(100vh - 220rpx); padding: 0 32rpx; padding-bottom: 130rpx; }

.project-search {
  background: #fff; border-radius: 12rpx; height: 72rpx; padding: 0 24rpx;
  box-sizing: border-box; width: 100%; font-size: 26rpx; color: #333;
  margin-top: 24rpx; margin-bottom: 16rpx;
}
.project-filter-row { display: flex; gap: 12rpx; flex-wrap: wrap; margin-bottom: 16rpx; }
.proj-chip {
  font-size: 24rpx; padding: 8rpx 24rpx; border-radius: 24rpx;
  background: #fff; color: #666; border: 1rpx solid #e5e7eb;
}
.proj-chip.active { background: #4f96e8; color: #fff; border-color: #4f96e8; }
.proj-chip.archived-chip { border-color: #ff9800; color: #ff9800; }
.proj-chip.archived-chip.active { background: #ff9800; color: #fff; }
.project-count-label { display: block; font-size: 24rpx; color: #999; margin-bottom: 12rpx; }

/* 底部 Tab */
.bottom-tab-bar {
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 100;
  display: flex; background: #fff; padding: 12rpx 0 24rpx;
  border-top: 1rpx solid #f0f0f0;
}
.bottom-tab-item { flex: 1; text-align: center; padding: 12rpx 0; }
.bottom-tab-label { font-size: 26rpx; color: #999; }
.bottom-tab-item.active .bottom-tab-label { color: #4f96e8; font-weight: 600; }

/* 日期导航 */
.date-nav { display: flex; align-items: center; gap: 16rpx; margin-bottom: 16rpx; }
.date-arrow { font-size: 36rpx; color: #4f96e8; font-weight: bold; padding: 0 8rpx; }
.date-arrow.disabled { color: #ddd; }
.date-title { font-size: 30rpx; font-weight: 600; color: #333; }
.back-today { font-size: 22rpx; color: #fff; background: #4f96e8; padding: 4rpx 16rpx; border-radius: 16rpx; }

.day-summary { display: flex; gap: 24rpx; margin-bottom: 16rpx; }
.summary-item { font-size: 24rpx; color: #666; background: #fff; padding: 8rpx 20rpx; border-radius: 8rpx; }

/* 按人分组的日志 */
.person-block { background: #fff; border-radius: 16rpx; margin-bottom: 16rpx; overflow: hidden; }
.person-header { display: flex; align-items: center; gap: 16rpx; padding: 20rpx 24rpx; }
.person-avatar { width: 64rpx; height: 64rpx; border-radius: 50%; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 28rpx; font-weight: bold; flex-shrink: 0; }
.person-info { flex: 1; }
.person-name { font-size: 30rpx; font-weight: 600; color: #333; }
.person-stat { margin-left: 12rpx; font-size: 24rpx; color: #666; }
.person-no-log { margin-left: 12rpx; font-size: 22rpx; color: #e65c5c; background: #fff5f5; padding: 2rpx 12rpx; border-radius: 6rpx; }
.person-toggle { font-size: 24rpx; color: #4f96e8; flex-shrink: 0; }
.person-logs { padding: 0 24rpx 16rpx; border-top: 1rpx solid #f5f5f5; }
.log-entry { padding: 12rpx 0; border-bottom: 1rpx solid #f8f8f8; }
.log-entry:last-child { border-bottom: none; }
.log-entry-header { display: flex; justify-content: space-between; margin-bottom: 6rpx; }
.log-project { font-size: 24rpx; color: #4f96e8; }
.log-hours { font-size: 24rpx; color: #999; }
.log-content { font-size: 26rpx; color: #333; line-height: 1.6; }
.log-problem { display: block; font-size: 24rpx; color: #e65c5c; margin-top: 6rpx; }
.empty-mini { text-align: center; padding: 16rpx; color: #ccc; font-size: 24rpx; }

/* 项目列表 */
.section-label { display: block; font-size: 28rpx; font-weight: 600; color: #333; margin-bottom: 16rpx; }
.project-stat-card { background: #fff; border-radius: 16rpx; padding: 24rpx; margin-bottom: 16rpx; border-left: 6rpx solid #94a3b8; }
.project-stat-header { display: flex; justify-content: space-between; align-items: flex-start; }
.project-stat-code { display: block; font-size: 24rpx; color: #4f96e8; font-weight: bold; margin-bottom: 4rpx; }
.project-stat-name { display: block; font-size: 30rpx; font-weight: 600; color: #333; }
.project-stat-members { display: block; font-size: 22rpx; color: #999; margin-top: 6rpx; }
.project-stat-right { text-align: right; flex-shrink: 0; }
.project-stat-hours { display: block; font-size: 36rpx; font-weight: bold; }
.project-stat-count { display: block; font-size: 22rpx; color: #999; }
.progress-bar-bg { height: 8rpx; background: #f0f0f0; border-radius: 4rpx; margin-top: 16rpx; overflow: hidden; }
.progress-bar-fill { height: 100%; border-radius: 4rpx; }
.project-card-actions {
  display: flex; justify-content: space-between; align-items: center;
  margin-top: 16rpx; padding-top: 12rpx; border-top: 1rpx solid #f5f5f5;
}
.ai-inline-btn {
  font-size: 24rpx; color: #4f96e8; background: #e8f0fe;
  padding: 6rpx 20rpx; border-radius: 20rpx;
}
.ai-inline-btn.loading { opacity: 0.6; }
.detail-link { font-size: 24rpx; color: #999; }
.inline-summary {
  margin-top: 12rpx; background: #f0f7ff; border-radius: 12rpx; padding: 16rpx;
}
.inline-summary-text { font-size: 26rpx; color: #333; line-height: 1.7; white-space: pre-wrap; }

/* 项目详情 */
.detail-back { font-size: 28rpx; color: #4f96e8; margin-bottom: 16rpx; padding: 8rpx 0; }
.detail-header { background: #fff; border-radius: 16rpx; padding: 24rpx; margin-bottom: 20rpx; }
.detail-code { display: block; font-size: 26rpx; color: #4f96e8; font-weight: bold; margin-bottom: 6rpx; }
.detail-name { display: block; font-size: 34rpx; font-weight: bold; color: #333; margin-bottom: 16rpx; }
.detail-stats { display: flex; align-items: baseline; gap: 12rpx; }
.detail-stat { font-size: 36rpx; font-weight: bold; color: #4f96e8; }
.detail-stat-label { font-size: 22rpx; color: #999; margin-right: 16rpx; }
.detail-section { margin-bottom: 24rpx; }
.member-hour-row { display: flex; align-items: center; gap: 12rpx; margin-bottom: 12rpx; }
.member-hour-name { font-size: 26rpx; font-weight: 600; width: 100rpx; flex-shrink: 0; }
.member-hour-bar-bg { flex: 1; height: 20rpx; background: #f0f0f0; border-radius: 10rpx; overflow: hidden; }
.member-hour-bar { height: 100%; border-radius: 10rpx; }
.member-hour-val { font-size: 24rpx; color: #666; width: 70rpx; text-align: right; flex-shrink: 0; }

.timeline-day { margin-bottom: 20rpx; }
.timeline-date { display: block; font-size: 26rpx; font-weight: 600; color: #333; margin-bottom: 8rpx; background: #f5f6fa; padding: 8rpx 16rpx; border-radius: 8rpx; }
.timeline-log { padding: 10rpx 16rpx; border-bottom: 1rpx solid #f5f5f5; }
.timeline-user { font-size: 24rpx; font-weight: 600; }
.timeline-hours { font-size: 22rpx; color: #999; margin-left: 8rpx; }
.timeline-content { display: block; font-size: 26rpx; color: #333; line-height: 1.5; margin-top: 4rpx; }

.ai-summary-btn { background: #4f96e8; color: #fff; text-align: center; padding: 20rpx; border-radius: 40rpx; font-size: 28rpx; margin: 24rpx 0; }
.ai-summary-card { background: #f0f7ff; border-radius: 16rpx; padding: 24rpx; margin-bottom: 24rpx; }
.ai-summary-title { display: block; font-size: 28rpx; font-weight: 600; color: #4f96e8; margin-bottom: 12rpx; }
.ai-summary-text { font-size: 26rpx; color: #333; line-height: 1.8; white-space: pre-wrap; }

/* 统计维度切换 */
.stat-dim-bar { display: flex; background: #fff; border-radius: 32rpx; padding: 4rpx; margin-bottom: 16rpx; }
.stat-dim { flex: 1; text-align: center; padding: 12rpx; border-radius: 28rpx; font-size: 26rpx; color: #666; }
.stat-dim.active { background: #4f96e8; color: #fff; font-weight: 600; }

/* 排名 */
.ranking-item { display: flex; align-items: center; gap: 12rpx; margin-bottom: 12rpx; }
.ranking-no { width: 36rpx; font-size: 26rpx; font-weight: bold; color: #999; text-align: center; }
.ranking-name { width: 100rpx; font-size: 26rpx; font-weight: 600; flex-shrink: 0; }
.ranking-bar-bg { flex: 1; height: 28rpx; background: #f0f0f0; border-radius: 14rpx; overflow: hidden; }
.ranking-bar { height: 100%; border-radius: 14rpx; transition: width 0.3s; }
.ranking-val { width: 80rpx; font-size: 26rpx; color: #666; text-align: right; flex-shrink: 0; }

/* 项目分布 */
.proj-dist-item {
  display: flex; justify-content: space-between; align-items: center;
  padding: 16rpx 0; border-bottom: 1rpx solid #f5f5f5;
}
.proj-dist-info { flex: 1; min-width: 0; }
.proj-dist-name { display: block; font-size: 28rpx; color: #333; font-weight: 500; }
.proj-dist-meta { display: block; font-size: 22rpx; color: #999; margin-top: 4rpx; }
.proj-dist-hours { font-size: 32rpx; font-weight: bold; flex-shrink: 0; margin-left: 16rpx; }

/* 热力图 */
.heatmap-nav { display: flex; align-items: center; gap: 16rpx; margin-bottom: 16rpx; }
.heatmap-title { font-size: 30rpx; font-weight: 600; color: #333; }
.heatmap-wrap { background: #fff; border-radius: 16rpx; padding: 16rpx; }
.heatmap-table { display: flex; flex-direction: column; }
.heatmap-row { display: flex; align-items: center; }
.heatmap-row.header { margin-bottom: 8rpx; }
.heatmap-name-cell { width: 120rpx; flex-shrink: 0; }
.heatmap-name { font-size: 24rpx; font-weight: 600; }
.heatmap-cell { width: 72rpx; height: 56rpx; margin: 3rpx; border-radius: 8rpx; display: flex; align-items: center; justify-content: center; }
.header-cell { background: transparent !important; }
.header-cell text { font-size: 20rpx; color: #999; }
.heatmap-value { font-size: 24rpx; color: #fff; font-weight: 600; }

.alert-card { display: flex; align-items: center; gap: 16rpx; background: #fffbe6; border-radius: 12rpx; padding: 20rpx; margin-bottom: 12rpx; }
.alert-avatar { width: 52rpx; height: 52rpx; border-radius: 50%; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 24rpx; font-weight: bold; flex-shrink: 0; }
.alert-name { font-size: 28rpx; font-weight: 600; color: #333; }
.alert-type { font-size: 24rpx; color: #e65c5c; }

/* 我的 */
.profile-card { background: #fff; border-radius: 16rpx; padding: 32rpx; display: flex; align-items: center; gap: 24rpx; margin-bottom: 24rpx; }
.admin-avatar-lg { width: 96rpx; height: 96rpx; border-radius: 50%; background: #333; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 40rpx; font-weight: bold; }
.profile-name { display: block; font-size: 36rpx; font-weight: bold; color: #333; }
.profile-role { display: block; font-size: 24rpx; color: #999; margin-top: 6rpx; }
.menu-list { background: #fff; border-radius: 12rpx; overflow: hidden; margin-bottom: 32rpx; }
.menu-item { display: flex; justify-content: space-between; align-items: center; padding: 28rpx 24rpx; border-bottom: 1rpx solid #f0f0f0; font-size: 28rpx; color: #333; }
.menu-item:last-child { border-bottom: none; }
.arrow { color: #ccc; }
.logout-btn { background: #fff; border-radius: 12rpx; text-align: center; padding: 28rpx; font-size: 30rpx; color: #e65c5c; }

/* 成员详情弹窗 */
.modal-tall { max-height: 90vh; }
.modal-member-info { display: flex; align-items: center; gap: 12rpx; }
.person-avatar.small { width: 52rpx; height: 52rpx; font-size: 24rpx; }
.member-detail-scroll { flex: 1; max-height: 45vh; padding-bottom: 16rpx; }
.md-stats-row { display: flex; gap: 16rpx; margin-bottom: 20rpx; }
.md-stat { flex: 1; background: #f5f6fa; border-radius: 12rpx; padding: 16rpx; text-align: center; }
.md-stat-val { display: block; font-size: 36rpx; font-weight: bold; color: #4f96e8; }
.md-stat-label { display: block; font-size: 22rpx; color: #999; margin-top: 4rpx; }
.md-section { margin-bottom: 20rpx; }
.md-section-title { display: block; font-size: 28rpx; font-weight: 600; color: #333; margin-bottom: 12rpx; }
.md-plan-card { background: #f9f9f9; border-radius: 12rpx; padding: 16rpx; }
.md-plan-row { display: flex; align-items: flex-start; gap: 12rpx; padding: 6rpx 0; }
.md-plan-checkbox { font-size: 28rpx; color: #4f96e8; flex-shrink: 0; line-height: 1.5; }
.md-plan-item { font-size: 26rpx; color: #333; line-height: 1.5; flex: 1; }
.md-plan-done { color: #aaa; text-decoration: line-through; }
.md-review-existing { margin-top: 12rpx; background: #e8f0fe; border-radius: 8rpx; padding: 12rpx 16rpx; font-size: 26rpx; color: #333; }
.md-review-label { font-weight: 600; color: #4f96e8; }
.log-date-small { font-size: 22rpx; color: #999; margin-right: 8rpx; }
.md-log-card { padding: 16rpx 0; border-bottom: 1rpx solid #f5f5f5; }
.log-comment-show {
  display: flex; align-items: center; gap: 12rpx; margin-top: 8rpx;
  background: #f0f7ff; border-radius: 8rpx; padding: 8rpx 12rpx;
}
.log-comment-text { flex: 1; font-size: 24rpx; color: #4f96e8; }
.log-comment-edit { font-size: 22rpx; color: #999; flex-shrink: 0; }
.log-comment-input-row {
  display: flex; align-items: center; gap: 8rpx; margin-top: 8rpx;
}
.log-comment-input {
  flex: 1; font-size: 24rpx; background: #f5f6fa; border-radius: 24rpx;
  padding: 0 16rpx; height: 52rpx; line-height: 52rpx; box-sizing: border-box;
}
.log-comment-send {
  font-size: 24rpx; color: #4f96e8; flex-shrink: 0; padding: 8rpx 12rpx;
}

.md-review-area { border-top: 1rpx solid #f0f0f0; padding-top: 16rpx; }
.md-review-input { width: 100%; min-height: 80rpx; font-size: 28rpx; background: #f9f9f9; border-radius: 12rpx; padding: 12rpx; box-sizing: border-box; line-height: 1.6; }
.md-review-btn { margin-top: 12rpx; background: #4f96e8; color: #fff; text-align: center; padding: 14rpx; border-radius: 32rpx; font-size: 28rpx; }
.person-left { display: flex; align-items: center; gap: 16rpx; flex: 1; }

/* 弹窗 */
.modal-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5); display: flex; align-items: flex-end; z-index: 999;
}
.modal-content {
  background: #fff; width: 100%; border-radius: 24rpx 24rpx 0 0;
  max-height: 80vh; display: flex; flex-direction: column; padding: 24rpx 32rpx;
}
.modal-header {
  display: flex; justify-content: space-between; align-items: center; margin-bottom: 20rpx;
}
.modal-title { font-size: 32rpx; font-weight: 600; color: #333; }
.modal-close { font-size: 28rpx; color: #4f96e8; }

/* 人员管理 */
.user-mgmt-scroll { max-height: 60vh; }
.user-mgmt-card { display: flex; justify-content: space-between; align-items: center; padding: 20rpx 0; border-bottom: 1rpx solid #f5f5f5; }
.user-mgmt-left { display: flex; align-items: center; gap: 16rpx; }
.user-mgmt-name { display: block; font-size: 30rpx; font-weight: 600; color: #333; }
.user-mgmt-info { display: block; font-size: 22rpx; color: #999; margin-top: 4rpx; }
.user-mgmt-status { display: inline-block; font-size: 20rpx; padding: 2rpx 12rpx; border-radius: 6rpx; margin-top: 4rpx; }
.user-mgmt-status.active { background: #e8f5e9; color: #4caf50; }
.user-mgmt-status.pending { background: #fff3e0; color: #ff9800; }
.user-mgmt-status.inactive { background: #f0f0f0; color: #999; }
.user-mgmt-actions { flex-shrink: 0; }
.action-disable { padding: 10rpx 24rpx; background: #fff5f5; color: #e65c5c; border-radius: 24rpx; font-size: 24rpx; }
.action-enable { padding: 10rpx 24rpx; background: #e8f5e9; color: #4caf50; border-radius: 24rpx; font-size: 24rpx; }

.empty-tip { text-align: center; padding: 40rpx; color: #999; font-size: 26rpx; }
.md-plan-proj { display: block; font-size: 20rpx; color: #4f96e8; margin-bottom: 2rpx; }
.md-day-group { margin-bottom: 16rpx; }
.md-day-header { display: flex; justify-content: space-between; align-items: center; padding: 10rpx 0 6rpx; border-bottom: 1rpx solid #e8e8e8; margin-bottom: 8rpx; }
.md-day-label { font-size: 26rpx; font-weight: 600; color: #333; }
.md-day-meta { font-size: 22rpx; color: #888; }
</style>
