<template>
  <scroll-view scroll-y class="help-page">
    <!-- 角色标识 -->
    <view class="role-banner" :class="isAdmin ? 'admin' : 'member'">
      <text class="role-icon">{{ isAdmin ? '⚙️' : '👤' }}</text>
      <view>
        <text class="role-title">{{ isAdmin ? '管理员使用说明' : '团队成员使用说明' }}</text>
        <text class="role-sub">{{ isAdmin ? '团队监控 · 项目管理 · 系统配置' : '日志记录 · 项目查看 · 数据统计' }}</text>
      </view>
    </view>

    <!-- ====== 团队成员内容 ====== -->
    <view v-if="!isAdmin">

      <!-- 登录注册 -->
      <view class="section">
        <view class="section-header" @tap="toggle('login')">
          <view class="section-left">
            <view class="step-num">1</view>
            <text class="section-title">登录与注册</text>
          </view>
          <text class="chevron" :class="{ open: expanded.login }">›</text>
        </view>
        <view v-if="expanded.login" class="section-body">
          <view class="step-row">
            <view class="dot blue" />
            <text class="step-text">用<text class="em">账号缩写 + 密码</text>登录，账号缩写由管理员分配（如姓名"袁涛"对应 yt）</text>
          </view>
          <view class="step-row">
            <view class="dot blue" />
            <text class="step-text">首次使用需注册：填写<text class="em">真实姓名</text>、<text class="em">账号缩写</text>（自定义字母）、<text class="em">密码</text>后提交</text>
          </view>
          <view class="step-row">
            <view class="dot blue" />
            <text class="step-text">注册后处于<text class="em">待审核</text>状态，管理员审核通过后即可登录</text>
          </view>
          <view class="tip yellow">
            <text class="tip-icon">💡</text>
            <text class="tip-text">账号缩写建议使用姓名拼音首字母，注册后不可更改，如忘记请联系管理员</text>
          </view>
        </view>
      </view>

      <!-- 记录工作 -->
      <view class="section">
        <view class="section-header" @tap="toggle('record')">
          <view class="section-left">
            <view class="step-num">2</view>
            <text class="section-title">记录今日工作</text>
          </view>
          <text class="chevron" :class="{ open: expanded.record }">›</text>
        </view>
        <view v-if="expanded.record" class="section-body">

          <view class="sub-title">① 选择日期</view>
          <!-- WeekBar 示意图 -->
          <view class="mock-weekbar">
            <text class="mock-arrow">←</text>
            <view class="mock-week-title">
              <text class="mock-week-text">本周 3/25–3/31 ▼</text>
              <view class="mock-badge">点此打开月历</view>
            </view>
            <text class="mock-arrow dim">→</text>
          </view>
          <view class="mock-days">
            <view v-for="d in mockDays" :key="d.n" class="mock-day" :class="{ active: d.active }">
              <text class="mock-day-label">{{ d.label }}</text>
              <text class="mock-day-num">{{ d.n }}</text>
              <view v-if="d.dot" class="mock-day-dot" :class="{ white: d.active }" />
            </view>
          </view>
          <view class="tip blue" style="margin-top:12rpx">
            <text class="tip-icon">📍</text>
            <text class="tip-text">日期下方蓝色小点表示当天已有日志记录</text>
          </view>

          <view class="sub-title" style="margin-top:24rpx">② 选择工作类型</view>
          <view class="type-pills">
            <view class="type-pill orange"><view class="pill-dot orange-bg" /><text>售前</text></view>
            <view class="type-pill green"><view class="pill-dot green-bg" /><text>内务</text></view>
            <view class="type-pill purple"><view class="pill-dot purple-bg" /><text>研发</text></view>
            <view class="type-pill blue"><view class="pill-dot blue-bg" /><text>项目</text></view>
          </view>
          <text class="tip-plain">选择「项目」时，需进一步选择所属地市和具体项目名称</text>

          <!-- 地市→项目示意 -->
          <view class="mock-flow">
            <view class="flow-box">
              <text class="flow-label">选地市</text>
              <view class="flow-chips">
                <view class="flow-chip active"><text>太原</text></view>
                <view class="flow-chip"><text>大同</text></view>
                <view class="flow-chip"><text>朔州</text></view>
                <view class="flow-chip dim"><text>···</text></view>
              </view>
            </view>
            <text class="flow-arrow">→</text>
            <view class="flow-box">
              <text class="flow-label">选项目</text>
              <view class="flow-project-list">
                <view class="flow-project"><view class="proj-dot" style="background:#4f96e8" /><text class="proj-name">太原电网升级改造</text></view>
                <view class="flow-project"><view class="proj-dot" style="background:#4caf50" /><text class="proj-name">太原变电站扩容</text></view>
              </view>
            </view>
          </view>

          <view class="sub-title" style="margin-top:24rpx">③ 填写内容并提交</view>
          <view class="step-row">
            <view class="dot blue" />
            <text class="step-text">在文本框输入工作描述，或点击<text class="em">🎤 语音</text>说出内容，AI 自动解析</text>
          </view>
          <view class="step-row">
            <view class="dot blue" />
            <text class="step-text">设置<text class="em">工时</text>（小时数），点击<text class="em">「提交日志」</text>保存</text>
          </view>
          <view class="step-row">
            <view class="dot blue" />
            <text class="step-text">已提交的日志可随时<text class="em">编辑</text>或<text class="em">删除</text></text>
          </view>
          <view class="tip blue">
            <text class="tip-icon">🤖</text>
            <text class="tip-text">AI 会自动匹配项目、预估工时，只需核对确认即可</text>
          </view>
        </view>
      </view>

      <!-- 项目查看 -->
      <view class="section">
        <view class="section-header" @tap="toggle('projects')">
          <view class="section-left">
            <view class="step-num">3</view>
            <text class="section-title">查看项目与历史日志</text>
          </view>
          <text class="chevron" :class="{ open: expanded.projects }">›</text>
        </view>
        <view v-if="expanded.projects" class="section-body">
          <view class="step-row">
            <view class="dot blue" />
            <text class="step-text">底部导航切换到<text class="em">「项目」</text>，显示你参与的所有项目</text>
          </view>
          <view class="step-row">
            <view class="dot blue" />
            <text class="step-text">可按地市、分类、状态筛选，点击日期打开月历选择时间范围</text>
          </view>
          <view class="step-row">
            <view class="dot blue" />
            <text class="step-text">点击项目卡片的<text class="em">「展开」</text>，查看该项目的历史日志记录</text>
          </view>
          <view class="tip yellow">
            <text class="tip-icon">📌</text>
            <text class="tip-text">项目列表只显示管理员为你配置了权限的项目，如缺少项目请联系管理员</text>
          </view>
        </view>
      </view>

    </view>

    <!-- ====== 管理员内容 ====== -->
    <view v-if="isAdmin">

      <!-- 功能总览 -->
      <view class="admin-overview">
        <view class="overview-card blue-card">
          <text class="ov-icon">👥</text>
          <text class="ov-name">团队</text>
          <text class="ov-desc">查看全员每日日志</text>
        </view>
        <view class="overview-card green-card">
          <text class="ov-icon">📊</text>
          <text class="ov-name">项目</text>
          <text class="ov-desc">工时看板与详情</text>
        </view>
        <view class="overview-card orange-card">
          <text class="ov-icon">📈</text>
          <text class="ov-name">统计</text>
          <text class="ov-desc">热力图与排名</text>
        </view>
        <view class="overview-card purple-card">
          <text class="ov-icon">🔧</text>
          <text class="ov-name">我的</text>
          <text class="ov-desc">系统管理配置</text>
        </view>
      </view>

      <!-- 团队日志 -->
      <view class="section">
        <view class="section-header" @tap="toggle('team')">
          <view class="section-left">
            <view class="step-num admin-num">1</view>
            <text class="section-title">团队日志查看</text>
          </view>
          <text class="chevron" :class="{ open: expanded.team }">›</text>
        </view>
        <view v-if="expanded.team" class="section-body">
          <!-- 日期导航示意 -->
          <view class="mock-date-nav">
            <text class="mock-arrow">←</text>
            <view class="mock-date-title">
              <text class="mock-date-text">今天 3/27 周三 ▼</text>
              <view class="mock-badge">点此打开月历</view>
            </view>
            <text class="mock-arrow dim">→</text>
          </view>
          <view class="mock-summary">
            <text class="summary-chip">✓ 已交 6/8人</text>
            <text class="summary-chip">⏱ 工时 38h</text>
          </view>
          <!-- 成员列表示意 -->
          <view class="mock-member-list">
            <view class="mock-member submitted">
              <view class="mock-avatar blue-av"><text>张</text></view>
              <view class="mock-member-info">
                <text class="mock-member-name">张晓明</text>
                <text class="mock-member-stat">8h · 3条</text>
              </view>
              <text class="mock-expand">收起 ↑</text>
            </view>
            <view class="mock-member">
              <view class="mock-avatar green-av"><text>李</text></view>
              <view class="mock-member-info">
                <text class="mock-member-name">李芳</text>
                <text class="mock-member-stat">6h · 2条</text>
              </view>
              <text class="mock-expand">展开 ↓</text>
            </view>
            <view class="mock-member">
              <view class="mock-avatar gray-av"><text>王</text></view>
              <view class="mock-member-info">
                <text class="mock-member-name">王磊</text>
                <text class="mock-member-stat no-log">未提交</text>
              </view>
              <text class="mock-expand">展开 ↓</text>
            </view>
          </view>
          <view class="step-row" style="margin-top:16rpx">
            <view class="dot orange" />
            <text class="step-text">点击成员姓名可进入<text class="em">成员详情</text>，查看本周计划和工时统计</text>
          </view>
        </view>
      </view>

      <!-- 项目看板 -->
      <view class="section">
        <view class="section-header" @tap="toggle('proj')">
          <view class="section-left">
            <view class="step-num admin-num">2</view>
            <text class="section-title">项目工时看板</text>
          </view>
          <text class="chevron" :class="{ open: expanded.proj }">›</text>
        </view>
        <view v-if="expanded.proj" class="section-body">
          <view class="step-row">
            <view class="dot orange" />
            <text class="step-text">项目按<text class="em">投入工时</text>降序排列，进度条直观对比各项目占比</text>
          </view>
          <view class="step-row">
            <view class="dot orange" />
            <text class="step-text">点击<text class="em">「AI 总结」</text>，自动生成该项目的近期进展摘要</text>
          </view>
          <view class="step-row">
            <view class="dot orange" />
            <text class="step-text">点击<text class="em">「详情」</text>进入项目时间轴，按日查看全员工作记录</text>
          </view>
        </view>
      </view>

      <!-- 我的管理功能 -->
      <view class="section">
        <view class="section-header" @tap="toggle('mgtab')">
          <view class="section-left">
            <view class="step-num admin-num">3</view>
            <text class="section-title">「我的」— 系统管理</text>
          </view>
          <text class="chevron" :class="{ open: expanded.mgtab }">›</text>
        </view>
        <view v-if="expanded.mgtab" class="section-body">
          <view class="admin-func-list">
            <view class="admin-func">
              <view class="func-icon yellow-icon">✅</view>
              <view class="func-body">
                <text class="func-name">用户审核</text>
                <text class="func-desc">审核新注册成员，通过后即可正常使用</text>
              </view>
            </view>
            <view class="admin-func">
              <view class="func-icon green-icon">👤</view>
              <view class="func-body">
                <text class="func-name">人员管理</text>
                <text class="func-desc">启用或停用团队成员账号</text>
              </view>
            </view>
            <view class="admin-func">
              <view class="func-icon blue-icon">📁</view>
              <view class="func-body">
                <text class="func-name">项目管理</text>
                <text class="func-desc">新建 / 编辑 / 归档项目，并为每个项目配置可见成员</text>
              </view>
            </view>
            <view class="admin-func">
              <view class="func-icon purple-icon">🤖</view>
              <view class="func-body">
                <text class="func-name">LLM 配置</text>
                <text class="func-desc">配置 AI 服务商（DeepSeek / 千问等）、API Key 和模型，修改后立即生效</text>
              </view>
            </view>
            <view class="admin-func">
              <view class="func-icon orange-icon">📝</view>
              <view class="func-body">
                <text class="func-name">Prompt 管理</text>
                <text class="func-desc">编辑日志解析、周报生成等 AI 提示词，适配团队习惯</text>
              </view>
            </view>
          </view>
          <view class="tip yellow">
            <text class="tip-icon">⚠️</text>
            <text class="tip-text"><text class="em">项目成员配置很重要</text>：只有被配置到项目成员列表的人才能选择该项目记录日志，新成员加入后请及时分配项目权限</text>
          </view>
        </view>
      </view>

    </view>

    <view class="footer-note">
      <text>如遇问题请联系管理员</text>
    </view>
  </scroll-view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth.store'

const authStore = useAuthStore()
const isAdmin = authStore.isAdmin

const expanded = ref<Record<string, boolean>>({
  login: true,
  record: false,
  projects: false,
  team: true,
  proj: false,
  mgtab: false,
})

function toggle(key: string) {
  expanded.value[key] = !expanded.value[key]
}

const mockDays = [
  { label: '一', n: 25, dot: true,  active: false },
  { label: '二', n: 26, dot: true,  active: false },
  { label: '三', n: 27, dot: true,  active: true  },
  { label: '四', n: 28, dot: false, active: false },
  { label: '五', n: 29, dot: false, active: false },
  { label: '六', n: 30, dot: false, active: false },
  { label: '日', n: 31, dot: false, active: false },
]
</script>

<style scoped>
.help-page {
  min-height: 100vh;
  background: #f5f6fa;
  padding-bottom: 60rpx;
}

/* Role banner */
.role-banner {
  display: flex; align-items: center; gap: 20rpx;
  padding: 36rpx 32rpx;
  margin-bottom: 8rpx;
}
.role-banner.member { background: linear-gradient(135deg, #4f96e8, #2b72cc); }
.role-banner.admin  { background: linear-gradient(135deg, #e07020, #c45c10); }
.role-icon { font-size: 48rpx; }
.role-title { display: block; font-size: 32rpx; font-weight: 700; color: #fff; margin-bottom: 6rpx; }
.role-sub  { display: block; font-size: 22rpx; color: rgba(255,255,255,0.75); }

/* Admin overview grid */
.admin-overview {
  display: flex; gap: 12rpx; padding: 24rpx 24rpx 8rpx; flex-wrap: wrap;
}
.overview-card {
  flex: 1; min-width: 140rpx;
  border-radius: 16rpx; padding: 20rpx 16rpx;
  display: flex; flex-direction: column; align-items: center; gap: 6rpx;
}
.blue-card   { background: #e8f2ff; }
.green-card  { background: #e8f5e9; }
.orange-card { background: #fff3e0; }
.purple-card { background: #f3e5f5; }
.ov-icon { font-size: 36rpx; }
.ov-name { font-size: 26rpx; font-weight: 700; color: #333; }
.ov-desc { font-size: 20rpx; color: #888; text-align: center; }

/* Sections */
.section {
  background: #fff; border-radius: 16rpx;
  margin: 16rpx 24rpx 0; overflow: hidden;
}
.section-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 28rpx 28rpx;
}
.section-left { display: flex; align-items: center; gap: 16rpx; }
.step-num {
  width: 44rpx; height: 44rpx; border-radius: 50%;
  background: #4f96e8; color: #fff;
  font-size: 24rpx; font-weight: 700;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.step-num.admin-num { background: #e07020; }
.section-title { font-size: 30rpx; font-weight: 600; color: #222; }
.chevron {
  font-size: 40rpx; color: #ccc; font-weight: 300;
  transition: transform 0.2s;
  display: inline-block;
}
.chevron.open { transform: rotate(90deg); }

.section-body {
  padding: 0 28rpx 28rpx;
  border-top: 1rpx solid #f5f5f5;
}

/* Steps */
.step-row {
  display: flex; align-items: flex-start; gap: 14rpx;
  margin-bottom: 16rpx; margin-top: 16rpx;
}
.dot {
  width: 16rpx; height: 16rpx; border-radius: 50%;
  flex-shrink: 0; margin-top: 10rpx;
}
.dot.blue   { background: #4f96e8; }
.dot.orange { background: #e07020; }
.step-text { font-size: 26rpx; color: #444; line-height: 1.7; flex: 1; }
.em { color: #4f96e8; font-weight: 600; }

/* Sub title */
.sub-title {
  font-size: 24rpx; font-weight: 700; color: #888;
  margin-bottom: 14rpx; letter-spacing: 1rpx;
}

/* Tips */
.tip {
  display: flex; gap: 10rpx; align-items: flex-start;
  border-radius: 10rpx; padding: 16rpx; margin-top: 12rpx;
}
.tip.yellow { background: #fffbf0; border: 1rpx solid #fde68a; }
.tip.blue   { background: #e8f2ff; border: 1rpx solid #b3d4f7; }
.tip-icon { font-size: 28rpx; flex-shrink: 0; }
.tip-text { font-size: 24rpx; color: #666; line-height: 1.7; flex: 1; }
.tip.yellow .tip-text { color: #7c5a00; }
.tip.blue .tip-text   { color: #1d4e8c; }
.tip-plain { font-size: 24rpx; color: #888; margin-top: 8rpx; display: block; }

/* Type pills */
.type-pills { display: flex; gap: 12rpx; flex-wrap: wrap; margin: 12rpx 0; }
.type-pill {
  display: flex; align-items: center; gap: 8rpx;
  padding: 10rpx 20rpx; border-radius: 30rpx;
  font-size: 24rpx; font-weight: 600;
}
.type-pill.orange { background: #fff3e0; color: #ff9800; }
.type-pill.green  { background: #e8f5e9; color: #4caf50; }
.type-pill.purple { background: #f3e5f5; color: #9c27b0; }
.type-pill.blue   { background: #e8f2ff; color: #4f96e8; }
.pill-dot { width: 12rpx; height: 12rpx; border-radius: 50%; }
.orange-bg { background: #ff9800; }
.green-bg  { background: #4caf50; }
.purple-bg { background: #9c27b0; }
.blue-bg   { background: #4f96e8; }

/* WeekBar mockup */
.mock-weekbar {
  display: flex; align-items: center; justify-content: space-between;
  background: #fff; border: 1rpx solid #e8eaed; border-radius: 12rpx;
  padding: 16rpx 20rpx; margin-bottom: 0;
}
.mock-week-title { display: flex; flex-direction: column; align-items: center; gap: 6rpx; }
.mock-week-text { font-size: 24rpx; color: #555; font-weight: 500; }
.mock-arrow { font-size: 36rpx; color: #4f96e8; font-weight: bold; }
.mock-arrow.dim { color: #ddd; }
.mock-badge {
  font-size: 18rpx; color: #4f96e8; background: #e8f2ff;
  padding: 4rpx 12rpx; border-radius: 10rpx;
}
.mock-days {
  display: flex; background: #fff;
  border: 1rpx solid #e8eaed; border-top: none;
  border-radius: 0 0 12rpx 12rpx;
  padding: 8rpx 4rpx 12rpx;
}
.mock-day {
  flex: 1; display: flex; flex-direction: column; align-items: center;
  gap: 6rpx; padding: 8rpx 4rpx; border-radius: 8rpx;
}
.mock-day.active { background: #4f96e8; }
.mock-day-label { font-size: 18rpx; color: #aaa; }
.mock-day.active .mock-day-label { color: #fff; }
.mock-day-num { font-size: 26rpx; font-weight: 600; color: #333; }
.mock-day.active .mock-day-num { color: #fff; }
.mock-day-dot { width: 8rpx; height: 8rpx; border-radius: 50%; background: #4f96e8; }
.mock-day-dot.white { background: rgba(255,255,255,0.8); }

/* City→Project flow */
.mock-flow {
  display: flex; align-items: center; gap: 12rpx;
  background: #f7f8fa; border-radius: 12rpx;
  padding: 16rpx; margin-top: 12rpx;
}
.flow-box { flex: 1; }
.flow-label { font-size: 20rpx; color: #999; display: block; margin-bottom: 8rpx; }
.flow-chips { display: flex; gap: 6rpx; flex-wrap: wrap; }
.flow-chip {
  padding: 6rpx 12rpx; border-radius: 10rpx;
  background: #f0f0f0; font-size: 22rpx; color: #666;
}
.flow-chip.active { background: #4f96e8; }
.flow-chip.active text { color: #fff; }
.flow-chip.dim text { color: #bbb; }
.flow-arrow { font-size: 32rpx; color: #4f96e8; flex-shrink: 0; }
.flow-project-list { display: flex; flex-direction: column; gap: 6rpx; }
.flow-project { display: flex; align-items: center; gap: 8rpx; }
.proj-dot { width: 12rpx; height: 12rpx; border-radius: 50%; flex-shrink: 0; }
.proj-name { font-size: 20rpx; color: #444; }

/* Date nav mockup (admin) */
.mock-date-nav {
  display: flex; align-items: center; justify-content: space-between;
  background: #1a2d44; border-radius: 12rpx;
  padding: 16rpx 20rpx; margin-bottom: 8rpx;
}
.mock-date-title { display: flex; flex-direction: column; align-items: center; gap: 6rpx; }
.mock-date-text { font-size: 26rpx; color: #fff; font-weight: 600; }
.mock-date-nav .mock-badge { font-size: 18rpx; color: #7dbcff; background: rgba(79,150,232,0.2); padding: 4rpx 12rpx; border-radius: 10rpx; }
.mock-date-nav .mock-arrow { color: #4f96e8; }
.mock-date-nav .mock-arrow.dim { color: rgba(255,255,255,0.2); }

/* Summary bar */
.mock-summary {
  display: flex; gap: 16rpx; background: #e8f2ff;
  border-radius: 10rpx; padding: 12rpx 16rpx; margin-bottom: 12rpx;
}
.summary-chip { font-size: 24rpx; color: #4f96e8; }

/* Member list mockup */
.mock-member-list { display: flex; flex-direction: column; gap: 2rpx; }
.mock-member {
  display: flex; align-items: center; gap: 16rpx;
  background: #fff; padding: 16rpx;
  border-radius: 10rpx; border: 1rpx solid #f0f0f0;
}
.mock-avatar {
  width: 56rpx; height: 56rpx; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0; font-size: 22rpx; font-weight: 700;
}
.blue-av   { background: #4f96e8; color: #fff; }
.green-av  { background: #4caf50; color: #fff; }
.gray-av   { background: #e0e0e0; color: #999; }
.mock-member-info { flex: 1; }
.mock-member-name { display: block; font-size: 26rpx; font-weight: 600; color: #222; }
.mock-member-stat { display: block; font-size: 22rpx; color: #999; }
.mock-member-stat.no-log { color: #e65c5c; }
.mock-expand { font-size: 22rpx; color: #4f96e8; }

/* Admin function list */
.admin-func-list { display: flex; flex-direction: column; gap: 12rpx; margin-top: 8rpx; }
.admin-func {
  display: flex; gap: 16rpx; align-items: flex-start;
  background: #f7f8fa; border-radius: 12rpx; padding: 16rpx 20rpx;
}
.func-icon {
  width: 56rpx; height: 56rpx; border-radius: 12rpx;
  display: flex; align-items: center; justify-content: center;
  font-size: 28rpx; flex-shrink: 0;
}
.yellow-icon { background: #fff3e0; }
.green-icon  { background: #e8f5e9; }
.blue-icon   { background: #e8f2ff; }
.purple-icon { background: #f3e5f5; }
.orange-icon { background: #fef3c7; }
.func-body { flex: 1; }
.func-name { display: block; font-size: 26rpx; font-weight: 700; color: #222; margin-bottom: 6rpx; }
.func-desc { display: block; font-size: 22rpx; color: #666; line-height: 1.6; }

.footer-note {
  text-align: center; padding: 48rpx 0 32rpx;
  font-size: 22rpx; color: #bbb;
}
</style>
