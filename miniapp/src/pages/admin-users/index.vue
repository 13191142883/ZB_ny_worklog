<template>
  <view class="page">
    <view v-for="u in users" :key="u.id" class="user-card">
      <view class="user-row" @tap="toggle(u.id)">
        <view class="avatar">{{ u.name.slice(0, 1) }}</view>
        <view class="user-info">
          <text class="user-name">{{ u.name }}</text>
          <text class="user-sub">{{ u.phone }} · {{ typeLabel(u.type) }}</text>
        </view>
        <view class="badges">
          <text class="badge" :class="u.status">{{ statusLabel(u.status) }}</text>
        </view>
        <text class="arrow">{{ expanded === u.id ? '▲' : '▼' }}</text>
      </view>

      <view v-if="expanded === u.id" class="actions">
        <!-- 修改密码 -->
        <view class="action-section">
          <text class="action-title">修改密码</text>
          <view class="pwd-row">
            <input
              v-model="newPwdMap[u.id]"
              class="pwd-input"
              password
              placeholder="新密码（至少6位）"
              placeholder-class="placeholder"
            />
            <view class="btn-sm" :class="{ loading: pwdLoading === u.id }" @tap="changePassword(u)">
              {{ pwdLoading === u.id ? '...' : '确认' }}
            </view>
          </view>
        </view>

        <!-- 切换角色（不能改 super_admin） -->
        <view v-if="u.type !== 'super_admin'" class="action-section">
          <text class="action-title">角色切换</text>
          <view class="role-row">
            <view
              class="role-btn"
              :class="{ active: u.type === 'member' }"
              @tap="setType(u, 'member')"
            >成员</view>
            <view
              class="role-btn"
              :class="{ active: u.type === 'admin' }"
              @tap="setType(u, 'admin')"
            >管理员</view>
          </view>
        </view>
      </view>
    </view>

    <view v-if="!users.length" class="empty">暂无用户</view>
  </view>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { request } from '@/api/request'
import type { User, ApiResponse } from '@shared/types'

type UserRow = Omit<User, 'password'>

const users = ref<UserRow[]>([])
const expanded = ref<number | null>(null)
const newPwdMap = reactive<Record<number, string>>({})
const pwdLoading = ref<number | null>(null)

function toggle(id: number) {
  expanded.value = expanded.value === id ? null : id
}

function typeLabel(type: string) {
  return type === 'super_admin' ? '超级管理员' : type === 'admin' ? '管理员' : '成员'
}
function statusLabel(status: string) {
  return { active: '在职', pending: '待审批', inactive: '已停用' }[status] || status
}

async function loadUsers() {
  try {
    const res = await request<ApiResponse<UserRow[]>>({ url: '/api/users' })
    users.value = res.data
  } catch { /* ignore */ }
}

async function changePassword(u: UserRow) {
  const pwd = (newPwdMap[u.id] || '').trim()
  if (!pwd || pwd.length < 6) {
    return uni.showToast({ title: '密码至少6位', icon: 'none' })
  }
  pwdLoading.value = u.id
  try {
    await request({
      url: `/api/users/${u.id}/password`,
      method: 'PUT',
      data: { new_password: pwd },
    })
    newPwdMap[u.id] = ''
    uni.showToast({ title: '密码已修改', icon: 'success' })
  } catch (e: any) {
    uni.showToast({ title: e?.message || '修改失败', icon: 'none' })
  } finally {
    pwdLoading.value = null
  }
}

async function setType(u: UserRow, type: 'member' | 'admin') {
  if (u.type === type) return
  try {
    await request({
      url: `/api/users/${u.id}/type`,
      method: 'PUT',
      data: { type },
    })
    u.type = type
    uni.showToast({ title: '角色已更新', icon: 'success' })
  } catch (e: any) {
    uni.showToast({ title: e?.message || '操作失败', icon: 'none' })
  }
}

onShow(() => { loadUsers() })
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f5f6fa;
  padding: 24rpx;
}
.user-card {
  background: #fff;
  border-radius: 12rpx;
  margin-bottom: 16rpx;
  overflow: hidden;
}
.user-row {
  display: flex;
  align-items: center;
  padding: 24rpx;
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
  flex-shrink: 0;
}
.user-info { flex: 1; }
.user-name {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
}
.user-sub {
  display: block;
  font-size: 22rpx;
  color: #999;
  margin-top: 4rpx;
}
.badges { display: flex; gap: 8rpx; }
.badge {
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
}
.badge.active { background: #e8f5e9; color: #4caf50; }
.badge.pending { background: #fff3e0; color: #ff9800; }
.badge.inactive { background: #f0f0f0; color: #999; }
.arrow { font-size: 22rpx; color: #ccc; flex-shrink: 0; }

.actions {
  border-top: 1rpx solid #f0f0f0;
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}
.action-section {}
.action-title {
  display: block;
  font-size: 24rpx;
  color: #999;
  margin-bottom: 12rpx;
}
.pwd-row { display: flex; gap: 16rpx; align-items: center; }
.pwd-input {
  flex: 1;
  height: 64rpx;
  line-height: 64rpx;
  background: #f5f6fa;
  border-radius: 8rpx;
  padding: 0 20rpx;
  box-sizing: border-box;
  font-size: 26rpx;
  color: #333;
}
.placeholder { color: #ccc; }
.btn-sm {
  background: #4f96e8;
  color: #fff;
  font-size: 26rpx;
  padding: 14rpx 28rpx;
  border-radius: 8rpx;
  flex-shrink: 0;
}
.btn-sm.loading { background: #a0c4f4; }
.role-row { display: flex; gap: 16rpx; }
.role-btn {
  flex: 1;
  text-align: center;
  padding: 16rpx;
  border-radius: 8rpx;
  font-size: 26rpx;
  background: #f5f6fa;
  color: #666;
}
.role-btn.active { background: #4f96e8; color: #fff; }
.empty { text-align: center; padding: 80rpx; color: #999; font-size: 28rpx; }
</style>
