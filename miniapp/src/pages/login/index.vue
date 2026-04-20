<template>
  <view class="page">
    <!-- Logo -->
    <view class="logo-wrap">
      <view class="logo-icon">
        <text class="logo-bolt">⚡</text>
      </view>
      <text class="app-title">工作日志系统</text>
      <text class="app-sub">能源事业部</text>
    </view>

    <!-- 登录表单 -->
    <view v-if="!isRegister" class="form">
      <view class="field">
        <text class="field-label">账号</text>
        <input
          v-model="form.phone"
          type="text"
          placeholder="输入账号"
          class="field-input"
        />
      </view>
      <view class="field">
        <text class="field-label">密码</text>
        <input
          v-model="form.password"
          password
          placeholder="输入密码"
          class="field-input"
        />
      </view>
      <view class="remember-row" @tap="rememberMe = !rememberMe">
        <view class="checkbox" :class="{ checked: rememberMe }">
          <text v-if="rememberMe" class="check-icon">✓</text>
        </view>
        <text class="remember-text">记住密码</text>
      </view>
      <view class="btn-primary" @tap="handleLogin">
        <text class="btn-label">登 录</text>
      </view>
      <view class="switch-row">
        <text class="switch-gray">还没有账号？</text>
        <text class="switch-link" @tap="isRegister = true">申请注册</text>
      </view>
    </view>

    <!-- 注册表单 -->
    <view v-else class="form">
      <view class="field">
        <text class="field-label">姓名</text>
        <input v-model="form.name" placeholder="输入真实姓名" class="field-input" />
      </view>
      <view class="field">
        <text class="field-label">账号</text>
        <input v-model="form.phone" type="text" placeholder="字母缩写，如 yt" class="field-input" />
      </view>
      <view class="field">
        <text class="field-label">密码</text>
        <input v-model="form.password" password placeholder="设置登录密码" class="field-input" />
      </view>
      <view class="btn-primary" @tap="handleRegister">
        <text class="btn-label">提交注册</text>
      </view>
      <text class="register-hint">注册后需管理员审批方可使用</text>
      <view class="switch-row">
        <text class="switch-gray">已有账号？</text>
        <text class="switch-link" @tap="isRegister = false">返回登录</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useAuthStore } from '@/stores/auth.store'

const authStore = useAuthStore()
const isRegister = ref(false)
const rememberMe = ref(false)
const form = reactive({ name: '', phone: '', password: '' })

const saved = uni.getStorageSync('saved_login')
if (saved) {
  form.phone = saved.phone || ''
  form.password = saved.password || ''
  rememberMe.value = true
}

async function handleLogin() {
  if (!form.phone || !form.password) {
    return uni.showToast({ title: '请填写账号和密码', icon: 'none' })
  }
  try {
    uni.removeStorageSync('token')
    authStore.token = ''
    authStore.user = null
    await authStore.login({ phone: form.phone, password: form.password })
    if (rememberMe.value) {
      uni.setStorageSync('saved_login', { phone: form.phone, password: form.password })
    } else {
      uni.removeStorageSync('saved_login')
    }
    if (authStore.isAdmin) {
      uni.reLaunch({ url: '/pages/admin/index' })
    } else {
      uni.reLaunch({ url: '/pages/today/index' })
    }
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || '登录失败', icon: 'none' })
  }
}

async function handleRegister() {
  if (!form.name || !form.phone || !form.password) {
    return uni.showToast({ title: '请填写完整信息', icon: 'none' })
  }
  try {
    await authStore.register({ name: form.name, phone: form.phone, password: form.password })
    uni.showToast({ title: '注册成功，等待审批', icon: 'success' })
    isRegister.value = false
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || '注册失败', icon: 'none' })
  }
}
</script>

<style scoped>
/* 页面 */
.page {
  background: #f2f2f2;
  padding: 0 48rpx 80rpx;
}

/* Logo */
.logo-wrap {
  text-align: center;
  padding-top: 140rpx;
  margin-bottom: 80rpx;
}
.logo-icon {
  width: 144rpx;
  height: 144rpx;
  background: #1a1a1a;
  border-radius: 40rpx;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 40rpx;
}
.logo-bolt { font-size: 72rpx; line-height: 1; }
.app-title {
  display: block;
  font-size: 56rpx;
  font-weight: bold;
  color: #1a1a1a;
  letter-spacing: 2rpx;
  margin-bottom: 14rpx;
}
.app-sub {
  display: block;
  font-size: 28rpx;
  color: #999;
  letter-spacing: 2rpx;
}

/* 表单 */
.form { display: block; }

.field { margin-bottom: 32rpx; }
.field-label {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 16rpx;
}
.field-input {
  display: block;
  width: 100%;
  box-sizing: border-box;
  background: #fff;
  border-radius: 20rpx;
  height: 96rpx;
  line-height: 96rpx;
  padding: 0 32rpx;
  font-size: 30rpx;
  color: #1a1a1a;
  border: 2rpx solid #e8e8e8;
}

/* 记住密码 */
.remember-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-bottom: 48rpx;
  margin-top: 8rpx;
}
.checkbox {
  width: 40rpx;
  height: 40rpx;
  border: 2rpx solid #d0d0d0;
  border-radius: 10rpx;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.checkbox.checked { background: #1a1a1a; border-color: #1a1a1a; }
.check-icon { font-size: 24rpx; color: #fff; line-height: 1; }
.remember-text { font-size: 26rpx; color: #888; }

/* 主按钮 */
.btn-primary {
  background: #1a1a1a;
  border-radius: 20rpx;
  padding: 34rpx;
  margin-bottom: 48rpx;
}
.btn-label {
  display: block;
  text-align: center;
  color: #fff;
  font-size: 36rpx;
  font-weight: 600;
  letter-spacing: 12rpx;
}

/* 切换行 */
.switch-row {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8rpx;
}
.switch-gray { font-size: 28rpx; color: #999; }
.switch-link { font-size: 28rpx; color: #1677ff; font-weight: 500; }

/* 注册提示 */
.register-hint {
  display: block;
  text-align: center;
  font-size: 24rpx;
  color: #bbb;
  margin-top: -24rpx;
  margin-bottom: 40rpx;
}
</style>
