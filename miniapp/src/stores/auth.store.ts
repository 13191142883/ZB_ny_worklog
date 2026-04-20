import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { request } from '@/api/request'
import type { User, LoginRequest, LoginResponse, RegisterRequest, ApiResponse } from '@shared/types'

export const useAuthStore = defineStore('auth', () => {
  const token = ref(uni.getStorageSync('token') || '')
  const user = ref<Omit<User, 'password'> | null>(null)

  const isLoggedIn = computed(() => !!token.value)
  const isAdmin = computed(() => user.value?.type === 'admin' || user.value?.type === 'super_admin')
  const isSuperAdmin = computed(() => user.value?.type === 'super_admin')
  const userName = computed(() => user.value?.name || '')

  async function login(data: LoginRequest) {
    const res = await request<ApiResponse<LoginResponse>>({
      url: '/api/auth/login',
      method: 'POST',
      data,
      skipAuthRedirect: true,
    })
    token.value = res.data.token
    user.value = res.data.user
    uni.setStorageSync('token', res.data.token)
  }

  async function register(data: RegisterRequest) {
    await request<ApiResponse>({
      url: '/api/auth/register',
      method: 'POST',
      data,
    })
  }

  function logout() {
    token.value = ''
    user.value = null
    uni.removeStorageSync('token')
    uni.reLaunch({ url: '/pages/login/index' })
  }

  return { token, user, isLoggedIn, isAdmin, isSuperAdmin, userName, login, register, logout }
})
