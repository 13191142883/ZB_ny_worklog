<template>
  <view class="week-wrap">
    <view class="week-header">
      <text class="nav-btn" @tap="changeWeek(-1)">←</text>
      <text class="week-title" @tap="openCal">{{ weekTitle }} ▼</text>
      <text v-if="!isCurrentWeek" class="back-btn" @tap="backToThisWeek">回本周</text>
      <text class="nav-btn" :class="{ disabled: weekOffset >= 1 }" @tap="changeWeek(1)">→</text>
    </view>
    <view class="week-bar">
      <view
        v-for="(day, i) in days"
        :key="i"
        class="day-item"
        :class="{ active: day.date === selectedDate, today: day.isToday }"
        @tap="$emit('select', day.date)"
      >
        <text class="day-label">{{ day.label }}</text>
        <text class="day-num">{{ day.num }}</text>
        <view v-if="day.hasLog" class="day-dot" />
      </view>
    </view>
  </view>

  <CalendarPicker
    :visible="showCal"
    mode="single"
    :value="selectedDate"
    :log-dates="calLogDates"
    @select="onDatePick"
    @close="showCal = false"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import CalendarPicker from './CalendarPicker.vue'
import { request } from '@/api/request'
import type { ApiResponse } from '@shared/types'

const props = defineProps<{
  selectedDate: string
  logDates?: string[]
}>()
const emit = defineEmits<{ select: [date: string] }>()

const weekLabels = ['一', '二', '三', '四', '五', '六', '日']
const showCal = ref(false)
const calLogDates = ref<string[]>([])

async function openCal() {
  showCal.value = true
  // 拉取近 3 个月有日志的日期
  const end = todayStr
  const startDate = new Date()
  startDate.setMonth(startDate.getMonth() - 2)
  startDate.setDate(1)
  const start = localDate(startDate)
  try {
    const res = await request<ApiResponse<string[]>>({ url: `/api/logs/dates?start=${start}&end=${end}` })
    calLogDates.value = res.data
  } catch { /* ignore */ }
}

// weekOffset: 0=本周, -1=上周, -2=上上周...
const weekOffset = ref(0)
const weekLogDates = ref<string[]>([])

function localDate(d: Date = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
const todayStr = localDate()

const monday = computed(() => {
  const today = new Date()
  const dayOfWeek = today.getDay() || 7
  const m = new Date(today)
  m.setDate(today.getDate() - dayOfWeek + 1 + weekOffset.value * 7)
  m.setHours(0, 0, 0, 0)
  return m
})

const isCurrentWeek = computed(() => weekOffset.value === 0)

const weekTitle = computed(() => {
  const m = monday.value
  const sun = new Date(m)
  sun.setDate(m.getDate() + 6)
  const fmt = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`
  if (weekOffset.value === 0) return `本周 ${fmt(m)}-${fmt(sun)}`
  if (weekOffset.value === -1) return `上周 ${fmt(m)}-${fmt(sun)}`
  if (weekOffset.value === 1) return `下周 ${fmt(m)}-${fmt(sun)}`
  return `${fmt(m)}-${fmt(sun)}`
})

async function fetchWeekLogDates() {
  const m = monday.value
  const sun = new Date(m)
  sun.setDate(m.getDate() + 6)
  const start = localDate(m)
  const end = localDate(sun)
  try {
    const res = await request<ApiResponse<string[]>>({ url: `/api/logs/dates?start=${start}&end=${end}` })
    weekLogDates.value = res.data
  } catch { weekLogDates.value = [] }
}

watch(monday, () => fetchWeekLogDates(), { immediate: true })

const days = computed(() => {
  const m = monday.value
  const logDateSet = new Set([...(props.logDates || []), ...weekLogDates.value])
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(m)
    d.setDate(m.getDate() + i)
    const dateStr = localDate(d)
    return {
      label: weekLabels[i],
      num: d.getDate(),
      date: dateStr,
      isToday: dateStr === todayStr,
      hasLog: logDateSet.has(dateStr),
    }
  })
})

function changeWeek(dir: number) {
  if (dir > 0 && weekOffset.value >= 1) return
  weekOffset.value += dir
  emit('select', days.value[0].date)
}

function backToThisWeek() {
  weekOffset.value = 0
  emit('select', todayStr)
}

defineExpose({ refresh: fetchWeekLogDates })

function onDatePick(picked: string) {
  // 计算该日期所在周的 offset
  const pickedDate = new Date(picked)
  const today = new Date()
  const todayDow = today.getDay() || 7
  const todayMonday = new Date(today)
  todayMonday.setDate(today.getDate() - todayDow + 1)
  todayMonday.setHours(0, 0, 0, 0)

  const pickedDow = pickedDate.getDay() || 7
  const pickedMonday = new Date(pickedDate)
  pickedMonday.setDate(pickedDate.getDate() - pickedDow + 1)
  pickedMonday.setHours(0, 0, 0, 0)

  const diffWeeks = Math.round((pickedMonday.getTime() - todayMonday.getTime()) / (7 * 86400000))
  weekOffset.value = diffWeeks
  emit('select', picked)
}

</script>

<style scoped>
.week-wrap {
  background: #fff;
  border-radius: 16rpx;
  margin-bottom: 24rpx;
  overflow: hidden;
}
.week-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16rpx 24rpx 0;
}
.week-title {
  font-size: 26rpx;
  color: #666;
  font-weight: 500;
}
.nav-btn {
  font-size: 32rpx;
  color: #4f96e8;
  padding: 0 16rpx;
  font-weight: bold;
}
.nav-btn.disabled {
  color: #ddd;
}
.back-btn {
  font-size: 22rpx;
  color: #fff;
  background: #4f96e8;
  padding: 4rpx 16rpx;
  border-radius: 16rpx;
}
.week-bar {
  display: flex;
  padding: 12rpx 8rpx 16rpx;
}
.day-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  padding: 12rpx 0;
  border-radius: 12rpx;
  position: relative;
}
.day-item.active {
  background: #4f96e8;
}
.day-item.active .day-label,
.day-item.active .day-num {
  color: #fff;
}
.day-label {
  font-size: 22rpx;
  color: #999;
}
.day-num {
  font-size: 28rpx;
  color: #333;
  font-weight: 600;
}
.day-item.today .day-num {
  color: #4f96e8;
}
/* 今日选中时强制白色，避免蓝字压蓝底 */
.day-item.active.today .day-label,
.day-item.active.today .day-num {
  color: #fff;
}
.day-dot {
  width: 8rpx;
  height: 8rpx;
  border-radius: 50%;
  background: #4f96e8;
}
.day-item.active .day-dot {
  background: #fff;
}
</style>
