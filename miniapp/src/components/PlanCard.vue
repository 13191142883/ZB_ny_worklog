<template>
  <view class="plan-card" @tap="$emit('tap')">
    <view class="plan-header">
      <view class="project-dot" :style="{ backgroundColor: projectColor }" />
      <text class="project-name">{{ projectName }}</text>
    </view>
    <view class="task-list">
      <view v-for="(task, i) in tasks" :key="i" class="task-item">
        <view class="check" :class="{ checked: doneSet.has(task) }" />
        <text :class="{ 'task-done': doneSet.has(task) }">{{ task }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { PlanItem } from '@shared/types'
import { useProjectStore } from '@/stores/project.store'
import { computed } from 'vue'

const props = defineProps<{ item: PlanItem }>()
defineEmits<{ tap: [] }>()

const projectStore = useProjectStore()
const projectName = computed(() => projectStore.getProjectName(props.item.project_id))
const projectColor = computed(() => projectStore.getProjectColor(props.item.project_id))

const tasks = computed(() => {
  try { return JSON.parse(props.item.tasks) as string[] } catch { return [] }
})
const doneSet = computed(() => {
  try { return new Set(JSON.parse(props.item.done) as string[]) } catch { return new Set<string>() }
})
</script>

<style scoped>
.plan-card {
  background: #fff;
  border-radius: 12rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 16rpx;
}
.plan-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 12rpx;
}
.project-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
}
.project-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
}
.task-list {
  padding-left: 28rpx;
}
.task-item {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 8rpx 0;
}
.check {
  width: 28rpx;
  height: 28rpx;
  border: 2rpx solid #ccc;
  border-radius: 6rpx;
}
.check.checked {
  background: #4f96e8;
  border-color: #4f96e8;
}
.task-done {
  color: #999;
  text-decoration: line-through;
}
</style>
