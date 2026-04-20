<template>
  <view class="me-page">
    <view class="profile-card">
      <view class="avatar">{{ authStore.userName.slice(0, 1) || '?' }}</view>
      <view class="profile-info">
        <text class="profile-name">{{ authStore.userName || '未登录' }}</text>
        <text class="profile-role">{{ authStore.isAdmin ? '管理员' : '成员' }}</text>
      </view>
    </view>

    <view class="menu-list">
      <view v-if="authStore.isAdmin" class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-approval/index' })">
        <text>用户审批</text>
        <text class="arrow">›</text>
      </view>
      <view v-if="authStore.isAdmin" class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-team/index' })">
        <text>团队总览</text>
        <text class="arrow">›</text>
      </view>
      <view v-if="authStore.isAdmin" class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-projects/index' })">
        <text>项目全景</text>
        <text class="arrow">›</text>
      </view>
      <view v-if="authStore.isAdmin" class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-llm/index' })">
        <text>LLM 配置</text>
        <text class="arrow">›</text>
      </view>
      <view v-if="authStore.isAdmin" class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-prompts/index' })">
        <text>提示词管理</text>
        <text class="arrow">›</text>
      </view>
    </view>

    <view v-if="authStore.isSuperAdmin" class="menu-list">
      <view class="menu-item" @tap="uni.navigateTo({ url: '/pages/admin-users/index' })">
        <text>用户管理</text>
        <text class="arrow">›</text>
      </view>
    </view>

    <view class="menu-list" style="margin-bottom:24rpx">
      <view class="menu-item" @tap="uni.navigateTo({ url: '/pages/change-password/index' })">
        <text>修改密码</text>
        <text class="arrow">›</text>
      </view>
      <view class="menu-item" @tap="uni.navigateTo({ url: '/pages/help/index' })">
        <text>使用说明</text>
        <text class="arrow">›</text>
      </view>
    </view>

    <view class="logout-btn" @tap="handleLogout">退出登录</view>
  </view>
  <BottomNav current="me" />
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useAuthStore } from '@/stores/auth.store'
import { request } from '@/api/request'
import type { User, ApiResponse } from '@shared/types'
import BottomNav from '@/components/BottomNav.vue'

const authStore = useAuthStore()

onShow(() => { uni.hideTabBar({ animation: false }) })

onMounted(async () => {
  if (!authStore.user) {
    try {
      const res = await request<ApiResponse<Omit<User, 'password'>>>({ url: '/api/auth/me' })
      authStore.user = res.data
    } catch { /* ignore */ }
  }
})

function handleLogout() {
  uni.showModal({
    title: '确认退出',
    content: '退出后需要重新登录',
    success: (res) => {
      if (res.confirm) {
        authStore.logout()
      }
    },
  })
}
</script>

<style scoped>
.me-page {
  min-height: 100vh;
  background: #f5f6fa;
  padding: 24rpx;
  padding-bottom: 160rpx;
}
.profile-card {
  background: #4f96e8;
  border-radius: 16rpx;
  padding: 40rpx 32rpx;
  display: flex;
  align-items: center;
  gap: 24rpx;
  margin-bottom: 24rpx;
}
.avatar {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background: rgba(255,255,255,0.3);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  font-weight: bold;
}
.profile-info { flex: 1; }
.profile-name {
  display: block;
  font-size: 36rpx;
  font-weight: bold;
  color: #fff;
}
.profile-role {
  display: block;
  font-size: 24rpx;
  color: rgba(255,255,255,0.8);
  margin-top: 6rpx;
}
.menu-list {
  background: #fff;
  border-radius: 12rpx;
  overflow: hidden;
  margin-bottom: 32rpx;
}
.menu-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 28rpx 24rpx;
  border-bottom: 1rpx solid #f0f0f0;
  font-size: 28rpx;
  color: #333;
}
.menu-item:last-child { border-bottom: none; }
.arrow { color: #ccc; font-size: 28rpx; }
.logout-btn {
  background: #fff;
  border-radius: 12rpx;
  text-align: center;
  padding: 28rpx;
  font-size: 30rpx;
  color: #e65c5c;
}
</style>
