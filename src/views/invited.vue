<template>
  <div class="list-page table-page">
    <header class="page-heading"><h1>邀请</h1></header>
    <dl class="rewards">
      <div>
        <dt>会员分成</dt>
        <dd>{{ invitationInfo?.invited_join_days ?? '—' }} 天 <small>/ {{ invitationInfo?.join_vip_nums ?? '—' }} 次</small></dd>
      </div>
      <div>
        <dt>邀请奖励</dt>
        <dd>{{ invitationInfo?.add_days ?? '—' }} 天 <small>/ {{ invitationInfo?.invited_nums ?? '—' }} 人</small></dd>
      </div>
    </dl>
    <div class="invite-actions">
      <div class="invite-link">
        <label for="invitation">邀请链接</label>
        <div class="field-action">
          <n-input readonly :input-props="{id: 'invitation'}" :value="invitationLink" placeholder="暂无邀请链接" />
          <n-button type="primary" :disabled="!invitationLink" @click="copy(invitationLink)">复制</n-button>
        </div>
      </div>
      <n-button :disabled="!invitationCode" @click="getChaApkDownloadLink">
        <template #icon><n-icon><download /></n-icon></template>
        下载推广安装包
      </n-button>
    </div>
    <h2>邀请记录</h2>
    <div class="table-scroll" @scroll="scrollHandle">
      <n-data-table size="small" table-layout="fixed" :bordered="false" :data="invitedList" :columns="columns" />
      <div class="loading" v-if="loading"><n-spin size="small" />加载中</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Download } from '@vicons/tabler'
import ClipboardJS from 'clipboard'
import { DataTableColumns, NDataTable, NTime, NSpin, NIcon, NInput, NButton } from 'naive-ui'
import { computed, h, nextTick, onMounted, ref } from 'vue'
import http from '../utils/axios'
import { useMediaQuery } from '../utils/useMediaQuery'
const copy = (value:string) => {
  nextTick(() => {
    const fakeElement = document.createElement('button')
    const clipboard = new ClipboardJS(fakeElement, {
      text: () => value,
      action: () => 'copy',
    })
    clipboard.on('success', (e) => {
      window.$message.success('复制成功')
      clipboard.destroy()
    })
    clipboard.on('error', (e) => {
      window.$message.error('复制失败，您可以F12打开控制台手动复制，或手动复制弹窗输入框')
    })
    fakeElement.click()
  })
}
const invitationCode = ref()
// 生成邀请码
const getInviteCode = async () => {
	http.get('https://api-drive.mypikpak.com/vip/v1/activity/inviteCode')
    .then((res:any) => {
      invitationCode.value = res.data?.code
    })
}
const invitationInfo = ref()
const invitationLink = computed(() => invitationCode.value
  ? 'https://toapp.mypikpak.com/activity/invited?code=' + invitationCode.value
  : '')
const typeList = ref({
  vip_rebate: '会员分成',
  invite_reward: '邀请奖励',
  relation: '邀请关系',
})
// 获取当用户的邀请详情
const queryUserInvitationInfo = async () => {
	http.get('https://api-drive.mypikpak.com/vip/v1/activity/inviteInfo')
    .then(res => {
      invitationInfo.value = res.data
    })
    .catch(() => {
      invitationInfo.value = {}
    })
}
const compact = useMediaQuery('(max-width: 600px)')
const columns = computed<DataTableColumns>(() => {
  const time = (row: any) => row.time
    ? h(NTime, { time: new Date(String(row.time)), format: 'yyyy-MM-dd HH:mm:ss' })
    : '—'
  const result: DataTableColumns = [
    {
      title: '邀请用户', key: 'invited_user',
      render: row => h('div', { class: 'invite-user' }, [
        String(row.invited_user),
        compact.value && h('small', [time(row)])
      ])
    },
    {
      title: '奖励类型', key: 'reward_source', width: compact.value ? 76 : 120,
      render: row => typeList.value[row.reward_source as keyof typeof typeList.value] || '—'
    },
    { title: '天数', key: 'reward_days', width: compact.value ? 48 : 68, align: 'right' }
  ]
  if (!compact.value) result.push({ title: '时间', key: 'time', width: 178, align: 'right', render: time })
  return result
})
const invitedList = ref([])
const loading = ref(false)
// 分享裂变: 获取成功邀请的好友列表
const getInvitedList = async ( begin?:string, limit = 30) => {
	let url = `https://api-drive.mypikpak.com/vip/v1/activity/inviteList`;
	if (begin) {
		url += `?begin=${begin}&limit=${limit}`;
	}
  loading.value = true
	http.get(url)
    .then((res:any) => {
      if(!begin) {
        invitedList.value = [] 
      }
      invitedList.value = invitedList.value.concat(res.data?.data || [])
    })
    .finally(() => {
      loading.value = false
    })
}

// 分享裂变: 获取CHA下载包
const getChaApkDownloadLink = () => {
	http.get(`https://api-drive.mypikpak.com/package/v1/apk/url/${invitationCode.value}`)
    .then((res:any) => {
      window.open(res.data.apk_url)
    })
}
const scrollHandle = (e:any) =>  {
  if(e.target.offsetHeight + e.target.scrollTop >= e.target.scrollHeight - 30) {
    if(invitedList.value.length && invitedList.value.length < invitationInfo.value?.invited_nums && !loading.value) {
      getInvitedList((invitedList.value[invitedList.value.length - 1] as any).time)
    }
  }
}
onMounted(() => {
  getInviteCode()
  queryUserInvitationInfo()
  getInvitedList()
})

</script>

<style scoped>
.rewards {
  display: flex;
  gap: clamp(24px, 7vw, 108px);
  margin: 0;
  padding: 20px;
  background: var(--surface);
  border-radius: 12px;
}
dt, small { color: var(--muted); }
dd { margin: 4px 0 0; font-size: 22px; font-weight: 600; color: var(--ink); }
dd small { font-size: 14px; font-weight: 400; }
.invite-actions { display: flex; gap: var(--group-gap); align-items: flex-end; margin-bottom: 10px; }
.invite-link { flex: 1; min-width: 0; }
label { display: block; font-weight: 550; margin-bottom: 8px; }
:deep(.invite-user small) { display: block; color: var(--muted); }
@media (max-width: 640px) {
  .invite-actions { flex-direction: column; align-items: stretch; }
  .rewards { padding: 16px; justify-content: space-between; }
  dd { font-size: 18px; }
}
</style>
