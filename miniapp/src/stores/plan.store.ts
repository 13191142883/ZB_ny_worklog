import { defineStore } from 'pinia'
import { ref } from 'vue'
import { request } from '@/api/request'
import type { WeekPlan, PlanItem, ApiResponse } from '@shared/types'

export interface PlanWithItems extends WeekPlan {
  items: PlanItem[]
}

export const usePlanStore = defineStore('plan', () => {
  const currentPlan = ref<PlanWithItems | null>(null)
  const loading = ref(false)

  async function fetchCurrentWeekPlan(date?: string) {
    loading.value = true
    try {
      const url = date ? `/api/plans/current?date=${date}` : '/api/plans/current'
      const res = await request<ApiResponse<PlanWithItems>>({ url })
      currentPlan.value = res.data
    } finally {
      loading.value = false
    }
  }

  async function savePlan(data: Partial<PlanWithItems>, date?: string) {
    const method = currentPlan.value?.id ? 'PUT' : 'POST'
    const url = currentPlan.value?.id
      ? `/api/plans/${currentPlan.value.id}`
      : '/api/plans'
    const body = (method === 'POST' && date) ? { ...data, date } : data
    const res = await request<ApiResponse<PlanWithItems>>({
      url,
      method,
      data: body as Record<string, unknown>,
    })
    currentPlan.value = res.data
  }

  return { currentPlan, loading, fetchCurrentWeekPlan, savePlan }
})
