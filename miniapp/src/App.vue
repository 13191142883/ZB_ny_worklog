<script setup lang="ts">
import { onLaunch, onShow, onHide } from "@dcloudio/uni-app";

onLaunch(async () => {
  const token = uni.getStorageSync("token");
  if (!token) {
    uni.reLaunch({ url: "/pages/login/index" });
    return;
  }
  // 有 token 时获取用户信息判断角色
  try {
    const res = await new Promise<any>((resolve, reject) => {
      uni.request({
        url: `${(import.meta.env.VITE_API_BASE_URL as string) || "http://115.191.63.153:8080"}/api/auth/me`,
        header: { Authorization: `Bearer ${token}` },
        success: (r) => (r.statusCode === 200 ? resolve(r.data) : reject()),
        fail: reject,
      });
    });
    if (res.data?.type === "admin" || res.data?.type === "super_admin") {
      uni.reLaunch({ url: "/pages/admin/index" });
    }
    // member 留在默认 tabBar 页
  } catch {
    uni.removeStorageSync("token");
    uni.reLaunch({ url: "/pages/login/index" });
  }
});
onShow(() => {});
onHide(() => {});
</script>
<style>
page, view, text, textarea, input, scroll-view {
  box-sizing: border-box;
}
</style>
