<template>
  <view class="team-page">
    <text class="page-title">团队总览</text>

    <view v-for="member in members" :key="member.id" class="member-card" @tap="viewMember(member)">
      <view class="member-header">
        <view class="avatar">{{ member.name.slice(0, 1) }}</view>
        <view class="member-info">
          <text class="member-name">{{ member.name }}</text>
          <text class="member-dept">{{ member.dept }}</text>
        </view>
        <text class="member-status" :class="member.status">
          {{ statusLabel(member.status) }}
        </text>
      </view>
      <view class="member-stats">
        <view class="stat-row">
          <text class="stat">本周日志：{{ member._logCount || 0 }}条</text>
          <text class="stat">工时：{{ member._totalHours || 0 }}h</text>
        </view>
      </view>
    </view>

    <view v-if="!members.length" class="empty-tip">
      <text>暂无团队成员</text>
    </view>

    <!-- 成员详情弹窗 -->
    <view v-if="selectedMember" class="modal-mask" @tap="selectedMember = null">
      <view class="modal-content" @tap.stop>
        <view class="modal-header">
          <text class="modal-title">{{ selectedMember.name }} 的日志</text>
          <text class="modal-close" @tap="selectedMember = null">关闭</text>
        </view>

        <!-- 日志列表 -->
        <scroll-view scroll-y class="log-scroll">
          <view v-for="log in memberLogs" :key="log.id" class="log-item">
            <view class="log-top">
              <text class="log-date">{{ log.log_date }}</text>
              <text class="log-hours">{{ log.hours }}h</text>
            </view>
            <text class="log-text">{{ log.content }}</text>
            <text v-if="log.problem" class="log-problem">问题：{{ log.problem }}</text>
          </view>
          <view v-if="!memberLogs.length" class="empty-tip">
            <text>本周暂无日志</text>
          </view>
        </scroll-view>

        <!-- 写评价 -->
        <view class="review-area">
          <text class="review-label">写评价</text>
          <textarea
            v-model="reviewText"
            class="review-input"
            placeholder="输入本周评价..."
            :maxlength="500"
          />
          <view class="btn-primary" @tap="submitReview">提交评价</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { request } from '@/api/request'
import type { User, DailyLog, ApiResponse } from '@shared/types'

interface MemberWithStats extends User {
  _logCount?: number
  _totalHours?: number
}

const members = ref<MemberWithStats[]>([])
const selectedMember = ref<MemberWithStats | null>(null)
const memberLogs = ref<DailyLog[]>([])
const reviewText = ref('')

function statusLabel(status: string) {
  const map: Record<string, string> = { active: '在职', pending: '待审批', inactive: '已停用' }
  return map[status] || status
}

async function loadMembers() {
  try {
    const res = await request<ApiResponse<MemberWithStats[]>>({ url: '/api/users?status=active' })
    // 获取每个成员本周统计
    const today = new Date()
    const dayOfWeek = today.getDay() || 7
    const monday = new Date(today)
    monday.setDate(today.getDate() - dayOfWeek + 1)
    const sunday = new Date(monday)
    sunday.setDate(monday.getDate() + 6)
    const start = monday.toISOString().slice(0, 10)
    const end = sunday.toISOString().slice(0, 10)

    for (const m of res.data) {
      try {
        const stats = await request<ApiResponse<{ log_count: number; total_hours: number }>>({
          url: `/api/logs/stats?user_id=${m.id}&start=${start}&end=${end}`,
        })
        m._logCount = stats.data.log_count
        m._totalHours = stats.data.total_hours
      } catch { /* ignore */ }
    }
    members.value = res.data
  } catch { /* ignore */ }
}

async function viewMember(member: MemberWithStats) {
  selectedMember.value = member
  reviewText.value = ''
  // 加载该成员本周日志
  const today = new Date()
  const dayOfWeek = today.getDay() || 7
  const monday = new Date(today)
  monday.setDate(today.getDate() - dayOfWeek + 1)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
  try {
    const [logsRes, reviewRes] = await Promise.all([
      request<ApiResponse<DailyLog[]>>({
        url: `/api/logs?user_id=${member.id}&start=${monday.toISOString().slice(0, 10)}&end=${sunday.toISOString().slice(0, 10)}`,
      }),
      request<ApiResponse<{ review: string } | null>>({
        url: `/api/review/weekly?user_id=${member.id}&date=${todayStr}`,
      }),
    ])
    memberLogs.value = logsRes.data
    reviewText.value = reviewRes.data?.review || ''
  } catch {
    memberLogs.value = []
  }
}

async function submitReview() {
  if (!reviewText.value.trim()) {
    return uni.showToast({ title: '请输入评价内容', icon: 'none' })
  }
  const today = new Date()
  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
  try {
    await request({
      url: '/api/review/weekly',
      method: 'PUT',
      data: { user_id: selectedMember.value!.id, date: todayStr, review: reviewText.value },
    })
    uni.showToast({ title: '评价已提交', icon: 'success' })
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || '提交失败', icon: 'none' })
  }
}

onShow(() => { loadMembers() })
</script>

<style scoped>
.team-page {
  min-height: 100vh;
  background: #f5f6fa;
  padding: 24rpx;
}
.page-title {
  display: block;
  font-size: 36rpx;
  font-weight: bold;
  color: #333;
  margin-bottom: 24rpx;
}
.member-card {
  background: #fff;
  border-radius: 12rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
}
.member-header {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.avatar {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: #4f96e8;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  font-weight: bold;
}
.member-info { flex: 1; }
.member-name {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}
.member-dept {
  display: block;
  font-size: 22rpx;
  color: #999;
}
.member-status {
  font-size: 22rpx;
  padding: 4rpx 16rpx;
  border-radius: 8rpx;
}
.member-status.active { background: #e8f5e9; color: #4caf50; }
.member-status.pending { background: #fff3e0; color: #ff9800; }
.member-status.inactive { background: #f0f0f0; color: #999; }
.member-stats {
  margin-top: 12rpx;
  padding-top: 12rpx;
  border-top: 1rpx solid #f0f0f0;
}
.stat-row { display: flex; gap: 32rpx; }
.stat { font-size: 24rpx; color: #666; }
.empty-tip { text-align: center; padding: 80rpx; color: #999; font-size: 28rpx; }

/* 弹窗 */
.modal-mask {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: flex-end;
  z-index: 999;
}
.modal-content {
  background: #fff;
  width: 100%;
  border-radius: 24rpx 24rpx 0 0;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx 32rpx;
  border-bottom: 1rpx solid #f0f0f0;
}
.modal-title { font-size: 32rpx; font-weight: 600; color: #333; }
.modal-close { font-size: 28rpx; color: #4f96e8; }
.log-scroll { flex: 1; padding: 16rpx 32rpx; max-height: 50vh; }
.log-item {
  padding: 16rpx 0;
  border-bottom: 1rpx solid #f5f5f5;
}
.log-top { display: flex; justify-content: space-between; margin-bottom: 8rpx; }
.log-date { font-size: 24rpx; color: #999; }
.log-hours { font-size: 24rpx; color: #666; }
.log-text { font-size: 28rpx; color: #333; line-height: 1.5; }
.log-problem { display: block; font-size: 24rpx; color: #e65c5c; margin-top: 8rpx; }

.review-area {
  padding: 24rpx 32rpx;
  border-top: 1rpx solid #f0f0f0;
}
.review-label { display: block; font-size: 28rpx; font-weight: 600; color: #333; margin-bottom: 12rpx; }
.review-input { width: 100%; min-height: 120rpx; font-size: 28rpx; background: #f9f9f9; border-radius: 12rpx; padding: 16rpx; box-sizing: border-box; line-height: 1.6; }
.btn-primary {
  margin-top: 16rpx;
  background: #4f96e8;
  color: #fff;
  text-align: center;
  padding: 20rpx;
  border-radius: 40rpx;
  font-size: 28rpx;
}
</style>
