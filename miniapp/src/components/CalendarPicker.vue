<template>
  <view v-if="visible" class="cal-mask" @tap="$emit('close')">
    <view class="cal-panel" @tap.stop>
      <!-- 月份导航 -->
      <view class="cal-header">
        <text class="cal-nav" @tap="prevMonth">←</text>
        <text class="cal-month-title">{{ displayMonth }}</text>
        <text class="cal-nav" :class="{ disabled: !canNextMonth }" @tap="nextMonth">→</text>
      </view>

      <!-- 星期标题 -->
      <view class="cal-weekdays">
        <text v-for="w in ['日','一','二','三','四','五','六']" :key="w" class="cal-wd">{{ w }}</text>
      </view>

      <!-- 日期格子 -->
      <view class="cal-grid">
        <view
          v-for="(cell, i) in cells"
          :key="i"
          class="cal-cell"
          :class="cellClass(cell)"
          @tap="cell.date ? selectDate(cell.date) : null"
        >
          <view class="cal-dot-wrap">
            <text class="cal-num" v-if="cell.date">{{ cell.day }}</text>
          </view>
          <view v-if="cell.date && logDateSet.has(cell.date)" class="cal-log-dot" />
        </view>
      </view>

      <!-- range 模式：显示当前选中范围 -->
      <view v-if="mode === 'range'" class="cal-range-info">
        <text class="cal-range-text">
          {{ rangeStart || '开始日期' }} 至 {{ rangeEnd || '结束日期' }}
        </text>
        <view v-if="rangeStart && rangeEnd" class="cal-confirm-btn" @tap="confirmRange">确定</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

const props = withDefaults(defineProps<{
  visible: boolean
  mode: 'single' | 'range'
  value?: string
  rangeStart?: string
  rangeEnd?: string
  maxDate?: string
  logDates?: string[]
}>(), {
  value: '',
  rangeStart: '',
  rangeEnd: '',
  logDates: () => [],
})

const emit = defineEmits<{
  close: []
  select: [date: string]
  'range-change': [{ start: string; end: string }]
}>()

function localDate(d: Date = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const todayStr = localDate()
const maxDateStr = computed(() => props.maxDate || todayStr)

// 当前展示的年月（YYYY-MM）
const initMonth = computed(() => {
  const base = (props.mode === 'range' ? props.rangeStart : props.value) || todayStr
  return base.slice(0, 7)
})
const calMonth = ref('')

// 每次打开时初始化到正确月份
import { watch } from 'vue'
watch(() => props.visible, (v) => {
  if (v) calMonth.value = initMonth.value
})

const displayMonth = computed(() => {
  const [y, m] = (calMonth.value || initMonth.value).split('-')
  return `${y}年${parseInt(m)}月`
})

const canNextMonth = computed(() => {
  const [y, m] = (calMonth.value || initMonth.value).split('-').map(Number)
  const [my, mm] = maxDateStr.value.split('-').map(Number)
  return y < my || (y === my && m < mm)
})

function prevMonth() {
  const [y, m] = (calMonth.value || initMonth.value).split('-').map(Number)
  const d = new Date(y, m - 2, 1)
  calMonth.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function nextMonth() {
  if (!canNextMonth.value) return
  const [y, m] = (calMonth.value || initMonth.value).split('-').map(Number)
  const d = new Date(y, m, 1)
  calMonth.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

interface Cell { date: string; day: number }

const cells = computed<(Cell | { date: ''; day: 0 })[]>(() => {
  const month = calMonth.value || initMonth.value
  const [y, m] = month.split('-').map(Number)
  const firstDay = new Date(y, m - 1, 1)
  const lastDay = new Date(y, m, 0)
  const startDow = firstDay.getDay() // 0=Sun
  const total = lastDay.getDate()
  const result: (Cell | { date: ''; day: 0 })[] = []
  for (let i = 0; i < startDow; i++) result.push({ date: '', day: 0 })
  for (let d = 1; d <= total; d++) {
    const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    result.push({ date: dateStr, day: d })
  }
  // 补齐到42格
  while (result.length < 42) result.push({ date: '', day: 0 })
  return result
})

const logDateSet = computed(() => new Set(props.logDates))

// range 模式内部临时状态
const tempStart = ref(props.rangeStart || '')
const tempEnd = ref(props.rangeEnd || '')

watch(() => props.rangeStart, v => { tempStart.value = v || '' })
watch(() => props.rangeEnd, v => { tempEnd.value = v || '' })

function selectDate(date: string) {
  if (date > maxDateStr.value) return
  if (props.mode === 'single') {
    emit('select', date)
    emit('close')
    return
  }
  // range 模式
  if (!tempStart.value || (tempStart.value && tempEnd.value)) {
    tempStart.value = date
    tempEnd.value = ''
  } else {
    if (date < tempStart.value) {
      tempEnd.value = tempStart.value
      tempStart.value = date
    } else {
      tempEnd.value = date
    }
  }
}

function confirmRange() {
  emit('range-change', { start: tempStart.value, end: tempEnd.value })
  emit('close')
}

function cellClass(cell: Cell | { date: ''; day: 0 }) {
  if (!cell.date) return 'empty'
  const classes: string[] = []
  const date = cell.date
  if (date > maxDateStr.value) classes.push('disabled')
  if (date === todayStr) classes.push('today')

  if (props.mode === 'single') {
    if (date === props.value) classes.push('selected')
  } else {
    const s = tempStart.value
    const e = tempEnd.value
    if (date === s) classes.push('range-start')
    if (date === e) classes.push('range-end')
    if (s && e && date > s && date < e) classes.push('in-range')
    if (date === s && !e) classes.push('selected')
  }
  return classes.join(' ')
}
</script>

<style scoped>
.cal-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.45); z-index: 9999;
  display: flex; align-items: center; justify-content: center;
}
.cal-panel {
  background: #fff; border-radius: 20rpx; width: 88%;
  padding: 24rpx 20rpx 20rpx; box-shadow: 0 8rpx 40rpx rgba(0,0,0,0.18);
}

.cal-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 20rpx; padding: 0 8rpx;
}
.cal-month-title { font-size: 30rpx; font-weight: 600; color: #222; }
.cal-nav {
  font-size: 36rpx; color: #4f96e8; padding: 0 16rpx; font-weight: bold;
}
.cal-nav.disabled { color: #ddd; }

.cal-weekdays {
  display: flex; margin-bottom: 8rpx;
}
.cal-wd {
  flex: 1; text-align: center; font-size: 22rpx; color: #aaa;
  padding: 6rpx 0;
}

.cal-grid {
  display: flex; flex-wrap: wrap;
}
.cal-cell {
  width: calc(100% / 7);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 6rpx 0;
}
.cal-cell.empty { pointer-events: none; }
.cal-cell.disabled .cal-num { color: #ddd; }

.cal-dot-wrap {
  width: 60rpx; height: 60rpx; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
}
.cal-num { font-size: 26rpx; color: #333; }

/* 今天 */
.cal-cell.today .cal-dot-wrap {
  border: 2rpx solid #4f96e8;
}
.cal-cell.today .cal-num { color: #4f96e8; font-weight: 600; }

/* 选中 / range start/end */
.cal-cell.selected .cal-dot-wrap,
.cal-cell.range-start .cal-dot-wrap,
.cal-cell.range-end .cal-dot-wrap {
  background: #4f96e8;
}
.cal-cell.selected .cal-num,
.cal-cell.range-start .cal-num,
.cal-cell.range-end .cal-num { color: #fff; font-weight: 600; }

/* 日志小点 */
.cal-log-dot {
  width: 8rpx; height: 8rpx; border-radius: 50%;
  background: #4f96e8; margin-top: 4rpx;
}
.cal-cell.selected .cal-log-dot,
.cal-cell.range-start .cal-log-dot,
.cal-cell.range-end .cal-log-dot { background: #fff; }

/* 区间填充 */
.cal-cell.in-range {
  background: #e8f2ff;
}
.cal-cell.in-range .cal-num { color: #4f96e8; }

/* range-start 右侧背景 / range-end 左侧背景 */
.cal-cell.range-start { background: linear-gradient(to right, #fff 50%, #e8f2ff 50%); }
.cal-cell.range-end   { background: linear-gradient(to left,  #fff 50%, #e8f2ff 50%); }

/* range 信息栏 */
.cal-range-info {
  margin-top: 16rpx; padding-top: 16rpx;
  border-top: 1rpx solid #f0f0f0;
  display: flex; align-items: center; justify-content: space-between;
}
.cal-range-text { font-size: 24rpx; color: #666; }
.cal-confirm-btn {
  background: #4f96e8; color: #fff;
  font-size: 26rpx; padding: 10rpx 32rpx; border-radius: 32rpx;
}
</style>
