<template>
  <view class="bnav">
    <!-- 顶部装饰线 -->
    <view class="bnav-accent" />

    <view class="bnav-row">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        class="bnav-item"
        :class="{ active: current === tab.key }"
        @tap="navigate(tab.key)"
      >
        <!-- 胶囊背景 -->
        <view class="bnav-pill">
          <text class="bnav-icon">{{ tab.icon }}</text>
          <text class="bnav-label">{{ tab.label }}</text>
        </view>
      </view>
    </view>

    <!-- 底部安全区 -->
    <view class="bnav-safe" />
  </view>
</template>

<script setup lang="ts">
defineProps<{ current: 'today' | 'projects' | 'me' }>()

const tabs = [
  { key: 'today',    icon: '✎',  label: '日志' },
  { key: 'projects', icon: '⊞',  label: '项目' },
  { key: 'me',       icon: '⊙',  label: '我的' },
]

function navigate(key: string) {
  const paths: Record<string, string> = {
    today:    '/pages/today/index',
    projects: '/pages/projects/index',
    me:       '/pages/me/index',
  }
  uni.reLaunch({ url: paths[key] })
}
</script>

<style scoped>
/* ── 容器 ── */
.bnav {
  position: fixed;
  bottom: 0; left: 0; right: 0;
  z-index: 100;
  background: #131316;
}

/* ── 顶部高亮线 ── */
.bnav-accent {
  height: 2rpx;
  background: linear-gradient(90deg, transparent 0%, #4f96e8 40%, #7bb8f5 60%, transparent 100%);
  opacity: 0.9;
}

/* ── 主行 ── */
.bnav-row {
  display: flex;
  align-items: center;
  padding: 14rpx 24rpx 10rpx;
  gap: 8rpx;
}

/* ── 单项 ── */
.bnav-item {
  flex: 1;
  display: flex;
  justify-content: center;
}

/* ── 胶囊 ── */
.bnav-pill {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 14rpx 28rpx;
  border-radius: 40rpx;
  background: transparent;
}
.bnav-item.active .bnav-pill {
  background: #ffffff;
}

/* ── 图标 ── */
.bnav-icon {
  font-size: 30rpx;
  color: rgba(255, 255, 255, 0.28);
  line-height: 1;
}
.bnav-item.active .bnav-icon {
  color: #131316;
}

/* ── 文字 ── */
.bnav-label {
  font-size: 26rpx;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.28);
  letter-spacing: 2rpx;
}
.bnav-item.active .bnav-label {
  font-size: 27rpx;
  font-weight: 700;
  color: #131316;
  letter-spacing: 1rpx;
}

/* ── iOS 安全区 ── */
.bnav-safe {
  height: env(safe-area-inset-bottom);
  background: #131316;
}
</style>
