<template>
  <n-spin :show="loading" description="获取中">
    <main class="share-info">
      <div v-if="shareInfo?.share_status === 'OK'" class="list-page table-page">
        <header class="page-heading">
          <h1><router-link :to="{query: {id: ''}}">全部文件</router-link></h1>
          <n-button type="primary" @click="restore">{{ checkedRowKeys.length ? '转存已选' : '转存全部' }}</n-button>
          <div class="share-details">
            <span>{{ shareInfo.expiration_left === '-1' ? '永久有效' : ('剩余 ' + shareInfo.expiration_left + ' 天') }}</span>
            <span>{{ shareInfo.restore_count_left === '-1' ? '转存次数不限' : ('还可转存 ' + shareInfo.restore_count_left + ' 次') }}</span>
          </div>
        </header>
        <div class="table-scroll" @scroll="scrollHandle">
          <n-data-table v-model:checked-row-keys="checkedRowKeys" :row-key="row => row.id" :data="fileList"
            table-layout="fixed" size="small" :columns="columns" :bordered="false" />
        </div>
      </div>
      <section v-else-if="shareInfo?.share_status === 'PASS_CODE_EMPTY' || shareInfo?.share_status === 'PASS_CODE_ERROR'" class="share-password">
        <a href="https://mypikpak.com/" target="_blank" class="brand">
          <img src="../assets/pikpak.png" alt="">PikPak
        </a>
        <form @submit.prevent="getInfo">
          <label for="pass-code">请输入提取码</label>
          <div class="field-action">
            <n-input v-model:value="password" :input-props="{ id: 'pass-code' }" type="password"
              show-password-on="mousedown" placeholder="请输入提取码" />
            <n-button type="primary" attr-type="submit" :loading="loading && !!password">提取文件</n-button>
          </div>
          <p v-if="shareInfo.share_status === 'PASS_CODE_ERROR'" role="alert">提取码错误，请重新输入</p>
        </form>
      </section>
      <n-empty v-else-if="shareInfo?.share_status === 'DELETED'" description="抱歉，该分享已被作者删除">
        <template #icon><n-icon><file-analytics /></n-icon></template>
        <template #extra><n-button @click="goHome">去首页</n-button></template>
      </n-empty>
    </main>
  </n-spin>
</template>

<script setup lang="ts">
import { computed, ref, h, onMounted, watch } from 'vue'
import { AxiosResponse } from 'axios'
import { NInput, NButton, NDataTable, NSpin, NIcon, NEmpty, DataTableColumns, NTime } from 'naive-ui'
import { useRoute, useRouter } from 'vue-router'
import http from '../utils/axios'
import { FileAnalytics } from '@vicons/tabler'
import { byteConvert } from '../utils'
import FileName from '../components/FileName.vue'
import { useMediaQuery } from '../utils/useMediaQuery'

const route = useRoute()
const router = useRouter()
const id = computed(() => route.params.id)
interface ShareInfo {
  share_status: 'PASS_CODE_EMPTY' | 'OK' | 'DELETED' | 'PASS_CODE_ERROR',
  files?: any[],
  file_num: string,
  expiration_left: string,
  restore_count_left: string,
  next_page_token: string,
  title: string,
  user_info: {
    avatar: string,
    nickname: string,
    portrait_url: string,
    user_id: string
  } | undefined
  [key:string]:any  
}
const shareInfo = ref<ShareInfo>()
const loading = ref(true)
const password = ref('')
const checkedRowKeys = ref<string[]>([])
const fileList = ref<any[]>([])
const ancestorId = ref('')
const compact = useMediaQuery('(max-width: 600px)')
const columns = computed<DataTableColumns>(() => {
  const result: DataTableColumns = [
    { type: 'selection' },
    {
      title: '名称', key: 'name', sorter: 'default', colSpan: () => compact.value ? 2 : 1,
      render: (row: any) => h(FileName, {
        file: row, interactive: row.kind === 'drive#folder', showSize: compact.value,
        onClick: () => {
          if (row.kind !== 'drive#folder') return
          if (!route.query.id) ancestorId.value = row.id
          router.push({ name: 'shareInfo', params: route.params, query: { id: row.id } })
        }
      })
    },
    {
      title: '大小', key: 'size', align: 'right', className: 'size', width: compact.value ? 72 : 104,
      sorter: (a, b) => Number(a.size) - Number(b.size),
      render: row => Number(row.size) > 0 ? byteConvert(Number(row.size)) : '—'
    }
  ]
  if (!compact.value) result.push({
    title: '修改时间', key: 'modified_time', sorter: 'default', align: 'right',
    className: 'modified_time', width: 144,
    render: row => row.modified_time ? h(NTime, { time: new Date(String(row.modified_time)), format: 'MM-dd HH:mm' }) : '—'
  })
  return result
})
const getInfo = () => {
  if(shareInfo.value?.share_status !== 'OK' && route.query.id) {
    return router.push({
      name: 'shareInfo',
      params: route.params,
      query: {
        id: ''
      }
    })
  }
  loading.value = true;
  (http.get('https://api-drive.mypikpak.com/drive/v1/share' + (route.query.id && shareInfo.value?.pass_code_token ? '/detail' : ''), {
      params: {
        share_id: id.value,
        parent_id: route.query.id,
        pass_code_token: shareInfo.value?.pass_code_token || undefined,
        pass_code: shareInfo.value?.pass_code_token ? undefined : password.value,
        limit: '30',
        page_token: shareInfo.value?.next_page_token
      }
  }) as Promise<AxiosResponse<ShareInfo>>)
    .then((res) => {
      const {files, ...other} = res.data
      const preToken = shareInfo.value?.next_page_token
      shareInfo.value = Object.assign(shareInfo.value || {}, other)
      if(res.data.share_status === 'OK') {
        if(!preToken) {
          fileList.value =  []
        }
          fileList.value = fileList.value.concat(files)
      } else if (!['PASS_CODE_EMPTY', 'PASS_CODE_ERROR', 'DELETED'].includes(res.data.share_status)) {
        window.$message.error(res.data.share_status)
      }
    })
    .finally(() => {
      loading.value = false
    })
}

const scrollHandle = (e:any) =>  {
  if(e.target.offsetHeight + e.target.scrollTop >= e.target.scrollHeight - 30) {
    if(shareInfo.value?.next_page_token && !loading.value) {
      getInfo()
    }
  }
}
const restore = () => {
  const ancestor_ids:any = []
  if(route.query.id) {
    ancestor_ids.push(ancestorId.value)
  }
  http.post('https://api-drive.mypikpak.com/drive/v1/share/restore', {
    share_id: id.value,
    pass_code_token: shareInfo.value?.pass_code_token,
    ancestor_ids: ancestor_ids,
    file_ids: checkedRowKeys.value || undefined,
    folder_type: "DOWNLOAD"
  })
    .then(res => {
      window.$message.success('转存成功，可能需要等待一段时间')
      checkedRowKeys.value = []
    })
    
}
watch(route, (oldValue, newValue) => {
  password.value = String(route.params.password) || ''
  checkedRowKeys.value = []
  if(shareInfo.value) {
    shareInfo.value.next_page_token = ''
    shareInfo.value.files = []
  }
  getInfo()
})
const goHome = () => {
  window.location.href = './'
}
const postShare = () => [
  http.post('https://api-drive.mypikpak.com/drive/v1/share', {
      "share_to":"copy",
      "title":"云盘资源分享",
      "restore_limit":"-1",
      "expiration_days":"-1",
      "withCaptcha":true,
      "withCredentials":true,
      file_ids: ['VMqQ3U0hADAqJ0hiTMAfWVS1o1','VMqQ3U0WADAqJ0hiTMAfWVRyo1', 'VMqQ3U0KADAqJ0hiTMAfWVRuo1']
    })
      .then(res => {
        console.log(res.data)
      })
]
onMounted(() => {
  password.value = String(route.params.password) || ''
  ancestorId.value = ''
  getInfo()
  // postShare()
  window.onbeforeunload = function (e) {
    if(!window.$downId || window.$downId.length === 0) {
      return null
    }
    e = e || window.event;

    // 兼容IE8和Firefox 4之前的版本
    if (e) {
      e.returnValue = '还有待下载文件'
    }

    // Chrome, Safari, Firefox 4+, Opera 12+ , IE 9+
    return '还有待下载文件?'
  }
})
</script>

<style scoped>
.share-info {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  background: var(--surface);
}
.table-page {
  width: min(100%, 1120px);
  height: 100vh;
  height: 100dvh;
  background: #fff;
}
.page-heading a { color: inherit; }
.share-details { color: var(--muted); width: 100%; display: flex; gap: 16px; flex-wrap: wrap; }
.share-password { width: min(420px, 100vw - 32px); text-align: center; padding: 24px 0; }
.brand { color: var(--ink); }
.brand img { background: #306eff; border-radius: 10px; padding: 6px; }
form {
  margin-top: 24px;
  padding: clamp(18px, 5vw, 32px);
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
  text-align: left;
}
label { display: block; margin-bottom: 10px; font-weight: 550; }
p { color: #b12342; margin: 10px 0 0; }
</style>
