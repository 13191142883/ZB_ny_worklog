import { defineStore } from 'pinia'
import { ref } from 'vue'
import { request } from '@/api/request'
import type { DailyLog, ApiResponse } from '@shared/types'

export const useLogStore = defineStore('log', () => {
  const todayLogs = ref<DailyLog[]>([])
  const loading = ref(false)

  async function fetchLogsByDate(date?: string) {
    loading.value = true
    try {
      const d = date || new Date().toISOString().slice(0, 10)
      const res = await request<ApiResponse<DailyLog[]>>({
        url: `/api/logs?date=${d}`,
      })
      todayLogs.value = res.data
    } finally {
      loading.value = false
    }
  }

  async function createLog(log: Partial<DailyLog>) {
    const res = await request<ApiResponse<DailyLog>>({
      url: '/api/logs',
      method: 'POST',
      data: log as Record<string, unknown>,
    })
    todayLogs.value.push(res.data)
  }

  async function updateLog(id: number, data: Partial<DailyLog>) {
    const res = await request<ApiResponse<DailyLog>>({
      url: `/api/logs/${id}`,
      method: 'PUT',
      data: data as Record<string, unknown>,
    })
    const idx = todayLogs.value.findIndex(l => l.id === id)
    if (idx !== -1) todayLogs.value[idx] = res.data
  }

  async function deleteLog(id: number) {
    await request<ApiResponse>({
      url: `/api/logs/${id}`,
      method: 'DELETE',
    })
    todayLogs.value = todayLogs.value.filter(l => l.id !== id)
  }

  async function aiParse(text: string) {
    const res = await request<ApiResponse<Partial<DailyLog>[]>>({
      url: '/api/ai/parse',
      method: 'POST',
      data: { text },
    })
    return res.data
  }

  return { todayLogs, loading, fetchLogsByDate, createLog, updateLog, deleteLog, aiParse }
})
