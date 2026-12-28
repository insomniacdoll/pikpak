<template>
  <div class="workspace" :class="{ compact: !mobile && collapsed }">
    <button v-if="mobile && drawer" class="scrim" aria-label="关闭导航" tabindex="-1" @click="closeDrawer" />
    <aside v-if="!mobile || drawer" id="sidebar" @keydown.esc="closeDrawer">
      <header>
        <a href="https://mypikpak.com/" target="_blank" class="brand" aria-label="PikPak">
          <img src="../../assets/pikpak.png" alt=""><span>PikPak</span>
        </a>
        <button v-if="mobile" class="icon-button" ref="closeButton" aria-label="关闭导航" @click="closeDrawer">
          <n-icon><x /></n-icon>
        </button>
        <button v-else class="icon-button" :aria-label="collapsed ? '展开导航' : '收起导航'"
          :aria-expanded="!collapsed" @click="collapsed = !collapsed">
          <n-icon><layout-sidebar /></n-icon>
        </button>
      </header>
      <nav aria-label="主导航">
        <router-link v-for="item in menu" :key="item.key" :to="'/' + item.key"
          :class="{ active: route.name === item.key }" :title="item.label" :aria-label="item.label"
          @click="closeDrawer">
          <n-icon><component :is="item.icon" /></n-icon>
          <span>{{ item.label }}</span>
        </router-link>
      </nav>
      <footer v-if="signedIn">
        <div class="storage">
          <div class="storage-title">
            <span>云盘空间</span>
            <button @click="openCode">会员码</button>
          </div>
          <template v-if="aboutInfo?.quota">
            <n-progress type="line" :percentage="usage" :show-indicator="false" :height="6"
              :color="vipInfo?.status === 'ok' ? '#b89045' : undefined" />
            <div>{{ byteConvert(aboutInfo.quota.usage) }} / {{ byteConvert(aboutInfo.quota.limit) }}</div>
          </template>
        </div>
        <div class="account">
          <img v-if="vipInfo?.status === 'ok'" src="../../assets/logo1.png" alt="会员">
          <span v-else class="avatar"><n-icon><user /></n-icon></span>
          <div class="account-name">
            <strong :title="userInfo?.name">{{ userInfo?.name }}</strong>
            <small v-if="vipInfo?.status === 'ok' && vipInfo?.expire">
              <n-time :time="new Date(vipInfo.expire)" type="datetime" />
            </small>
          </div>
          <button class="icon-button" aria-label="退出登录" title="退出登录" @click="logoutPost">
            <n-icon><logout /></n-icon>
          </button>
        </div>
      </footer>
    </aside>
    <div class="workspace-body" :inert="mobile && drawer ? '' : undefined">
      <header v-if="mobile" class="mobile-bar">
        <button ref="openButton" class="icon-button" aria-label="打开导航" aria-controls="sidebar"
          :aria-expanded="drawer" @click="openDrawer">
          <n-icon><menu2 /></n-icon>
        </button>
        <div class="brand"><img src="../../assets/pikpak.png" alt="">PikPak</div>
      </header>
      <main><router-view /></main>
    </div>
  </div>
  <app-modal v-model:show="showCode" title="会员码">
    <n-input placeholder="会员码" :input-props="{ 'aria-label': '会员码' }" v-model:value="code" />
    <p>
      <a target="_blank" href="https://k.youshop10.com/JGDtoxg6">【0.33元/天】PikPak体验会员VIP年卡-可与7天免费会员码叠加-每人只能购买使用一次，感谢支持</a>
    </p>
    <details class="past-offer">
      <summary>2021 年 12 月会员活动（已结束）</summary>
      <p>2021 年 12 月 23 日至 31 日，PikPak 体验会员年卡活动价为 119 元。2022 年 1 月 1 日起为 169 元，原价 450 元。每人限购一次。</p>
    </details>
    <template #action>
      <n-button block type="primary" :disabled="!code" @click="postCode">添加</n-button>
    </template>
  </app-modal>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { NIcon, NProgress, NInput, NButton, NTime, useDialog } from 'naive-ui'
import { Folder, Trash, LayoutSidebar, Logout, Settings, Gift, Database, Movie, Photo, Menu2, User, X } from '@vicons/tabler'
import http, { handleApiFailure } from '../../utils/axios'
import { clearSession, getSession } from '../../utils/session'
import { byteConvert } from '../../utils'
import { useMediaQuery } from '../../utils/useMediaQuery'
import AppModal from '../../components/AppModal.vue'
import { useRoute, useRouter } from 'vue-router'

const router = useRouter()
const route = useRoute()
const signedIn = !!getSession()
const menu = [
  { key: 'list', label: '文件', icon: Folder },
  { key: 'video', label: '视频', icon: Movie },
  { key: 'image', label: '图片', icon: Photo },
  { key: 'trash', label: '回收站', icon: Trash },
  { key: 'invited', label: '邀请', icon: Gift },
  { key: 'share', label: '资源库', icon: Database },
  { key: 'setting', label: '设置', icon: Settings },
]
const mobile = useMediaQuery('(max-width: 800px)')
const collapsed = ref(false)
const drawer = ref(false)
const openButton = ref<HTMLButtonElement>()
const closeButton = ref<HTMLButtonElement>()
function openDrawer() {
  drawer.value = true
  nextTick(() => closeButton.value?.focus())
}
function closeDrawer() {
  if (!drawer.value) return
  drawer.value = false
  nextTick(() => openButton.value?.focus())
}
watch(mobile, closeDrawer)
watch(() => route.fullPath, closeDrawer)
function openCode() {
  closeDrawer()
  showCode.value = true
}
const usage = computed(() => {
  const quota = aboutInfo.value?.quota
  return quota?.limit ? Math.min(100, quota.usage / quota.limit * 100) : 0
})
const userInfo = ref()
const getUserInfo = () => {
  http.get('https://user.mypikpak.com/v1/user/me')
    .then(res => {
      window.localStorage.setItem('pikpakUser', JSON.stringify(res.data))
      userInfo.value = res.data
    })
    .catch(handleApiFailure)
}
const aboutInfo = ref()
const getAbout = () => {
  http.get('https://api-drive.mypikpak.com/drive/v1/about')
    .then(res => {
      aboutInfo.value = res.data
    })
    .catch(handleApiFailure)
}
const vipInfo = ref()
const getVip = () => {
  http.get('https://api-drive.mypikpak.com/drive/v1/privilege/vip')
    .then((res:any) => {
      vipInfo.value = res.data?.data
    })
    .catch(handleApiFailure)
}
onMounted(() => {
  if (signedIn) {
    getUserInfo()
    getAbout()
    getVip()
  }
})
const code = ref()
const showCode = ref(false)
const postCode = () => {
  http.post('https://api-drive.mypikpak.com/vip/v1/order/activation-code', {
    activation_code: code.value,
    data: {}
  })
    .then(res => {
      window.$message.success('兑换成功')
      getAbout()
    })
    .catch(handleApiFailure)
    .finally(() => {
      showCode.value = false
    })
}
const dialog = useDialog()
const logoutPost = () => {
  dialog.warning({
      title: '警告',
      content: '确定退出？',
      positiveText: '确定',
      negativeText: '不确定',
      onPositiveClick: () => {
        http.post('https://user.mypikpak.com/v1/auth/revoke', {})
          .catch(() => window.$message.warning('无法撤销远程会话，已退出本机登录'))
          .finally(() => {
            clearSession()
            router.replace('/login')
          })
      }
    })
}
</script>

<style scoped>
.workspace {
  display: flex;
  height: 100vh;
  height: 100dvh;
}
aside {
  display: flex;
  flex-direction: column;
  width: 236px;
  flex: none;
  overflow-y: auto;
  background: var(--surface);
  border-right: 1px solid var(--line);
}
aside header, .mobile-bar, .account, .storage-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
aside header { padding: 24px 14px 24px 24px; }
.brand { font-size: 23px; color: var(--ink); text-decoration: none; }
.brand img {
  width: 32px;
  height: 32px;
  box-sizing: border-box;
  padding: 5px;
  border-radius: 9px;
  background: #306eff;
}
nav { display: grid; gap: 4px; padding: 0 14px 24px; }
nav a {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-inline: 16px;
  min-height: 46px;
  border-radius: 10px;
  font-size: 15px;
  color: #455670;
  text-decoration: none;
}
nav a .n-icon { font-size: 21px; }
nav a:hover { background: #ebf0fa; }
nav a.active { color: var(--blue); background: var(--tint); font-weight: 600; }
.past-offer { color: var(--muted); }
.past-offer summary { cursor: pointer; padding-block: 6px; }
footer { margin-top: auto; color: var(--muted); }
.storage { padding: 12px 24px 20px; font-variant-numeric: tabular-nums; font-size: 13px; }
.storage-title { font-size: 14px; }
.storage-title button { color: var(--blue); min-height: 36px; }
.storage .n-progress { margin: 6px 0 10px; }
.account { border-top: 1px solid var(--line); padding: 16px 12px 16px 20px; }
.avatar, .account img { width: 36px; height: 36px; border-radius: 50%; }
.avatar { display: grid; place-items: center; background: var(--tint); color: var(--blue); font-size: 21px; }
.account-name { flex: 1; min-width: 0; }
.account-name strong, .account-name small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.account-name strong { color: var(--ink); font-weight: 550; }
.compact aside { width: 76px; }
.compact :is(.brand, nav span, .storage, .account-name, .account img, .avatar) { display: none; }
.compact :is(header, .account, nav a) { justify-content: center; padding-inline: 0; }
.workspace-body { display: flex; flex-direction: column; min-width: 0; flex: 1; }
main { flex: 1; min-height: 0; overflow: auto; }
.mobile-bar {
  justify-content: flex-start;
  padding: 8px var(--gutter) 8px 8px;
  border-bottom: 1px solid var(--line);
}
.mobile-bar .brand { font-size: 20px; }
.mobile-bar .brand img { width: 27px; height: 27px; }
button.scrim { position: fixed; inset: 0; background: #0b1d4070; z-index: 20; }
@media (max-width: 800px) {
  aside { position: fixed; inset: 0 auto 0 0; z-index: 21; width: min(292px, 86vw); }
  aside header { padding-block: 14px; }
}
</style>
