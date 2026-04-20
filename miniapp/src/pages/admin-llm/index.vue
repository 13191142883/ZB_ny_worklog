<template>
  <view class="llm-page">
    <text class="page-title">LLM 配置</text>

    <view v-for="item in configs" :key="item.id" class="config-card" :class="{ active: item.is_active }">
      <view class="config-header">
        <text class="provider-name">{{ item.provider }}</text>
        <text v-if="item.is_active" class="active-badge">当前启用</text>
      </view>
      <view class="config-detail">
        <text class="detail-item">模型：{{ item.model }}</text>
        <text class="detail-item">地址：{{ item.base_url }}</text>
        <text v-if="item.remark" class="detail-item">备注：{{ item.remark }}</text>
      </view>
      <view class="config-actions">
        <text v-if="!item.is_active" class="action-link" @tap="activate(item.id)">启用</text>
        <text class="action-link" @tap="testConfig(item.id)">测试</text>
        <text class="action-link" @tap="openForm(item)">编辑</text>
        <text class="action-link danger" @tap="handleDelete(item.id)">删除</text>
      </view>
    </view>

    <view class="add-card" @tap="openForm()">
      <text>+ 添加新配置</text>
    </view>

    <!-- 编辑弹窗 -->
    <view v-if="showForm" class="modal-mask" @tap="showForm = false">
      <view class="modal-content" @tap.stop>
        <text class="modal-title">{{ editingId ? '编辑配置' : '新增配置' }}</text>

        <text class="field-label">Provider</text>
        <view class="provider-tabs">
          <view
            v-for="p in providers"
            :key="p"
            class="provider-tab"
            :class="{ selected: form.provider === p }"
            @tap="selectProvider(p)"
          >{{ p }}</view>
        </view>

        <text class="field-label">Base URL</text>
        <input v-model="form.base_url" class="form-input" placeholder="https://api.deepseek.com" />

        <text class="field-label">模型名称</text>
        <input v-model="form.model" class="form-input" placeholder="deepseek-chat" />

        <text class="field-label">API Key</text>
        <input v-model="form.api_key" class="form-input" placeholder="sk-..." type="password" />

        <text class="field-label">备注</text>
        <input v-model="form.remark" class="form-input" placeholder="可选" />

        <view class="btn-primary" @tap="saveConfig">保存</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { request } from '@/api/request'
import type { LLMConfig, ApiResponse } from '@shared/types'

const configs = ref<LLMConfig[]>([])
const showForm = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({ provider: 'deepseek', base_url: '', model: '', api_key: '', remark: '' })

const providers = ['deepseek', 'qwen', 'ollama', 'openai', 'anthropic', 'custom']
const providerDefaults: Record<string, { base_url: string; model: string }> = {
  deepseek: { base_url: 'https://api.deepseek.com', model: 'deepseek-chat' },
  qwen: { base_url: 'https://dashscope.aliyuncs.com/compatible-mode', model: 'qwen-plus' },
  ollama: { base_url: 'http://localhost:11434', model: 'qwen2.5:7b' },
  openai: { base_url: 'https://api.openai.com', model: 'gpt-4o' },
  anthropic: { base_url: 'https://api.anthropic.com', model: 'claude-sonnet-4-20250514' },
  custom: { base_url: '', model: '' },
}

async function loadConfigs() {
  try {
    const res = await request<ApiResponse<LLMConfig[]>>({ url: '/api/config/llm' })
    configs.value = res.data
  } catch { /* ignore */ }
}

function selectProvider(p: string) {
  form.provider = p
  if (!editingId.value) {
    const defaults = providerDefaults[p]
    form.base_url = defaults.base_url
    form.model = defaults.model
  }
}

function openForm(config?: LLMConfig) {
  if (config) {
    editingId.value = config.id
    form.provider = config.provider
    form.base_url = config.base_url
    form.model = config.model
    form.api_key = config.api_key
    form.remark = config.remark || ''
  } else {
    editingId.value = null
    selectProvider('deepseek')
    form.api_key = ''
    form.remark = ''
  }
  showForm.value = true
}

async function saveConfig() {
  if (!form.base_url || !form.model) {
    return uni.showToast({ title: '请填写完整配置', icon: 'none' })
  }
  try {
    if (editingId.value) {
      await request({ url: `/api/config/llm/${editingId.value}`, method: 'PUT', data: { ...form } })
    } else {
      await request({ url: '/api/config/llm', method: 'POST', data: { ...form } })
    }
    showForm.value = false
    loadConfigs()
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch (e: unknown) {
    uni.showToast({ title: (e as Error).message || '保存失败', icon: 'none' })
  }
}

async function activate(id: number) {
  await request({ url: `/api/config/llm/${id}/activate`, method: 'PUT' })
  loadConfigs()
  uni.showToast({ title: '已启用', icon: 'success' })
}

async function testConfig(id: number) {
  uni.showLoading({ title: '测试中...' })
  try {
    const res = await request<{ code: number; message: string; data: { reply: string } | null }>({
      url: '/api/config/llm/test',
      method: 'POST',
      data: { config_id: id },
    })
    uni.hideLoading()
    if (res.code === 0) {
      uni.showModal({ title: '连接成功', content: res.data?.reply || '成功', showCancel: false })
    } else {
      uni.showModal({ title: '连接失败', content: res.message, showCancel: false })
    }
  } catch (e: unknown) {
    uni.hideLoading()
    uni.showModal({ title: '测试失败', content: (e as Error).message, showCancel: false })
  }
}

function handleDelete(id: number) {
  uni.showModal({
    title: '确认删除',
    content: '删除后不可恢复',
    success: async (res) => {
      if (res.confirm) {
        await request({ url: `/api/config/llm/${id}`, method: 'DELETE' })
        loadConfigs()
      }
    },
  })
}

onShow(() => { loadConfigs() })
</script>

<style scoped>
.llm-page { min-height: 100vh; background: #f5f6fa; padding: 24rpx; }
.page-title { display: block; font-size: 36rpx; font-weight: bold; color: #333; margin-bottom: 24rpx; }

.config-card {
  background: #fff;
  border-radius: 12rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
  border-left: 6rpx solid #e0e0e0;
}
.config-card.active { border-left-color: #4caf50; }
.config-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12rpx; }
.provider-name { font-size: 30rpx; font-weight: 600; color: #333; text-transform: capitalize; }
.active-badge { font-size: 22rpx; background: #e8f5e9; color: #4caf50; padding: 4rpx 16rpx; border-radius: 8rpx; }
.config-detail { margin-bottom: 12rpx; }
.detail-item { display: block; font-size: 24rpx; color: #666; line-height: 1.8; }
.config-actions {
  display: flex;
  gap: 24rpx;
  padding-top: 12rpx;
  border-top: 1rpx solid #f0f0f0;
}
.action-link { font-size: 24rpx; color: #4f96e8; }
.action-link.danger { color: #e65c5c; }

.add-card {
  background: #fff;
  border-radius: 12rpx;
  padding: 32rpx;
  text-align: center;
  color: #4f96e8;
  font-size: 28rpx;
  border: 2rpx dashed #4f96e8;
}

/* 弹窗 */
.modal-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex; align-items: center; justify-content: center;
  z-index: 999;
}
.modal-content {
  background: #fff; width: 85%; border-radius: 16rpx; padding: 32rpx;
  max-height: 80vh; overflow-y: auto;
}
.modal-title { display: block; font-size: 32rpx; font-weight: 600; color: #333; margin-bottom: 24rpx; }
.field-label { display: block; font-size: 26rpx; color: #666; margin-bottom: 8rpx; margin-top: 16rpx; }
.form-input {
  width: 100%; box-sizing: border-box;
  border: 1rpx solid #e0e0e0; border-radius: 12rpx;
  height: 80rpx; line-height: 80rpx; padding: 0 16rpx; font-size: 28rpx;
}
.provider-tabs {
  display: flex; flex-wrap: wrap; gap: 12rpx; margin-bottom: 8rpx;
}
.provider-tab {
  padding: 8rpx 20rpx; border-radius: 20rpx;
  font-size: 24rpx; background: #f5f5f5; color: #666;
}
.provider-tab.selected { background: #4f96e8; color: #fff; }
.btn-primary {
  margin-top: 24rpx; background: #4f96e8; color: #fff;
  text-align: center; padding: 20rpx; border-radius: 40rpx; font-size: 28rpx;
}
</style>
