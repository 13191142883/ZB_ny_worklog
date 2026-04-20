<template>
  <view class="admin-projects-page">
    <view class="header">
      <text class="page-title">项目管理</text>
      <view class="add-btn" @tap="openForm()">+ 新建</view>
    </view>

    <!-- 搜索框 + 分类筛选 -->
    <view class="search-bar">
      <input v-model="searchKey" class="search-input" placeholder="搜索项目名称…" />
    </view>
    <view class="type-filter">
      <text class="type-chip" :class="{ active: typeFilter === '' }" @tap="typeFilter = ''">全部</text>
      <text
        v-for="t in workTypes" :key="t"
        class="type-chip" :class="{ active: typeFilter === t }"
        @tap="typeFilter = t"
      >{{ t }}</text>
      <text class="type-chip archived-chip" :class="{ active: showArchived }" @tap="toggleArchived">归档项目</text>
    </view>

    <!-- 进行中项目列表 -->
    <template v-if="!showArchived">
      <view v-for="project in filteredProjects" :key="project.id" class="project-card">
        <view class="project-header">
          <view class="project-dot" :style="{ backgroundColor: project.color }" />
          <view class="project-info">
            <text class="project-name">{{ project.name }}</text>
            <view class="project-meta">
              <text class="meta-tag region" v-if="project.region">{{ project.region }}</text>
              <text class="meta-tag cat">{{ project.category }}</text>
            </view>
          </view>
          <text class="project-status" :class="project.status === '进行中' ? 'active' : 'done'">
            {{ project.status }}
          </text>
        </view>

        <!-- 成员预览 -->
        <view class="member-preview" v-if="membersMap[project.id]?.length">
          <text class="member-preview-label">成员：</text>
          <text class="member-preview-names">{{ membersMap[project.id].map((m:any)=>m.name).join('、') }}</text>
        </view>
        <view class="member-preview empty" v-else>
          <text class="member-preview-label">成员：</text>
          <text class="member-none">未配置（所有人可见）</text>
        </view>

        <view class="project-actions">
          <text class="action-link" @tap="openForm(project)">编辑</text>
          <text class="action-link" @tap="openMembers(project)">成员</text>
          <text class="action-link" @tap="toggleStatus(project)">归档</text>
          <text class="action-link danger" @tap="handleDelete(project.id)">删除</text>
        </view>
      </view>

      <view v-if="!filteredProjects.length" class="empty-tip">
        <text>暂无项目</text>
      </view>
    </template>

    <!-- 归档项目列表 -->
    <template v-else>
      <view class="archived-header">
        <text class="archived-title">归档项目（{{ filteredArchivedProjects.length }}）</text>
      </view>
      <view v-for="project in filteredArchivedProjects" :key="project.id" class="project-card archived-card">
        <view class="project-header">
          <view class="project-dot" :style="{ backgroundColor: project.color }" />
          <view class="project-info">
            <text class="project-name">{{ project.name }}</text>
            <view class="project-meta">
              <text class="meta-tag region" v-if="project.region">{{ project.region }}</text>
              <text class="meta-tag cat">{{ project.category }}</text>
            </view>
          </view>
          <text class="project-status done">已归档</text>
        </view>
        <view class="project-actions">
          <text class="action-link" @tap="toggleStatus(project)">重启</text>
          <text class="action-link danger" @tap="handleDelete(project.id)">删除</text>
        </view>
      </view>
      <view v-if="!filteredArchivedProjects.length" class="empty-tip">
        <text>暂无归档项目</text>
      </view>
    </template>

    <!-- 新建/编辑弹窗 -->
    <view v-if="showForm" class="modal-mask" @tap="showForm = false">
      <view class="modal-content" @tap.stop>
        <text class="modal-title">{{ editingId ? '编辑项目' : '新建项目' }}</text>
        <input v-model="formName" placeholder="项目名称" class="form-input" />
        <view class="form-row">
          <text class="form-label">所属地市</text>
          <scroll-view scroll-x class="city-scroll">
            <view class="city-row">
              <view
                v-for="city in allCities"
                :key="city"
                class="city-chip"
                :class="{ active: formRegion === city }"
                @tap="formRegion = city"
              >
                <text class="city-text">{{ city }}</text>
              </view>
            </view>
          </scroll-view>
        </view>
        <view class="form-row">
          <text class="form-label">分类</text>
          <view class="cat-options">
            <text
              v-for="cat in categoryOptions"
              :key="cat"
              class="cat-tag"
              :class="{ active: formCategory === cat }"
              @tap="formCategory = cat"
            >{{ cat }}</text>
          </view>
        </view>
        <view class="form-row">
          <text class="form-label">颜色</text>
          <view class="color-picker">
            <view
              v-for="c in colors"
              :key="c"
              class="color-dot"
              :class="{ selected: formColor === c }"
              :style="{ backgroundColor: c }"
              @tap="formColor = c"
            />
          </view>
        </view>
        <view class="btn-primary" @tap="saveProject">保存</view>
      </view>
    </view>

    <!-- 成员管理弹窗 -->
    <view v-if="showMembers" class="modal-mask" @tap="showMembers = false">
      <view class="modal-content modal-members" @tap.stop>
        <view class="modal-header">
          <text class="modal-title">配置成员</text>
          <text class="modal-subtitle">{{ memberProjectName }}</text>
        </view>
        <text class="member-tip">未配置时所有人可见，配置后仅选中人员可见</text>
        <scroll-view scroll-y class="member-list">
          <view
            v-for="user in allUsers"
            :key="user.id"
            class="member-row"
            :class="{ checked: selectedUserIds.includes(user.id) }"
            @tap="toggleUser(user.id)"
          >
            <view class="member-avatar">
              <text class="avatar-text">{{ user.name.slice(0,1) }}</text>
            </view>
            <view class="member-name-col">
              <text class="member-name">{{ user.name }}</text>
              <text class="member-dept">{{ user.dept }}</text>
            </view>
            <view class="member-check" :class="{ on: selectedUserIds.includes(user.id) }">
              <text v-if="selectedUserIds.includes(user.id)">✓</text>
            </view>
          </view>
        </scroll-view>
        <view class="member-actions">
          <view class="btn-ghost" @tap="selectedUserIds = []">清空</view>
          <view class="btn-primary flex1" @tap="saveMembers">保存</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useProjectStore } from '@/stores/project.store'
import { request } from '@/api/request'
import type { Project, ApiResponse } from '@shared/types'

const projectStore = useProjectStore()

const workTypes = ['项目', '售前', '内务', '研发']

// 搜索 + 分类筛选
const searchKey = ref('')
const typeFilter = ref('')
const showArchived = ref(false)
const archivedProjects = ref<Project[]>([])

function applyFilters(list: Project[]) {
  let base = typeFilter.value ? list.filter(p => p.category === typeFilter.value) : list
  const key = searchKey.value.trim().toLowerCase()
  return key ? base.filter(p => p.name.toLowerCase().includes(key)) : base
}

const filteredProjects = computed(() => applyFilters(projectStore.allProjects))
const filteredArchivedProjects = computed(() => applyFilters(archivedProjects.value))

// 成员缓存 { projectId: User[] }
const membersMap = ref<Record<number, { id: number; name: string; dept: string }[]>>({})

// 所有用户（用于成员配置）
const allUsers = ref<{ id: number; name: string; dept: string }[]>([])

// 表单
const showForm = ref(false)
const editingId = ref<number | null>(null)
const formName = ref('')
const formColor = ref('#4f96e8')
const formCategory = ref('项目')
const formRegion = ref('')

const allCities = ['太原','大同','朔州','忻州','吕梁','阳泉','晋中','临汾','运城','长治','晋城','其他']
const colors = ['#4f96e8','#4caf50','#ff9800','#e65c5c','#9c27b0','#00bcd4','#795548','#607d8b']
const categoryOptions = ['项目', '售前', '内务', '研发']

// 成员弹窗
const showMembers = ref(false)
const memberProjectId = ref<number | null>(null)
const memberProjectName = ref('')
const selectedUserIds = ref<number[]>([])

onShow(async () => {
  await projectStore.fetchAllProjects()
  loadAllMembers()
})

onMounted(async () => {
  const res = await request<ApiResponse<{ id: number; name: string; dept: string }[]>>({
    url: '/api/users',
    method: 'GET',
    data: { status: 'active' },
  })
  allUsers.value = res.data
})

async function loadAllMembers() {
  try {
    const res = await request<ApiResponse<Record<string, { id: number; name: string; dept: string }[]>>>({
      url: '/api/projects/members/all',
      method: 'GET',
    })
    membersMap.value = res.data as any
  } catch { /* ignore */ }
}

function openForm(project?: Project) {
  if (project) {
    editingId.value = project.id
    formName.value = project.name
    formColor.value = project.color
    formCategory.value = project.category || '项目'
    formRegion.value = project.region || ''
  } else {
    editingId.value = null
    formName.value = ''
    formColor.value = '#4f96e8'
    formCategory.value = '项目'
    formRegion.value = ''
  }
  showForm.value = true
}

async function saveProject() {
  if (!formName.value.trim()) {
    return uni.showToast({ title: '请输入项目名称', icon: 'none' })
  }
  const payload = { name: formName.value, color: formColor.value, category: formCategory.value, region: formRegion.value }
  if (editingId.value) {
    await request({ url: `/api/projects/${editingId.value}`, method: 'PUT', data: payload })
  } else {
    await request({ url: '/api/projects', method: 'POST', data: payload })
  }
  showForm.value = false
  await projectStore.fetchAllProjects()
  loadAllMembers()
  uni.showToast({ title: '保存成功', icon: 'success' })
}

async function openMembers(project: Project) {
  memberProjectId.value = project.id
  memberProjectName.value = project.name
  const existing = membersMap.value[project.id] || []
  selectedUserIds.value = existing.map(m => m.id)
  showMembers.value = true
}

function toggleUser(uid: number) {
  const idx = selectedUserIds.value.indexOf(uid)
  if (idx >= 0) selectedUserIds.value.splice(idx, 1)
  else selectedUserIds.value.push(uid)
}

async function saveMembers() {
  await request({
    url: `/api/projects/${memberProjectId.value}/members`,
    method: 'PUT',
    data: { user_ids: selectedUserIds.value },
  })
  membersMap.value[memberProjectId.value!] = allUsers.value.filter(u => selectedUserIds.value.includes(u.id))
  showMembers.value = false
  uni.showToast({ title: '成员已保存', icon: 'success' })
}

async function toggleArchived() {
  showArchived.value = !showArchived.value
  if (showArchived.value) {
    try {
      const res = await request<ApiResponse<Project[]>>({ url: '/api/projects/all?include_archived=1' })
      archivedProjects.value = (res.data as Project[]).filter(p => p.status === '已归档')
    } catch (e: unknown) {
      uni.showToast({ title: (e as Error).message || '获取归档项目失败', icon: 'none' })
    }
  }
}

async function toggleStatus(project: Project) {
  const newStatus = project.status === '进行中' ? '已归档' : '进行中'
  await request({ url: `/api/projects/${project.id}`, method: 'PUT', data: { status: newStatus } })
  if (newStatus === '进行中') {
    archivedProjects.value = archivedProjects.value.filter(p => p.id !== project.id)
  }
  projectStore.fetchAllProjects()
}

function handleDelete(id: number) {
  uni.showModal({
    title: '确认删除',
    content: '删除后不可恢复',
    success: async (res) => {
      if (res.confirm) {
        await request({ url: `/api/projects/${id}`, method: 'DELETE' })
        projectStore.fetchAllProjects()
        uni.showToast({ title: '已删除', icon: 'success' })
      }
    },
  })
}
</script>

<style scoped>
.admin-projects-page {
  min-height: 100vh;
  background: #f5f6fa;
  padding: 24rpx;
  padding-bottom: 40rpx;
}
.header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 20rpx;
}
.page-title { font-size: 36rpx; font-weight: bold; color: #333; }
.add-btn { font-size: 28rpx; color: #4f96e8; }

.search-bar { margin-bottom: 12rpx; }
.type-filter {
  display: flex; gap: 12rpx; margin-bottom: 20rpx; flex-wrap: wrap;
}
.type-chip {
  font-size: 24rpx; padding: 8rpx 24rpx; border-radius: 24rpx;
  background: #fff; color: #666; border: 1rpx solid #e5e7eb;
}
.type-chip.active { background: #4f96e8; color: #fff; border-color: #4f96e8; }
.search-input {
  background: #fff; border-radius: 12rpx;
  height: 72rpx; padding: 0 24rpx; box-sizing: border-box; width: 100%;
  font-size: 26rpx; color: #333;
}

.project-card {
  background: #fff; border-radius: 16rpx; padding: 24rpx;
  margin-bottom: 16rpx; box-shadow: 0 2rpx 12rpx rgba(0,0,0,0.05);
}
.project-header { display: flex; align-items: flex-start; gap: 16rpx; }
.project-dot { width: 20rpx; height: 20rpx; border-radius: 50%; margin-top: 8rpx; flex-shrink: 0; }
.project-info { flex: 1; min-width: 0; }
.project-name { font-size: 28rpx; font-weight: 600; color: #222; display: block; margin-bottom: 8rpx; }
.project-meta { display: flex; gap: 8rpx; flex-wrap: wrap; }
.meta-tag {
  font-size: 20rpx; padding: 2rpx 12rpx; border-radius: 6rpx;
}
.meta-tag.region { background: #e8f2ff; color: #4f96e8; }
.meta-tag.cat { background: #f0f0f0; color: #888; }
.project-status { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 8rpx; flex-shrink: 0; }
.project-status.active { background: #e8f5e9; color: #4caf50; }
.project-status.done { background: #f0f0f0; color: #999; }

.member-preview {
  display: flex; align-items: center; gap: 4rpx;
  padding: 10rpx 0 6rpx; border-top: 1rpx solid #f5f5f5; margin-top: 12rpx;
}
.member-preview.empty {}
.member-preview-label { font-size: 22rpx; color: #aaa; flex-shrink: 0; }
.member-preview-names { font-size: 22rpx; color: #555; }
.member-none { font-size: 22rpx; color: #ccc; }

.project-actions {
  display: flex; gap: 24rpx; margin-top: 12rpx; padding-top: 12rpx;
  border-top: 1rpx solid #f0f0f0;
}
.action-link { font-size: 24rpx; color: #4f96e8; }
.action-link.danger { color: #e65c5c; }
.empty-tip { text-align: center; padding: 80rpx; color: #999; font-size: 28rpx; }
.archived-chip { border-color: #ff9800 !important; color: #ff9800 !important; }
.archived-chip.active { background: #ff9800 !important; color: #fff !important; border-color: #ff9800 !important; }
.archived-header { padding: 8rpx 0 12rpx; }
.archived-title { font-size: 24rpx; color: #999; }
.archived-card { opacity: 0.65; }

/* 弹窗公共 */
.modal-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5); display: flex; align-items: center;
  justify-content: center; z-index: 999;
}
.modal-content {
  background: #fff; width: 86%; border-radius: 20rpx; padding: 32rpx;
  max-height: 80vh; display: flex; flex-direction: column;
}
.modal-members { width: 92%; }
.modal-header { margin-bottom: 4rpx; }
.modal-title { display: block; font-size: 32rpx; font-weight: 600; color: #333; }
.modal-subtitle { display: block; font-size: 22rpx; color: #888; margin-top: 4rpx; margin-bottom: 12rpx; }
.member-tip { font-size: 22rpx; color: #aaa; margin-bottom: 16rpx; display: block; }

/* 编辑表单 */
.form-input {
  border: 1rpx solid #e0e0e0; border-radius: 12rpx;
  height: 80rpx; padding: 0 24rpx; box-sizing: border-box;
  font-size: 28rpx; color: #333; margin-bottom: 20rpx; width: 100%;
}
.form-row { margin-bottom: 20rpx; }
.form-label { font-size: 24rpx; color: #666; display: block; margin-bottom: 10rpx; }
.city-scroll { width: 100%; }
.city-row { display: flex; gap: 10rpx; padding: 4rpx 0; white-space: nowrap; }
.city-chip {
  display: inline-flex; align-items: center; padding: 8rpx 20rpx;
  border-radius: 20rpx; background: #f5f6fa; border: 1rpx solid #e5e7eb; flex-shrink: 0;
}
.city-chip.active { background: #4f96e8; border-color: #4f96e8; }
.city-text { font-size: 24rpx; color: #666; }
.city-chip.active .city-text { color: #fff; font-weight: 600; }
.cat-options { display: flex; gap: 10rpx; flex-wrap: wrap; }
.cat-tag {
  font-size: 24rpx; padding: 8rpx 20rpx; border-radius: 24rpx;
  background: #f5f6fa; color: #666;
}
.cat-tag.active { background: #4f96e8; color: #fff; }
.color-picker { display: flex; gap: 12rpx; flex-wrap: wrap; }
.color-dot { width: 48rpx; height: 48rpx; border-radius: 50%; border: 3rpx solid transparent; }
.color-dot.selected { border-color: #333; box-shadow: 0 0 0 4rpx rgba(0,0,0,0.1); }

/* 成员列表 */
.member-list { flex: 1; max-height: 50vh; }
.member-row {
  display: flex; align-items: center; gap: 16rpx;
  padding: 16rpx 0; border-bottom: 1rpx solid #f5f5f5;
}
.member-avatar {
  width: 64rpx; height: 64rpx; border-radius: 50%; background: #e8f2ff;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.avatar-text { font-size: 26rpx; color: #4f96e8; font-weight: 600; }
.member-row.checked .member-avatar { background: #4f96e8; }
.member-row.checked .avatar-text { color: #fff; }
.member-name-col { flex: 1; }
.member-name { font-size: 28rpx; color: #333; display: block; }
.member-dept { font-size: 22rpx; color: #aaa; display: block; }
.member-check {
  width: 44rpx; height: 44rpx; border-radius: 50%; border: 2rpx solid #ddd;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  font-size: 24rpx; color: #fff;
}
.member-check.on { background: #4f96e8; border-color: #4f96e8; }

.member-actions { display: flex; gap: 16rpx; margin-top: 20rpx; }
.btn-primary {
  background: #4f96e8; color: #fff; text-align: center;
  padding: 20rpx; border-radius: 40rpx; font-size: 28rpx;
}
.btn-ghost {
  background: #f5f6fa; color: #666; text-align: center;
  padding: 20rpx 32rpx; border-radius: 40rpx; font-size: 28rpx;
}
.flex1 { flex: 1; }
</style>
