<template>
  <view class="today-page">
    <!-- 周日历条 -->
    <WeekBar ref="weekBarRef" :selected-date="selectedDate" @select="onSelectDate" />

    <!-- 本周计划 / 周总结 -->
    <view class="section">
      <view class="section-header">
        <view class="plan-tabs">
          <text class="plan-tab" :class="{ active: planTab === 'plan' }" @tap="planTab = 'plan'">周计划</text>
          <text class="plan-tab" :class="{ active: planTab === 'review' }" @tap="planTab = 'review'">周总结</text>
        </view>
        <text v-if="planWeekLabel" class="plan-week-num">{{ planWeekLabel }}</text>
        <text class="toggle" @tap="showPlan = !showPlan">{{ showPlan ? '收起' : '展开' }}</text>
      </view>
      <view v-if="showPlan">
        <!-- 周计划 -->
        <view v-if="planTab === 'plan'">
          <view class="input-card" style="margin-bottom:16rpx">
            <view class="checklist">
              <view v-for="(item, i) in planItems" :key="i" class="checklist-row">
                <view class="cl-checkbox" :class="{ checked: item.done }" @tap="item.done = !item.done">
                  <text v-if="item.done" class="cl-check">✓</text>
                </view>
                <view class="cl-main">
                  <view class="cl-project-row">
                    <view v-if="item.project_id" class="cl-proj-tag" :style="{ borderLeftColor: item.project_color || '#94a3b8' }" @tap="openPlanPicker(i)">
                      <text class="cl-proj-name">{{ item.project_name }}</text>
                      <text class="cl-proj-clear" @tap.stop="clearPlanItemProject(i)">×</text>
                    </view>
                    <view v-else class="cl-proj-add" @tap="openPlanPicker(i)">
                      <text class="cl-proj-add-text">+ 项目</text>
                    </view>
                  </view>
                  <!-- 展示态：<text> 自然高度，无 textarea auto-height 空白问题 -->
                  <view v-if="!item.editing" class="cl-text" :class="{ done: item.done }" @tap="item.editing = true">
                    <text v-if="item.text">{{ item.text }}</text>
                    <text v-else class="cl-placeholder">输入计划内容…</text>
                  </view>
                  <!-- 编辑态：auto-height textarea -->
                  <textarea
                    v-else
                    :value="item.text"
                    class="cl-input"
                    :class="{ done: item.done }"
                    :auto-height="true"
                    placeholder="输入计划内容…"
                    placeholder-class="cl-placeholder"
                    :focus="true"
                    :maxlength="-1"
                    @input="item.text = $event.detail.value"
                    @blur="item.editing = false"
                  />
                </view>
                <text class="cl-remove" @tap="removePlanItem(i)">×</text>
              </view>
              <view class="cl-add-btn" @tap="addPlanItem">＋ 添加一项</view>
            </view>
            <view class="input-footer">
              <view class="footer-left" />
              <view class="footer-right">
                <view class="save-btn-primary" @tap="savePlanContent">保存计划</view>
              </view>
            </view>
          </view>
          <view v-if="weekReview" class="review-card">
            <text class="review-label">负责人评价：</text>
            <text>{{ weekReview }}</text>
          </view>
        </view>

        <!-- 周总结 -->
        <view v-if="planTab === 'review'" class="input-card">
          <textarea
            :value="weeklySummary"
            class="summary-textarea"
            :style="{ height: summaryHeight + 'rpx' }"
            placeholder="点击「AI 生成」自动总结本周工作，也可点此手动填写…"
            placeholder-class="summary-placeholder-cls"
            :focus="editingSummary"
            :maxlength="2000"
            @input="weeklySummary = $event.detail.value; summaryHeight = calcHeightRpx($event.detail.value, 700)"
            @linechange="summaryHeight = $event.detail.heightRpx || summaryHeight"
            @blur="editingSummary = false"
          />
          <view class="input-footer">
            <view class="footer-left" />
            <view class="footer-right">
              <view class="summary-ai-btn" :class="{ loading: summaryLoading }" @tap="generateWeeklySummary">
                <text>{{ summaryLoading ? '生成中...' : 'AI 生成' }}</text>
              </view>
              <view class="save-btn-primary" @tap="saveWeeklySummary">保存</view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 统一录入区 -->
    <view class="section">
      <view class="section-header" @tap="showInput = !showInput">
        <text class="section-title">记录工作</text>
        <text class="toggle">{{ showInput ? '收起' : '展开' }}</text>
      </view>
      <view v-if="showInput" class="input-card">

        <!-- ① 工作类型选择 -->
        <view class="type-tabs">
          <view
            v-for="t in workTypes"
            :key="t.key"
            class="type-tab"
            :class="{ active: workType === t.key }"
            :style="workType === t.key ? `background:${t.color};border-color:${t.color}` : `border-color:${t.color}22`"
            @tap="workType = t.key"
          >
            <text class="type-dot" :style="workType === t.key ? 'background:#fff' : `background:${t.color}`" />
            <text class="type-label" :style="workType === t.key ? 'color:#fff' : `color:${t.color}`">{{ t.label }}</text>
          </view>
        </view>

        <!-- ② 项目选择区（选中后自动收起） -->
        <view v-if="showProjectPicker && currentTypeProjects.length >= 0" class="project-picker-area">
          <!-- 项目类型：地市横向滚动 -->
          <scroll-view v-if="workType === 'project'" scroll-x class="city-scroll">
            <view class="city-row">
              <view
                v-for="city in shanxiCities"
                :key="city"
                class="city-chip"
                :class="{ active: selectedRegion === city }"
                @tap="selectedRegion = city"
              >
                <text class="city-text">{{ city }}</text>
              </view>
              <view
                class="city-chip"
                :class="{ active: selectedRegion === '其他' }"
                @tap="selectedRegion = '其他'"
              >
                <text class="city-text">其他</text>
              </view>
            </view>
          </scroll-view>

          <!-- 项目列表 -->
          <view class="project-list">
            <view
              v-for="proj in currentTypeProjects"
              :key="proj.id"
              class="project-row"
              :class="{ selected: selectedProject?.id === proj.id }"
              @tap="selectProject(proj)"
            >
              <view class="project-color-bar" :style="`background:${proj.color || '#94a3b8'}`" />
              <text class="project-row-name">{{ proj.name }}</text>
              <text v-if="selectedProject?.id === proj.id" class="project-check">✓</text>
            </view>
            <view v-if="!currentTypeProjects.length" class="project-empty">
              <text class="project-empty-warn">⚠️ 暂无可选项目，请联系管理员先配置相关项目</text>
            </view>
          </view>
        </view>

        <!-- ③ 内容输入 -->
        <textarea
          v-model="newLogContent"
          class="log-textarea"
          :placeholder="workTypePlaceholder"
          :auto-height="true"
          :maxlength="2000"
        />

        <!-- ④ 底部操作行 -->
        <view class="input-footer">
          <view class="footer-left">
            <view v-if="selectedProject" class="selected-project-tag" @tap.stop="showProjectPicker = true">
              <text class="spt-name">{{ selectedProject.name }}</text>
              <text class="spt-clear" @tap.stop="clearProject">×</text>
            </view>
            <view v-else-if="!showProjectPicker" class="pick-project-btn" @tap="showProjectPicker = true">
              <text class="pick-project-text">选择项目 ▾</text>
            </view>
          </view>
          <view class="footer-right">
            <picker :range="hoursOptions" :value="hoursIndex" @change="hoursIndex = Number($event.detail.value)">
              <view class="hours-btn">
                <text class="hours-num">{{ hoursOptions[hoursIndex] }}</text>
                <text class="hours-unit">h</text>
              </view>
            </picker>
            <AiInput ref="aiInputRef" :text="newLogContent" :llm-ready="llmReady" @parse="handleAiParse" />
            <view class="save-btn-primary" @tap="saveLog">保存</view>
          </view>
        </view>

      </view>
    </view>

    <!-- AI 解析结果预览（浮层） -->
    <view v-if="parsedLogs.length" class="parsed-modal-mask" @tap="parsedLogs = []">
      <view class="parsed-modal" @tap.stop>
        <view class="parsed-modal-handle" />
        <view class="preview-header">
          <text class="preview-title">AI 解析结果（{{ parsedLogs.length }}条）</text>
          <text class="btn-dismiss" @tap="parsedLogs = []">关闭</text>
        </view>
        <scroll-view scroll-y class="parsed-modal-scroll">
          <view v-for="(item, i) in parsedLogs" :key="i" class="parsed-item">
            <view class="parsed-header">
              <text class="parsed-project">{{ item.project_id ? projectStore.getProjectName(item.project_id) : '未分类' }}</text>
              <text class="parsed-hours">{{ item.hours ?? 4 }}h</text>
            </view>
            <text class="parsed-content">{{ item.content }}</text>
            <view class="parsed-item-footer">
              <view class="btn-adopt" @tap="adoptParsed(item)">采纳 →</view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 当日日志列表 -->
    <view class="section">
      <view class="section-header" @tap="showLogs = !showLogs">
        <text class="section-title">{{ selectedDate }} 的记录 ({{ logStore.todayLogs.length }}条)</text>
        <text class="toggle">{{ showLogs ? '收起' : '展开' }}</text>
      </view>
      <view v-if="showLogs">
        <LogCard
          v-for="log in logStore.todayLogs"
          :key="log.id"
          :log="log"
          @edit="handleEdit"
          @delete="handleDelete"
        />
        <view v-if="!logStore.todayLogs.length && !logStore.loading" class="empty-tip">
          <text>当天暂无记录</text>
        </view>
      </view>
    </view>

  </view>

  <!-- 周计划项目选择器 -->
  <view v-if="planPickerIndex !== null" class="plan-picker-mask" @tap="planPickerIndex = null">
    <view class="plan-picker-sheet" @tap.stop>
      <view class="plan-picker-handle" />
      <view class="type-tabs" style="padding: 16rpx 20rpx 0">
        <view
          v-for="t in workTypes" :key="t.key"
          class="type-tab"
          :class="{ active: planPickerType === t.key }"
          :style="planPickerType === t.key ? `background:${t.color};border-color:${t.color}` : `border-color:${t.color}22`"
          @tap="planPickerType = t.key"
        >
          <text class="type-dot" :style="planPickerType === t.key ? 'background:#fff' : `background:${t.color}`" />
          <text class="type-label" :style="planPickerType === t.key ? 'color:#fff' : `color:${t.color}`">{{ t.label }}</text>
        </view>
      </view>
      <scroll-view v-if="planPickerType === 'project'" scroll-x class="city-scroll" style="margin-top:12rpx">
        <view class="city-row">
          <view v-for="city in shanxiCities" :key="city" class="city-chip" :class="{ active: planPickerRegion === city }" @tap="planPickerRegion = city">
            <text class="city-text">{{ city }}</text>
          </view>
          <view class="city-chip" :class="{ active: planPickerRegion === '其他' }" @tap="planPickerRegion = '其他'">
            <text class="city-text">其他</text>
          </view>
        </view>
      </scroll-view>
      <scroll-view scroll-y class="plan-picker-list">
        <view v-for="proj in planPickerProjects" :key="proj.id" class="project-row" @tap="selectPlanItemProject(proj)">
          <view class="project-color-bar" :style="`background:${proj.color || '#94a3b8'}`" />
          <text class="project-row-name">{{ proj.name }}</text>
        </view>
        <view v-if="!planPickerProjects.length" class="project-empty">
          <text class="project-empty-warn">暂无可选项目</text>
        </view>
      </scroll-view>
    </view>
  </view>

  <BottomNav current="today" />
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useLogStore } from '@/stores/log.store'
import { usePlanStore } from '@/stores/plan.store'
import { useProjectStore } from '@/stores/project.store'
import { request } from '@/api/request'
import type { DailyLog, ApiResponse } from '@shared/types'
import WeekBar from '@/components/WeekBar.vue'
import AiInput from '@/components/AiInput.vue'
import LogCard from '@/components/LogCard.vue'
import PlanCard from '@/components/PlanCard.vue'
import BottomNav from '@/components/BottomNav.vue'

const logStore = useLogStore()
const planStore = usePlanStore()
const projectStore = useProjectStore()

const weekReview = ref('')

async function loadWeekReview(date: string) {
  try {
    const res = await request<ApiResponse<{ review: string } | null>>({ url: `/api/review/weekly?date=${date}` })
    weekReview.value = res.data?.review || ''
  } catch {
    weekReview.value = ''
  }
}

function localDate(d: Date = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
const selectedDate = ref(localDate())
const showPlan = ref(false)
const planTab = ref<'plan' | 'review'>('plan')
const showInput = ref(true)
const showLogs = ref(true)
const parsedLogs = ref<Partial<DailyLog>[]>([])
const aiInputRef = ref<InstanceType<typeof AiInput> | null>(null)
const weekBarRef = ref<InstanceType<typeof WeekBar> | null>(null)
const llmReady = ref(false)

// 录入
const newLogContent = ref('')
const hoursOptions = Array.from({ length: 48 }, (_, i) => String((i + 1) * 0.5))
const hoursIndex = ref(7) // 默认4h

// 工作类型 → 对应数据库 category
const workTypes = [
  { key: 'presales', label: '售前', color: '#F97316', cats: ['售前'] },
  { key: 'internal', label: '内务', color: '#64748B', cats: ['内务'] },
  { key: 'rd',       label: '研发', color: '#10B981', cats: ['研发'] },
  { key: 'project',  label: '项目', color: '#4F96E8', cats: ['项目'] },
]
const workType = ref('project')

const workTypePlaceholder = computed(() => {
  const map: Record<string, string> = {
    presales: '描述售前/商务工作内容…',
    internal: '描述内部事务内容…',
    rd:       '描述研发/技术工作内容…',
    project:  '描述项目工作内容…',
  }
  return map[workType.value] || '输入工作内容…'
})

// 山西11地市
const shanxiCities = ['太原','大同','朔州','忻州','吕梁','阳泉','晋中','临汾','运城','长治','晋城']

// 项目选择
const selectedProject = ref<{ id: number; name: string; color?: string; region?: string | null } | null>(null)
const selectedRegion = ref(shanxiCities[0])
const showProjectPicker = ref(true)

// 当前工作类型对应的项目列表
const currentTypeProjects = computed(() => {
  const type = workTypes.find(t => t.key === workType.value)
  if (!type) return []
  const byCategory = projectStore.allProjects.filter(p => type.cats.includes(p.category))
  // 项目类型：按地市过滤
  if (workType.value === 'project') {
    return byCategory.filter(p => (p.region || '其他') === selectedRegion.value)
  }
  return byCategory
})

function selectProject(proj: { id: number; name: string; color?: string; region?: string | null }) {
  if (selectedProject.value?.id === proj.id) {
    selectedProject.value = null
    showProjectPicker.value = true
  } else {
    selectedProject.value = proj
    showProjectPicker.value = false
  }
}

function clearProject() {
  selectedProject.value = null
  showProjectPicker.value = true
}

// 周计划标题跟随选中周
const planTitle = computed(() => {
  if (planStore.currentPlan?.week_label) return planStore.currentPlan.week_label + ' 计划'
  return '周计划'
})

const planWeekLabel = computed(() => {
  const wl = planStore.currentPlan?.week_label as string | undefined
  if (!wl) return ''
  // "2025年第14周" → "第14周"
  return wl.replace(/^\d{4}年/, '')
})

// 切日期 → 加载该日期的日志和周计划
function onSelectDate(date: string) {
  selectedDate.value = date
}

watch(selectedDate, (date) => {
  logStore.fetchLogsByDate(date)
  planStore.fetchCurrentWeekPlan(date)
  loadWeekReview(date)
})

watch(workType, () => {
  showProjectPicker.value = true
  selectedProject.value = null
})

onShow(() => {
  uni.hideTabBar({ animation: false })
  logStore.fetchLogsByDate(selectedDate.value)
  planStore.fetchCurrentWeekPlan(selectedDate.value)
  loadWeekReview(selectedDate.value)
})

onMounted(() => {
  projectStore.fetchAllProjects()
  request<ApiResponse<{ available: boolean }>>({ url: '/api/config/llm/status' })
    .then(res => { llmReady.value = res.data.available })
    .catch(() => { llmReady.value = false })
})

// 手动保存
async function saveLog() {
  if (!newLogContent.value.trim()) {
    return uni.showToast({ title: '请输入工作内容', icon: 'none' })
  }
  if (!currentTypeProjects.value.length) {
    return uni.showToast({ title: '请联系管理员配置相关项目后再提交', icon: 'none', duration: 2500 })
  }
  if (!selectedProject.value) {
    return uni.showToast({ title: '请先选择项目', icon: 'none' })
  }
  const workTypeLabel = workTypes.find(t => t.key === workType.value)?.label ?? '项目'
  try {
    await logStore.createLog({
      content: newLogContent.value.trim(),
      log_date: selectedDate.value,
      hours: Number(hoursOptions[hoursIndex.value]) || 4,
      work_type: workTypeLabel,
      project_id: selectedProject.value?.id ?? undefined,
    } as Partial<DailyLog>)
    newLogContent.value = ''
    hoursIndex.value = 7
    logStore.fetchLogsByDate(selectedDate.value)
    weekBarRef.value?.refresh()
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || '保存失败', icon: 'none' })
  }
}

// AI 解析
async function handleAiParse(text: string) {
  try {
    const results = await logStore.aiParse(text)
    parsedLogs.value = results
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || 'AI 解析失败', icon: 'none' })
  } finally {
    aiInputRef.value?.finishParsing()
  }
}

function adoptParsed(item: Partial<DailyLog>) {
  // 回填内容
  newLogContent.value = item.content || ''

  // 回填工时
  const h = String(item.hours ?? 4)
  const hIdx = hoursOptions.indexOf(h)
  hoursIndex.value = hIdx >= 0 ? hIdx : 7

  // 回填工作类型 & 项目
  if (item.project_id) {
    const project = projectStore.allProjects.find(p => p.id === item.project_id)
    if (project) {
      const catMap: Record<string, string> = { '售前': 'presales', '内务': 'internal', '研发': 'rd', '项目': 'project' }
      workType.value = catMap[project.category] || 'project'
      selectedRegion.value = project.region || shanxiCities[0]
      selectedProject.value = { id: project.id, name: project.name, color: project.color, region: project.region }
      showProjectPicker.value = false
    }
  }

  // 移除已采纳的条目；若无剩余则关闭预览
  parsedLogs.value = parsedLogs.value.filter(i => i !== item)

  uni.showToast({ title: '已回填，请确认后保存', icon: 'none', duration: 1500 })
}

// 编辑（回填到输入框）
function handleEdit(log: DailyLog) {
  newLogContent.value = log.content
  const hIdx = hoursOptions.indexOf(String(log.hours))
  hoursIndex.value = hIdx >= 0 ? hIdx : 7
  // 回填工作类型
  const typeMap: Record<string, string> = { '售前': 'presales', '内务': 'internal', '研发': 'rd', '项目': 'project' }
  workType.value = typeMap[log.work_type] || 'project'
  // 回填项目
  if (log.project_id) {
    const project = projectStore.allProjects.find(p => p.id === log.project_id)
    if (project) {
      selectedRegion.value = project.region || '其他'
      selectedProject.value = { id: project.id, name: project.name, color: project.color, region: project.region }
      showProjectPicker.value = false
    }
  } else {
    selectedProject.value = null
  }
  logStore.deleteLog(log.id)
}

async function handleDelete(id: number) {
  uni.showModal({
    title: '确认删除',
    content: '删除后不可恢复',
    success: async (res) => {
      if (res.confirm) {
        await logStore.deleteLog(id)
        uni.showToast({ title: '已删除', icon: 'success' })
      }
    },
  })
}

// 根据文本估算 textarea 高度（rpx）：不依赖 auto-height，直接给初始高度
function calcHeightRpx(text: string, containerRpx = 600): number {
  const lineRpx = Math.round(28 * 1.6) // font-size 28rpx × line-height 1.6 = 44.8 → 45rpx
  const padRpx = 8
  if (!text || !text.trim()) return lineRpx + padRpx
  const charsPerLine = Math.max(1, Math.floor(containerRpx / 28))
  const lines = text.split('\n')
  let total = 0
  for (const line of lines) {
    total += Math.max(1, Math.ceil((line.length || 1) / charsPerLine))
  }
  return total * lineRpx + padRpx
}

// 周计划清单
interface PlanItem { text: string; done: boolean; editing?: boolean; project_id?: number | null; project_name?: string | null; project_color?: string | null }
const planItems = ref<PlanItem[]>([{ text: '', done: false }])
const planItemsKey = ref(0)

function parsePlanContent(raw: string): PlanItem[] {
  const defaultItem = (): PlanItem => ({ text: '', done: false })
  if (!raw) return [defaultItem()]
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.length) {
      return parsed.map((i: any) => ({ text: i.text || '', done: !!i.done, project_id: i.project_id ?? null, project_name: i.project_name ?? null, project_color: i.project_color ?? null }))
    }
  } catch { /* 旧版纯文本格式，按行拆分 */ }
  return raw.split('\n').filter(l => l.trim()).map(l => ({ text: l.trim(), done: false }))
}

let _planSaving = false

const weeklySummary = ref('')
const summaryHeight = ref(53)
const summaryLoading = ref(false)
const editingSummary = ref(false)

watch(() => planStore.currentPlan, (plan) => {
  if (_planSaving) return
  planItems.value = parsePlanContent((plan as any)?.content || '')
  const s = (plan as any)?.summary || ''
  weeklySummary.value = s
  summaryHeight.value = calcHeightRpx(s, 700)
  planItemsKey.value++
}, { immediate: true })

async function generateWeeklySummary() {
  if (summaryLoading.value) return
  summaryLoading.value = true
  try {
    const res = await request<ApiResponse<string>>({
      url: '/api/ai/week-review',
      method: 'POST',
      data: { date: selectedDate.value },
    })
    weeklySummary.value = res.data
    summaryHeight.value = calcHeightRpx(res.data, 700)
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || 'AI 生成失败', icon: 'none' })
  } finally {
    summaryLoading.value = false
  }
}

async function saveWeeklySummary() {
  const planId = planStore.currentPlan?.id
  if (!planId) {
    uni.showToast({ title: '请先保存周计划', icon: 'none' })
    return
  }
  try {
    await planStore.savePlan({ summary: weeklySummary.value } as any, selectedDate.value)
    uni.showToast({ title: '总结已保存', icon: 'success' })
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || '保存失败', icon: 'none' })
  }
}

function addPlanItem() {
  planItems.value.push({ text: '', done: false, editing: true })
}

function removePlanItem(i: number) {
  if (planItems.value.length === 1) {
    planItems.value[0].text = ''
    planItems.value[0].project_id = null
    planItems.value[0].project_name = null
  } else {
    planItems.value.splice(i, 1)
  }
}

// 周计划项目选择器
const planPickerIndex = ref<number | null>(null)
const planPickerType = ref('project')
const planPickerRegion = ref(shanxiCities[0])

const planPickerProjects = computed(() => {
  const type = workTypes.find(t => t.key === planPickerType.value)
  if (!type) return []
  const byCategory = projectStore.allProjects.filter(p => type.cats.includes(p.category))
  if (planPickerType.value === 'project') {
    return byCategory.filter(p => (p.region || '其他') === planPickerRegion.value)
  }
  return byCategory
})

function openPlanPicker(i: number) {
  planPickerIndex.value = i
}

function selectPlanItemProject(proj: { id: number; name: string; color?: string }) {
  if (planPickerIndex.value === null) return
  const item = planItems.value[planPickerIndex.value]
  item.project_id = proj.id
  item.project_name = proj.name
  item.project_color = proj.color || null
  planPickerIndex.value = null
}

function clearPlanItemProject(i: number) {
  planItems.value[i].project_id = null
  planItems.value[i].project_name = null
  planItems.value[i].project_color = null
}

async function savePlanContent() {
  const items = planItems.value
    .filter(i => i.text.trim())
    .map(({ editing, ...rest }) => rest)
  if (!items.length) {
    return uni.showToast({ title: '请输入计划内容', icon: 'none' })
  }
  _planSaving = true
  try {
    await planStore.savePlan({ content: JSON.stringify(items) } as any, selectedDate.value)
    uni.showToast({ title: '计划已保存', icon: 'success' })
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || '保存失败', icon: 'none' })
  } finally {
    _planSaving = false
  }
}
</script>

<style scoped>
.today-page {
  min-height: 100vh;
  background: #f5f6fa;
  padding: 24rpx;
  padding-bottom: 160rpx;
  box-sizing: border-box;
}
.section { margin-bottom: 24rpx; }
.section-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 16rpx;
}
.section-title { font-size: 30rpx; font-weight: 600; color: #333; margin-bottom: 16rpx; }
.toggle { font-size: 24rpx; color: #4f96e8; }
.empty-tip { text-align: center; padding: 40rpx; color: #999; font-size: 26rpx; }

/* 计划/总结 tab */
.plan-tabs {
  display: flex; gap: 0; background: #f0f4ff; border-radius: 16rpx; padding: 4rpx;
  flex-shrink: 0;
}
.plan-tab {
  font-size: 26rpx; color: #888;
  padding: 8rpx 32rpx; border-radius: 12rpx;
  white-space: nowrap;
}
.plan-tab.active { background: #fff; color: #333; font-weight: 600; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.08); }
.plan-week-num { font-size: 22rpx; color: #aaa; flex: 1; text-align: center; }

/* 周总结 */
.summary-display {
  padding: 20rpx 24rpx; min-height: 80rpx;
}
.summary-text {
  font-size: 28rpx; line-height: 1.7; color: #222; word-break: break-all;
}
.summary-placeholder-cls { font-size: 28rpx; color: #bbb; line-height: 1.7; }
.summary-textarea {
  display: block; width: 100%; box-sizing: border-box;
  font-size: 28rpx; line-height: 1.7;
  color: #222; padding: 20rpx 24rpx;
}
.summary-ai-btn {
  padding: 12rpx 28rpx; border-radius: 32rpx;
  font-size: 26rpx; background: #e8f0fe; color: #4f96e8;
}
.summary-ai-btn.loading { opacity: 0.6; }

/* 计划 */
.review-card {
  background: #fff; border-left: 6rpx solid #4f96e8; border-radius: 8rpx;
  padding: 16rpx; margin-top: 12rpx; font-size: 26rpx; color: #333;
}
.review-label { font-weight: 600; }
.plan-actions { display: flex; gap: 24rpx; margin-top: 16rpx; }
.action-link { font-size: 26rpx; color: #4f96e8; }

/* ── 录入卡片 ── */
.input-card {
  background: #fff;
  border-radius: 20rpx;
  padding: 0;
  overflow: hidden;
  box-shadow: 0 4rpx 24rpx rgba(0,0,0,0.07);
}

/* 工作类型 Tabs */
.type-tabs {
  display: flex;
  gap: 0;
  padding: 20rpx 20rpx 0;
  gap: 12rpx;
}
.type-tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  padding: 14rpx 0;
  border-radius: 12rpx;
  border: 2rpx solid transparent;
  background: #f8f9fa;
}
.type-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  flex-shrink: 0;
}
.type-label {
  font-size: 26rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
}

/* 项目选择区 */
.project-picker-area {
  margin: 16rpx 20rpx 0;
  background: #f8fafc;
  border-radius: 12rpx;
  overflow: hidden;
}

/* 地市横向滚动 */
.city-scroll { width: 100%; }
.city-row {
  display: flex;
  flex-direction: row;
  gap: 10rpx;
  padding: 14rpx 16rpx;
  white-space: nowrap;
}
.city-chip {
  display: inline-flex;
  align-items: center;
  padding: 8rpx 20rpx;
  border-radius: 20rpx;
  background: #fff;
  border: 1rpx solid #e5e7eb;
  flex-shrink: 0;
}
.city-chip.active {
  background: #4F96E8;
  border-color: #4F96E8;
}
.city-text {
  font-size: 24rpx;
  color: #6b7280;
  white-space: nowrap;
}
.city-chip.active .city-text { color: #fff; font-weight: 600; }

/* 项目列表 */
.project-list {
  border-top: 1rpx solid #f0f0f0;
  max-height: 280rpx;
  overflow-y: auto;
}
.project-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 18rpx 20rpx;
  border-bottom: 1rpx solid #f5f5f5;
  background: #fff;
}
.project-row.selected { background: #f0f7ff; }
.project-color-bar {
  width: 6rpx;
  height: 36rpx;
  border-radius: 3rpx;
  flex-shrink: 0;
}
.project-row-name {
  flex: 1;
  font-size: 26rpx;
  color: #333;
  line-height: 1.4;
}
.project-check {
  font-size: 28rpx;
  color: #4F96E8;
  font-weight: bold;
}
.project-empty {
  padding: 24rpx;
  text-align: center;
  font-size: 24rpx;
  color: #bbb;
}
.project-empty-warn {
  font-size: 24rpx;
  color: #e67e22;
  line-height: 1.5;
}

/* 文本输入 */
.log-textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  min-height: 240rpx;
  font-size: 28rpx;
  line-height: 1.7;
  color: #222;
  padding: 20rpx 24rpx;
}

/* 底部操作行 */
.input-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20rpx 20rpx;
  gap: 12rpx;
}
.footer-left { flex: 1; min-width: 0; }
.footer-right {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex-shrink: 0;
}

/* 未选中时的"选择项目"按钮 */
.pick-project-btn {
  display: inline-flex;
  align-items: center;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
  border: 1rpx dashed #4f96e8;
}
.pick-project-text {
  font-size: 22rpx;
  color: #4f96e8;
}

/* 选中项目标签 */
.selected-project-tag {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  background: #e8f2ff;
  border-radius: 20rpx;
  padding: 6rpx 12rpx 6rpx 16rpx;
  max-width: 240rpx;
}
.spt-name {
  font-size: 22rpx;
  color: #4f96e8;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.spt-clear {
  font-size: 28rpx;
  color: #4f96e8;
  line-height: 1;
}

/* 工时按钮 */
.hours-btn {
  display: flex;
  align-items: baseline;
  gap: 2rpx;
  background: #f3f4f6;
  padding: 10rpx 18rpx;
  border-radius: 12rpx;
}
.hours-num { font-size: 28rpx; font-weight: 700; color: #333; }
.hours-unit { font-size: 20rpx; color: #999; }

/* 保存按钮 */
.save-btn-primary {
  background: #1a1a1a;
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  padding: 12rpx 28rpx;
  border-radius: 12rpx;
  letter-spacing: 2rpx;
}
.save-btn { /* 兼容 AI 解析确认按钮 */
  background: #4f96e8; color: #fff; text-align: center;
  padding: 10rpx 32rpx; border-radius: 32rpx; font-size: 26rpx;
}
.save-btn.full { margin-top: 16rpx; width: 100%; padding: 16rpx; }

/* 周计划清单 */
.checklist { padding: 16rpx 20rpx 4rpx; }
.checklist-row {
  display: flex; align-items: flex-start; gap: 16rpx;
  padding: 10rpx 0; border-bottom: 1rpx solid #f5f5f5;
}
.checklist-row:last-of-type { border-bottom: none; }
.cl-checkbox {
  width: 40rpx; height: 40rpx; border-radius: 8rpx;
  border: 2rpx solid #d1d5db; background: #fff;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0; margin-top: 6rpx;
}
.cl-checkbox.checked { background: #4f96e8; border-color: #4f96e8; }
.cl-check { font-size: 24rpx; color: #fff; font-weight: bold; }
.cl-main { flex: 1; min-width: 0; }
.cl-project-row { margin-bottom: 6rpx; }
.cl-proj-tag {
  display: inline-flex; align-items: center; gap: 8rpx;
  border-left: 4rpx solid #94a3b8; padding-left: 10rpx;
}
.cl-proj-name { font-size: 22rpx; color: #4f96e8; }
.cl-proj-clear { font-size: 24rpx; color: #bbb; }
.cl-proj-add {
  display: inline-flex; align-items: center;
  border: 1rpx dashed #d1d5db; border-radius: 20rpx;
  padding: 4rpx 16rpx;
}
.cl-proj-add-text { font-size: 22rpx; color: #bbb; }
/* 展示态：<text> 天然按内容高度渲染，无 textarea auto-height 问题 */
.cl-text {
  width: 100%; font-size: 28rpx; color: #222; line-height: 1.6;
  padding: 4rpx 0;
}
.cl-text text { word-break: break-all; }
.cl-text.done { color: #aaa; text-decoration: line-through; }
.cl-text.placeholder { color: #bbb; }
.cl-input {
  display: block; width: 100%; font-size: 28rpx; color: #222; line-height: 1.6;
  box-sizing: border-box; padding: 4rpx 0;
}
.cl-placeholder { color: #bbb; font-size: 28rpx; line-height: 1.6; }
.cl-input.done { color: #aaa; text-decoration: line-through; }
.cl-remove { font-size: 36rpx; color: #ccc; line-height: 1; flex-shrink: 0; margin-top: 6rpx; }
.cl-add-btn {
  margin-top: 12rpx; padding: 12rpx 0;
  font-size: 26rpx; color: #4f96e8;
}
/* 周计划项目选择器弹层 */
.plan-picker-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.4); z-index: 999;
  display: flex; align-items: flex-end;
}
.plan-picker-sheet {
  width: 100%; background: #fff;
  border-radius: 28rpx 28rpx 0 0;
  padding-bottom: 40rpx;
  max-height: 75vh;
  display: flex; flex-direction: column;
}
.plan-picker-handle {
  width: 72rpx; height: 8rpx; border-radius: 4rpx;
  background: #e0e0e0; margin: 16rpx auto 8rpx; flex-shrink: 0;
}
.plan-picker-list {
  flex: 1; overflow: hidden; max-height: 360rpx;
  border-top: 1rpx solid #f0f0f0; margin-top: 12rpx;
}

/* AI 解析结果浮层 */
.parsed-modal-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.45); z-index: 999;
  display: flex; align-items: flex-end;
}
.parsed-modal {
  width: 100%; background: #fff;
  border-radius: 28rpx 28rpx 0 0;
  padding: 0 32rpx 40rpx;
  max-height: 70vh;
  display: flex; flex-direction: column;
}
.parsed-modal-handle {
  width: 72rpx; height: 8rpx; border-radius: 4rpx;
  background: #e0e0e0; margin: 16rpx auto 20rpx;
  flex-shrink: 0;
}
.parsed-modal-scroll { height: calc(70vh - 180rpx); }
.preview-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16rpx; flex-shrink: 0; }
.preview-title { font-size: 28rpx; font-weight: 600; color: #333; }
.btn-dismiss { font-size: 24rpx; color: #999; }
.parsed-item { padding: 16rpx 0; border-bottom: 1rpx solid #f0f0f0; }
.parsed-item:last-child { border-bottom: none; }
.parsed-header { display: flex; justify-content: space-between; margin-bottom: 8rpx; }
.parsed-project { font-size: 24rpx; color: #4f96e8; }
.parsed-hours { font-size: 24rpx; color: #666; }
.parsed-content { font-size: 28rpx; color: #333; line-height: 1.5; }
.parsed-item-footer { display: flex; justify-content: flex-end; margin-top: 12rpx; }
.btn-adopt {
  background: #4f96e8; color: #fff;
  font-size: 24rpx; font-weight: 600;
  padding: 10rpx 28rpx; border-radius: 32rpx;
}

</style>
