<template>
  <view class="week-page">
    <view class="week-header">
      <text class="week-title">{{ planStore.currentPlan?.week_label || '本周计划' }}</text>
      <text class="week-range">{{ planStore.currentPlan?.date_range || '' }}</text>
    </view>

    <!-- 周计划列表 -->
    <view class="section">
      <view class="section-header">
        <text class="section-title">计划任务</text>
        <text class="add-btn" @tap="handleAddPlan">+ 添加</text>
      </view>
      <view v-if="planStore.currentPlan">
        <PlanCard
          v-for="item in planStore.currentPlan.items"
          :key="item.id"
          :item="item"
          @tap="handleEditPlanItem(item)"
        />
      </view>
      <view v-else class="empty-tip">
        <text>本周还没有计划</text>
        <view class="btn-primary small" @tap="handleAddPlan">创建本周计划</view>
      </view>
    </view>

    <!-- 负责人评价 -->
    <view v-if="weekReview" class="section review-section">
      <text class="section-title">负责人评价</text>
      <view class="review-card">
        <text>{{ weekReview }}</text>
      </view>
    </view>

    <!-- 周总结统计 -->
    <view class="section">
      <text class="section-title">本周统计</text>
      <view class="stats-grid">
        <view class="stat-item">
          <text class="stat-num">{{ totalHours }}</text>
          <text class="stat-label">总工时</text>
        </view>
        <view class="stat-item">
          <text class="stat-num">{{ logStore.todayLogs.length }}</text>
          <text class="stat-label">日志数</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePlanStore } from '@/stores/plan.store'
import { useLogStore } from '@/stores/log.store'
import { request } from '@/api/request'
import type { PlanItem, ApiResponse } from '@shared/types'
import PlanCard from '@/components/PlanCard.vue'

const planStore = usePlanStore()
const logStore = useLogStore()

const weekReview = ref('')

const totalHours = computed(() =>
  logStore.todayLogs.reduce((sum, l) => sum + l.hours, 0)
)

async function loadWeekReview() {
  try {
    const today = new Date()
    const d = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
    const res = await request<ApiResponse<{ review: string } | null>>({ url: `/api/review/weekly?date=${d}` })
    weekReview.value = res.data?.review || ''
  } catch {
    weekReview.value = ''
  }
}

onShow(() => {
  planStore.fetchCurrentWeekPlan()
  loadWeekReview()
})

onMounted(() => {
  planStore.fetchCurrentWeekPlan()
})

function handleAddPlan() {
  // TODO: 跳转到计划编辑页或弹窗
  uni.showToast({ title: '计划编辑开发中', icon: 'none' })
}

function handleEditPlanItem(_item: PlanItem) {
  // TODO: 编辑计划项
  uni.showToast({ title: '编辑开发中', icon: 'none' })
}
</script>

<style scoped>
.week-page {
  min-height: 100vh;
  background: #f5f6fa;
  padding: 24rpx;
}
.week-header {
  background: #4f96e8;
  border-radius: 16rpx;
  padding: 32rpx;
  margin-bottom: 24rpx;
  color: #fff;
}
.week-title {
  display: block;
  font-size: 36rpx;
  font-weight: bold;
}
.week-range {
  display: block;
  font-size: 24rpx;
  opacity: 0.8;
  margin-top: 8rpx;
}
.section {
  margin-bottom: 24rpx;
}
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}
.section-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}
.add-btn {
  font-size: 26rpx;
  color: #4f96e8;
}
.empty-tip {
  text-align: center;
  padding: 60rpx 0;
  color: #999;
  font-size: 26rpx;
}
.btn-primary.small {
  display: inline-block;
  margin-top: 20rpx;
  padding: 12rpx 32rpx;
  background: #4f96e8;
  color: #fff;
  border-radius: 32rpx;
  font-size: 26rpx;
}
.review-section .review-card {
  background: #fff;
  border-radius: 12rpx;
  padding: 24rpx;
  font-size: 28rpx;
  color: #333;
  border-left: 6rpx solid #4f96e8;
}
.stats-grid {
  display: flex;
  gap: 16rpx;
}
.stat-item {
  flex: 1;
  background: #fff;
  border-radius: 12rpx;
  padding: 24rpx;
  text-align: center;
}
.stat-num {
  display: block;
  font-size: 40rpx;
  font-weight: bold;
  color: #4f96e8;
}
.stat-label {
  display: block;
  font-size: 24rpx;
  color: #999;
  margin-top: 8rpx;
}
</style>
