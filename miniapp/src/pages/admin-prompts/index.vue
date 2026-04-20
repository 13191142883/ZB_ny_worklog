<template>
  <view class="prompts-page">
    <text class="page-title">提示词管理</text>

    <view v-for="prompt in prompts" :key="prompt.id" class="prompt-card">
      <view class="prompt-header">
        <view>
          <text class="prompt-name">{{ prompt.name }}</text>
          <text class="prompt-slug">{{ prompt.slug }}</text>
        </view>
        <view class="prompt-meta">
          <text class="prompt-version">v{{ prompt.version }}</text>
          <text class="prompt-active" :class="prompt.is_active ? 'on' : 'off'">
            {{ prompt.is_active ? '启用' : '禁用' }}
          </text>
        </view>
      </view>
      <text class="prompt-desc">{{ prompt.description }}</text>
      <view class="prompt-vars">
        <text class="vars-label">变量：</text>
        <text v-for="v in parseVars(prompt.variables)" :key="v" class="var-tag">{{ wrapVar(v) }}</text>
      </view>
      <view class="prompt-actions">
        <text class="action-link" @tap="openEditor(prompt)">编辑</text>
        <text class="action-link" @tap="toggleActive(prompt)">
          {{ prompt.is_active ? '禁用' : '启用' }}
        </text>
      </view>
    </view>

    <!-- 编辑弹窗 -->
    <view v-if="editing" class="modal-mask" @tap="editing = null">
      <view class="modal-content" @tap.stop>
        <view class="modal-header">
          <text class="modal-title">编辑 {{ editing.name }}</text>
          <text class="modal-close" @tap="editing = null">关闭</text>
        </view>

        <text class="field-label">名称</text>
        <input v-model="editForm.name" class="form-input" />

        <text class="field-label">描述</text>
        <input v-model="editForm.description" class="form-input" />

        <text class="field-label">System Prompt</text>
        <textarea
          v-model="editForm.system_prompt"
          class="prompt-textarea"
          :maxlength="5000"
          :auto-height="true"
        />

        <view class="prompt-vars" style="margin-top: 16rpx;">
          <text class="vars-label">可用变量：</text>
          <text v-for="v in parseVars(editing.variables)" :key="v" class="var-tag">{{ wrapVar(v) }}</text>
        </view>

        <view class="btn-primary" @tap="savePrompt">保存（版本 +1）</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { request } from '@/api/request'
import type { Prompt, ApiResponse } from '@shared/types'

const prompts = ref<Prompt[]>([])
const editing = ref<Prompt | null>(null)
const editForm = reactive({ name: '', description: '', system_prompt: '' })

function parseVars(variables: string): string[] {
  try { return JSON.parse(variables) } catch { return [] }
}

function wrapVar(v: string): string {
  return `\{\{${v}\}\}`
}

async function loadPrompts() {
  try {
    const res = await request<ApiResponse<Prompt[]>>({ url: '/api/config/prompts' })
    prompts.value = res.data
  } catch { /* ignore */ }
}

function openEditor(prompt: Prompt) {
  editing.value = prompt
  editForm.name = prompt.name
  editForm.description = prompt.description || ''
  editForm.system_prompt = prompt.system_prompt
}

async function savePrompt() {
  if (!editing.value) return
  try {
    await request({
      url: `/api/config/prompts/${editing.value.slug}`,
      method: 'PUT',
      data: { ...editForm },
    })
    editing.value = null
    loadPrompts()
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || '保存失败', icon: 'none' })
  }
}

async function toggleActive(prompt: Prompt) {
  await request({
    url: `/api/config/prompts/${prompt.slug}`,
    method: 'PUT',
    data: { is_active: prompt.is_active ? 0 : 1 },
  })
  loadPrompts()
}

onShow(() => { loadPrompts() })
</script>

<style scoped>
.prompts-page { min-height: 100vh; background: #f5f6fa; padding: 24rpx; }
.page-title { display: block; font-size: 36rpx; font-weight: bold; color: #333; margin-bottom: 24rpx; }

.prompt-card {
  background: #fff; border-radius: 12rpx; padding: 24rpx; margin-bottom: 16rpx;
}
.prompt-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8rpx; }
.prompt-name { font-size: 30rpx; font-weight: 600; color: #333; }
.prompt-slug { display: block; font-size: 22rpx; color: #999; font-family: monospace; }
.prompt-meta { display: flex; gap: 12rpx; align-items: center; }
.prompt-version { font-size: 22rpx; color: #999; }
.prompt-active { font-size: 22rpx; padding: 2rpx 12rpx; border-radius: 6rpx; }
.prompt-active.on { background: #e8f5e9; color: #4caf50; }
.prompt-active.off { background: #f0f0f0; color: #999; }
.prompt-desc { display: block; font-size: 26rpx; color: #666; margin-bottom: 12rpx; }
.prompt-vars { display: flex; flex-wrap: wrap; gap: 8rpx; align-items: center; }
.vars-label { font-size: 24rpx; color: #999; }
.var-tag {
  font-size: 22rpx; background: #e8f0fe; color: #4f96e8;
  padding: 4rpx 12rpx; border-radius: 6rpx; font-family: monospace;
}
.prompt-actions {
  display: flex; gap: 24rpx; margin-top: 16rpx;
  padding-top: 12rpx; border-top: 1rpx solid #f0f0f0;
}
.action-link { font-size: 24rpx; color: #4f96e8; }

/* 弹窗 */
.modal-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex; align-items: flex-end;
  z-index: 999;
}
.modal-content {
  background: #fff; width: 100%; border-radius: 24rpx 24rpx 0 0;
  padding: 32rpx; max-height: 85vh; overflow-y: auto;
}
.modal-header {
  display: flex; justify-content: space-between; align-items: center; margin-bottom: 20rpx;
}
.modal-title { font-size: 32rpx; font-weight: 600; color: #333; }
.modal-close { font-size: 28rpx; color: #4f96e8; }
.field-label { display: block; font-size: 26rpx; color: #666; margin-bottom: 8rpx; margin-top: 16rpx; }
.form-input {
  width: 100%; box-sizing: border-box;
  border: 1rpx solid #e0e0e0; border-radius: 12rpx;
  height: 80rpx; line-height: 80rpx; padding: 0 16rpx; font-size: 28rpx;
}
.prompt-textarea {
  width: 100%; min-height: 300rpx; font-size: 26rpx;
  background: #f9f9f9; border-radius: 12rpx; padding: 16rpx;
  box-sizing: border-box; font-family: monospace; line-height: 1.6;
}
.btn-primary {
  margin-top: 24rpx; background: #4f96e8; color: #fff;
  text-align: center; padding: 20rpx; border-radius: 40rpx; font-size: 28rpx;
}
</style>
