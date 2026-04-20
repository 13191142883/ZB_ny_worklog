<template>
  <view class="projects-page">
    <text class="page-title">我的项目</text>

    <!-- 筛选区 -->
    <view class="filter-bar">
      <input
        v-model="keyword"
        class="search-input"
        placeholder="搜索项目名称"
        confirm-type="search"
      />
      <view v-if="regions.length" class="filter-row">
        <text class="filter-label">地市</text>
        <view class="filter-tags">
          <text class="tag" :class="{ active: regionFilter === '' }" @tap="regionFilter = ''">全部</text>
          <text
            v-for="r in regions"
            :key="r"
            class="tag"
            :class="{ active: regionFilter === r }"
            @tap="regionFilter = r"
          >{{ r }}</text>
        </view>
      </view>
      <view class="filter-row">
        <text class="filter-label">分类</text>
        <view class="filter-tags">
          <text
            class="tag"
            :class="{ active: categoryFilter === '' }"
            @tap="categoryFilter = ''"
          >全部 {{ categoryStats[''] }}</text>
          <text
            v-for="t in workTypes"
            :key="t"
            class="tag"
            :class="{ active: categoryFilter === t }"
            @tap="categoryFilter = t"
          >{{ t }} {{ categoryStats[t] }}</text>
        </view>
      </view>
      <view class="filter-row">
        <text class="filter-label">状态</text>
        <view class="filter-tags">
          <text
            class="tag"
            :class="{ active: statusFilter === '' }"
            @tap="statusFilter = ''"
          >全部</text>
          <text
            class="tag"
            :class="{ active: statusFilter === '进行中' }"
            @tap="statusFilter = '进行中'"
          >进行中</text>
          <text
            class="tag"
            :class="{ active: statusFilter === '已归档' }"
            @tap="statusFilter = '已归档'"
          >已归档</text>
        </view>
      </view>
      <view class="date-row">
        <text class="date-btn" @tap="showRangeCal = true">{{ dateStart || '开始日期' }}</text>
        <text class="date-sep">至</text>
        <text class="date-btn" @tap="showRangeCal = true">{{ dateEnd || '结束日期' }}</text>
        <text v-if="dateStart || dateEnd" class="clear-btn" @tap="dateStart = ''; dateEnd = ''">清除</text>
      </view>
    </view>

    <!-- 结果计数 -->
    <text class="result-count">共 {{ filteredProjects.length }} 个项目</text>

    <!-- 项目列表 -->
    <view v-for="project in filteredProjects" :key="project.id" class="project-card">
      <view class="project-header" @tap="toggleProject(project.id)">
        <view class="project-dot" :style="{ backgroundColor: project.color }" />
        <view class="project-title">
          <text class="project-name">
            <text v-if="(project as any).project_code" class="project-code">[{{ (project as any).project_code }}] </text>
            {{ project.name }}
          </text>
          <view class="project-tags">
            <text class="category-tag">{{ (project as any).category }}</text>
            <text v-if="(project as any).client" class="client-tag">{{ (project as any).client }}</text>
          </view>
        </view>
        <text class="expand-icon">{{ expandedId === project.id ? '收起' : '展开' }}</text>
      </view>

      <view v-if="expandedId === project.id" class="project-logs">
        <view v-if="projectLogsLoading" class="loading-tip">
          <text>加载中...</text>
        </view>
        <view v-else-if="projectLogs.length">
          <view v-for="log in projectLogs" :key="log.id" class="log-item">
            <view class="log-top">
              <text class="log-date">{{ log.log_date }}</text>
              <text class="log-hours">{{ log.hours }}h</text>
            </view>
            <text class="log-content">{{ log.content }}</text>
            <text v-if="log.problem" class="log-problem">问题：{{ log.problem }}</text>
          </view>
        </view>
        <view v-else class="empty-tip small">
          <text>{{ (dateStart || dateEnd) ? '该时间范围内无日志' : '该项目暂无日志' }}</text>
        </view>
      </view>
    </view>

    <view v-if="!filteredProjects.length" class="empty-tip">
      <text>没有匹配的项目</text>
    </view>
  </view>
  <BottomNav current="projects" />
  <CalendarPicker
    :visible="showRangeCal"
    mode="range"
    :range-start="dateStart"
    :range-end="dateEnd"
    @range-change="onRangeChange"
    @close="showRangeCal = false"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useProjectStore } from '@/stores/project.store'
import { request } from '@/api/request'
import type { DailyLog, ApiResponse } from '@shared/types'
import BottomNav from '@/components/BottomNav.vue'
import CalendarPicker from '@/components/CalendarPicker.vue'

const projectStore = useProjectStore()

const keyword = ref('')
const categoryFilter = ref('')
const statusFilter = ref('')
const regionFilter = ref('')
const showRangeCal = ref(false)
const archivedProjects = ref<typeof projectStore.allProjects>([])
const archivedLoaded = ref(false)

async function ensureArchivedLoaded() {
  if (archivedLoaded.value) return
  try {
    const res = await request<{ code: number; data: typeof projectStore.allProjects }>({
      url: '/api/projects/all?include_archived=1',
    })
    archivedProjects.value = res.data.filter(p => p.status === '已归档')
    archivedLoaded.value = true
  } catch { /* ignore */ }
}

watch(statusFilter, async (val) => {
  if (val === '已归档') await ensureArchivedLoaded()
})

function localDate(d: Date = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function onRangeChange({ start, end }: { start: string; end: string }) {
  dateStart.value = start
  dateEnd.value = end
}

const today = new Date()
const threeMonthsAgo = new Date(today)
threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3)
const dateStart = ref(localDate(threeMonthsAgo))
const dateEnd = ref(localDate(today))

const expandedId = ref<number | null>(null)
const projectLogs = ref<DailyLog[]>([])
const projectLogsLoading = ref(false)

const workTypes = ['项目', '售前', '内务', '研发']

// 根据状态筛选使用不同数据源
const sourceProjects = computed(() =>
  statusFilter.value === '已归档' ? archivedProjects.value : projectStore.allProjects
)

// 从有权限的所有项目中提取地市列表
const regions = computed(() => {
  const set = new Set(projectStore.allProjects.map(p => p.region || '').filter(Boolean))
  return Array.from(set).sort()
})

// keyword + status + region 过滤（不含 category）
const preFilteredProjects = computed(() =>
  sourceProjects.value.filter(p => {
    if (keyword.value && !p.name.includes(keyword.value)) return false
    if (regionFilter.value && (p.region || '') !== regionFilter.value) return false
    return true
  })
)

const filteredProjects = computed(() =>
  preFilteredProjects.value.filter(p =>
    !categoryFilter.value || p.category === categoryFilter.value
  )
)

const categoryStats = computed(() => {
  const stats: Record<string, number> = { '': preFilteredProjects.value.length }
  for (const t of workTypes) {
    stats[t] = preFilteredProjects.value.filter(p => p.category === t).length
  }
  return stats
})

onShow(() => {
  uni.hideTabBar({ animation: false })
  projectStore.fetchAllProjects()
})

async function toggleProject(id: number) {
  if (expandedId.value === id) {
    expandedId.value = null
    return
  }
  expandedId.value = id
  projectLogsLoading.value = true
  try {
    let url = `/api/logs?project_id=${id}`
    if (dateStart.value && dateEnd.value) {
      url += `&start=${dateStart.value}&end=${dateEnd.value}`
    }
    const res = await request<ApiResponse<DailyLog[]>>({ url })
    projectLogs.value = res.data
  } catch {
    projectLogs.value = []
  } finally {
    projectLogsLoading.value = false
  }
}
</script>

<style scoped>
.projects-page {
  min-height: 100vh;
  background: #f5f6fa;
  padding: 24rpx;
  padding-bottom: 160rpx;
}
.page-title {
  display: block;
  font-size: 36rpx;
  font-weight: bold;
  color: #333;
  margin-bottom: 20rpx;
}

/* 筛选区 */
.filter-bar {
  background: #fff;
  border-radius: 12rpx;
  padding: 20rpx;
  margin-bottom: 20rpx;
}
.search-input {
  width: 100%;
  box-sizing: border-box;
  background: #f5f6fa;
  border-radius: 32rpx;
  height: 72rpx;
  line-height: 72rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  margin-bottom: 16rpx;
}
.filter-row {
  margin-bottom: 12rpx;
}
.filter-label {
  font-size: 24rpx;
  color: #999;
  margin-bottom: 8rpx;
}
.filter-tags {
  display: flex;
  gap: 12rpx;
  flex-wrap: wrap;
}
.tag {
  font-size: 24rpx;
  padding: 8rpx 24rpx;
  border-radius: 24rpx;
  background: #f5f6fa;
  color: #666;
}
.tag.active {
  background: #4f96e8;
  color: #fff;
}
.date-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.date-btn {
  font-size: 24rpx;
  color: #4f96e8;
  background: #e8f0fe;
  padding: 8rpx 20rpx;
  border-radius: 8rpx;
}
.date-sep {
  font-size: 24rpx;
  color: #999;
}
.clear-btn {
  font-size: 24rpx;
  color: #e65c5c;
  margin-left: 8rpx;
}

.result-count {
  display: block;
  font-size: 24rpx;
  color: #999;
  margin-bottom: 12rpx;
}

/* 项目卡片 */
.project-card {
  background: #fff;
  border-radius: 12rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
}
.project-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.project-dot {
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  flex-shrink: 0;
}
.project-title {
  flex: 1;
  min-width: 0;
}
.project-name {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}
.project-code {
  color: #4f96e8;
  font-weight: bold;
}
.project-tags {
  display: flex;
  gap: 8rpx;
  margin-top: 6rpx;
  flex-wrap: wrap;
}
.category-tag {
  display: inline-block;
  font-size: 20rpx;
  color: #4f96e8;
  background: #e8f0fe;
  padding: 2rpx 12rpx;
  border-radius: 6rpx;
}
.client-tag {
  display: inline-block;
  font-size: 20rpx;
  color: #666;
  background: #f5f5f5;
  padding: 2rpx 12rpx;
  border-radius: 6rpx;
}
.expand-icon {
  font-size: 24rpx;
  color: #4f96e8;
  flex-shrink: 0;
}
.project-logs {
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid #f0f0f0;
}
.log-item {
  padding: 16rpx 0;
  border-bottom: 1rpx solid #f5f5f5;
}
.log-item:last-child {
  border-bottom: none;
}
.log-top {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8rpx;
}
.log-date {
  font-size: 24rpx;
  color: #999;
}
.log-hours {
  font-size: 24rpx;
  color: #666;
}
.log-content {
  font-size: 28rpx;
  color: #333;
  line-height: 1.5;
}
.log-problem {
  display: block;
  font-size: 24rpx;
  color: #e65c5c;
  margin-top: 8rpx;
}
.loading-tip {
  text-align: center;
  padding: 24rpx;
  color: #999;
  font-size: 26rpx;
}
.empty-tip {
  text-align: center;
  padding: 80rpx;
  color: #999;
  font-size: 28rpx;
}
.empty-tip.small {
  padding: 24rpx;
}
</style>
