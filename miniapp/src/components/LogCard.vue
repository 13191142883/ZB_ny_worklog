<template>
  <view class="log-card" :style="{ borderLeftColor: projectColor }">
    <view class="log-header">
      <view class="project-tag" :style="{ backgroundColor: projectColor + '20', color: projectColor }">
        {{ projectName }}
      </view>
      <text class="log-hours">{{ log.hours }}h</text>
    </view>
    <text class="log-content">{{ log.content }}</text>
    <view v-if="log.progress !== null" class="log-progress">
      <view class="progress-bar">
        <view class="progress-fill" :style="{ width: log.progress + '%' }" />
      </view>
      <text class="progress-text">{{ log.progress }}%</text>
    </view>
    <view v-if="log.problem" class="log-problem">
      <text class="problem-label">问题：</text>
      <text>{{ log.problem }}</text>
    </view>
    <view v-if="log.admin_comment" class="log-comment">
      <text class="comment-label">负责人：</text>
      <text class="comment-text">{{ log.admin_comment }}</text>
    </view>
    <view class="log-actions">
      <view class="action-btn" @tap.stop="$emit('edit', log)"><text>编辑</text></view>
      <view class="action-btn delete" @tap.stop="$emit('delete', log.id)"><text>删除</text></view>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { DailyLog } from '@shared/types'
import { useProjectStore } from '@/stores/project.store'
import { computed } from 'vue'

const props = defineProps<{ log: DailyLog }>()
defineEmits<{
  edit: [log: DailyLog]
  delete: [id: number]
}>()

const projectStore = useProjectStore()
const projectName = computed(() => props.log.project_id ? projectStore.getProjectName(props.log.project_id) : '未分类')
const projectColor = computed(() => props.log.project_id ? projectStore.getProjectColor(props.log.project_id) : '#94a3b8')
</script>

<style scoped>
.log-card {
  background: #fff;
  border-radius: 12rpx;
  padding: 24rpx;
  margin-bottom: 20rpx;
  border-left: 6rpx solid #94a3b8;
}
.log-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}
.project-tag {
  font-size: 24rpx;
  padding: 4rpx 16rpx;
  border-radius: 8rpx;
}
.log-hours {
  font-size: 24rpx;
  color: #666;
}
.log-content {
  font-size: 28rpx;
  color: #333;
  line-height: 1.6;
}
.log-progress {
  display: flex;
  align-items: center;
  margin-top: 16rpx;
  gap: 12rpx;
}
.progress-bar {
  flex: 1;
  height: 12rpx;
  background: #f0f0f0;
  border-radius: 6rpx;
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  background: #4f96e8;
  border-radius: 6rpx;
  transition: width 0.3s;
}
.progress-text {
  font-size: 22rpx;
  color: #999;
  width: 60rpx;
}
.log-problem {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #e65c5c;
}
.problem-label {
  font-weight: bold;
}
.log-comment {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #4f96e8;
  background: #f0f7ff;
  border-radius: 8rpx;
  padding: 8rpx 16rpx;
}
.comment-label { font-weight: 600; }
.comment-text { color: #333; }
.log-actions {
  display: flex;
  justify-content: flex-end;
  gap: 24rpx;
  margin-top: 16rpx;
}
.action-btn {
  font-size: 24rpx;
  color: #4f96e8;
  padding: 8rpx 16rpx;
}
.action-btn.delete {
  color: #e65c5c;
}
</style>
