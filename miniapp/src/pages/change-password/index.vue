<template>
  <view class="page">
    <view class="form-card">
      <view class="form-item">
        <text class="label">当前密码</text>
        <input
          v-model="oldPwd"
          class="input"
          password
          placeholder="请输入原密码"
          placeholder-class="placeholder"
        />
      </view>
      <view class="divider" />
      <view class="form-item">
        <text class="label">新密码</text>
        <input
          v-model="newPwd"
          class="input"
          password
          placeholder="至少6位"
          placeholder-class="placeholder"
        />
      </view>
      <view class="divider" />
      <view class="form-item">
        <text class="label">确认新密码</text>
        <input
          v-model="confirmPwd"
          class="input"
          password
          placeholder="再次输入新密码"
          placeholder-class="placeholder"
        />
      </view>
    </view>

    <view class="submit-btn" :class="{ loading }" @tap="submit">
      {{ loading ? '提交中...' : '确认修改' }}
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { request } from '@/api/request'
import type { ApiResponse } from '@shared/types'

const oldPwd = ref('')
const newPwd = ref('')
const confirmPwd = ref('')
const loading = ref(false)

async function submit() {
  if (!oldPwd.value || !newPwd.value || !confirmPwd.value) {
    return uni.showToast({ title: '请填写所有字段', icon: 'none' })
  }
  if (newPwd.value.length < 6) {
    return uni.showToast({ title: '新密码不能少于6位', icon: 'none' })
  }
  if (newPwd.value !== confirmPwd.value) {
    return uni.showToast({ title: '两次密码不一致', icon: 'none' })
  }
  loading.value = true
  try {
    await request<ApiResponse<null>>({
      url: '/api/auth/change-password',
      method: 'POST',
      data: { old_password: oldPwd.value, new_password: newPwd.value },
    })
    uni.showToast({ title: '密码已修改', icon: 'success' })
    setTimeout(() => uni.navigateBack(), 1500)
  } catch (e: any) {
    uni.showToast({ title: e?.message || '修改失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f5f6fa;
  padding: 32rpx 24rpx;
}
.form-card {
  background: #fff;
  border-radius: 16rpx;
  overflow: hidden;
  margin-bottom: 40rpx;
}
.form-item {
  display: flex;
  align-items: center;
  padding: 28rpx 28rpx;
  gap: 20rpx;
}
.label {
  font-size: 28rpx;
  color: #333;
  width: 160rpx;
  flex-shrink: 0;
}
.input {
  flex: 1;
  height: 72rpx;
  line-height: 72rpx;
  font-size: 28rpx;
  color: #222;
  box-sizing: border-box;
}
.placeholder { color: #ccc; }
.divider {
  height: 1rpx;
  background: #f5f5f5;
  margin: 0 28rpx;
}
.submit-btn {
  background: #4f96e8;
  color: #fff;
  text-align: center;
  padding: 28rpx;
  border-radius: 50rpx;
  font-size: 30rpx;
  font-weight: 600;
}
.submit-btn.loading { background: #a0c4f4; }
</style>
