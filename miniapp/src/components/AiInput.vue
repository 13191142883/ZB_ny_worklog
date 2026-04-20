<template>
  <view class="ai-btn" :class="{ disabled: !canParse || parsing, 'llm-off': !llmReady }" @tap="handleSubmit">
    <text>{{ parsing ? '解析中...' : 'AI 解析' }}</text>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

const props = defineProps<{ text: string; llmReady?: boolean }>()
const parsing = ref(false)

const canParse = computed(() => props.text.trim().length > 0)

const emit = defineEmits<{ parse: [text: string] }>()

function handleSubmit() {
  if (parsing.value) return
  if (!props.llmReady) {
    return uni.showToast({ title: '请联系管理员配置大模型', icon: 'none', duration: 2000 })
  }
  if (!canParse.value) return
  parsing.value = true
  emit('parse', props.text.trim())
}

function finishParsing() { parsing.value = false }

defineExpose({ finishParsing })
</script>

<style scoped>
.ai-btn {
  padding: 12rpx 32rpx;
  border-radius: 32rpx;
  font-size: 26rpx;
  background: #e8f0fe;
  color: #4f96e8;
  text-align: center;
}
.ai-btn.disabled { opacity: 0.5; }
.ai-btn.llm-off { background: #f0f0f0; color: #bbb; }
</style>
