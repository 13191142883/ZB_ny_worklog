<template>
  <view class="approval-page">
    <text class="page-title">用户审批</text>
    <view v-for="user in pendingUsers" :key="user.id" class="user-card">
      <view class="user-info">
        <text class="user-name">{{ user.name }}</text>
        <text class="user-phone">{{ user.phone }}</text>
        <text class="user-dept">{{ user.dept }}</text>
      </view>
      <view class="user-actions">
        <view class="btn-approve" @tap="approve(user.id)">通过</view>
        <view class="btn-reject" @tap="reject(user.id)">拒绝</view>
      </view>
    </view>
    <view v-if="!pendingUsers.length" class="empty-tip">
      <text>没有待审批用户</text>
    </view>

    <!-- 系统设置入口 -->
    <view class="settings-section">
      <text class="section-title">系统设置</text>
      <view class="settings-list">
        <view class="settings-item" @tap="uni.navigateTo({ url: '/pages/admin-llm/index' })">
          <text>LLM 模型配置</text>
          <text class="arrow">›</text>
        </view>
        <view class="settings-item" @tap="uni.navigateTo({ url: '/pages/admin-prompts/index' })">
          <text>提示词管理</text>
          <text class="arrow">›</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { request } from '@/api/request'
import type { User, ApiResponse } from '@shared/types'

const pendingUsers = ref<User[]>([])

onMounted(async () => {
  try {
    const res = await request<ApiResponse<User[]>>({ url: '/api/users?status=pending' })
    pendingUsers.value = res.data
  } catch {
    // 后端未就绪时静默
  }
})

async function approve(id: number) {
  await request({ url: `/api/users/${id}/approve`, method: 'PUT' })
  pendingUsers.value = pendingUsers.value.filter(u => u.id !== id)
  uni.showToast({ title: '已通过', icon: 'success' })
}

async function reject(id: number) {
  await request({ url: `/api/users/${id}/reject`, method: 'PUT' })
  pendingUsers.value = pendingUsers.value.filter(u => u.id !== id)
  uni.showToast({ title: '已拒绝', icon: 'success' })
}
</script>

<style scoped>
.approval-page {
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
.user-card {
  background: #fff;
  border-radius: 12rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.user-info {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.user-name {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}
.user-phone {
  font-size: 24rpx;
  color: #666;
}
.user-dept {
  font-size: 22rpx;
  color: #999;
}
.user-actions {
  display: flex;
  gap: 12rpx;
}
.btn-approve {
  padding: 10rpx 24rpx;
  background: #4caf50;
  color: #fff;
  border-radius: 24rpx;
  font-size: 24rpx;
}
.btn-reject {
  padding: 10rpx 24rpx;
  background: #f0f0f0;
  color: #999;
  border-radius: 24rpx;
  font-size: 24rpx;
}
.empty-tip {
  text-align: center;
  padding: 80rpx;
  color: #999;
  font-size: 28rpx;
}
.settings-section {
  margin-top: 48rpx;
}
.section-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 16rpx;
}
.settings-list {
  background: #fff;
  border-radius: 12rpx;
  overflow: hidden;
}
.settings-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 28rpx 24rpx;
  border-bottom: 1rpx solid #f0f0f0;
  font-size: 28rpx;
  color: #333;
}
.settings-item:last-child {
  border-bottom: none;
}
.arrow {
  color: #ccc;
  font-size: 28rpx;
}
</style>
