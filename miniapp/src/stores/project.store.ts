import { defineStore } from 'pinia'
import { ref } from 'vue'
import { request } from '@/api/request'
import type { Project, ApiResponse } from '@shared/types'

export const useProjectStore = defineStore('project', () => {
  // 我参与过的项目（用于"我的项目"页面）
  const projects = ref<Project[]>([])
  // 所有可用项目（用于选择器）
  const allProjects = ref<Project[]>([])
  const loading = ref(false)

  async function fetchProjects() {
    loading.value = true
    try {
      const res = await request<ApiResponse<Project[]>>({ url: '/api/projects' })
      projects.value = res.data
    } finally {
      loading.value = false
    }
  }

  async function fetchAllProjects() {
    try {
      const res = await request<ApiResponse<Project[]>>({ url: '/api/projects/all' })
      allProjects.value = res.data
    } catch { /* ignore */ }
  }

  function getProjectName(id: number) {
    const p = allProjects.value.find(p => p.id === id) || projects.value.find(p => p.id === id)
    return p?.name || '未知项目'
  }

  function getProjectColor(id: number) {
    const p = allProjects.value.find(p => p.id === id) || projects.value.find(p => p.id === id)
    return p?.color || '#94a3b8'
  }

  return { projects, allProjects, loading, fetchProjects, fetchAllProjects, getProjectName, getProjectColor }
})
