<template>
  <div class="list-page table-page">
    <header class="page-heading">
      <h1>资源库</h1>
      <div class="control-row credits">
        <a href="https://t.me/shabitt" target="_blank">感谢 @shabitt</a>
        <a href="https://shimily.notion.site/shimily/f90e8e28b55e423185f44c89c53c573c?v=b69a268a91c946ce9238f947100070a4" target="_blank">查看原库</a>
      </div>
    </header>
    <n-alert v-if="!uploadFolder?.id" title="请先设置默认上传目录" type="info">
      在文件列表中打开文件夹的「更多操作」，选择「设为默认目录」。
      <a href="https://www.tjsky.net/?p=220#i-4" target="_blank">查看帮助</a>
    </n-alert>
    <n-alert v-else type="success" class="upload-folder">默认目录为 {{ uploadFolder.name }}</n-alert>
    <div class="table-scroll" @scroll="scrollHandle">
      <n-data-table :bordered="false" table-layout="fixed" size="small" :data="list" :columns="columns" />
      <div class="loading" v-if="loading"><n-spin size="small" />加载中</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, h, onMounted } from 'vue'
import { DataTableColumns, NDataTable, NButton, NTime, NAlert, NSpin } from 'naive-ui'
import http, { notionHttp, errorMessage } from '../utils/axios'
import { useMediaQuery } from '../utils/useMediaQuery'

const compact = useMediaQuery('(max-width: 720px)')
const list = ref<any[]>([])
function field(item: any) {
  if (!item) return '—'
  switch (item.type) {
    case 'rich_text':
    case 'title':
      return item[item.type].map((part: any) => part.plain_text).join('') || '—'
    case 'select':
      return item.select?.name || '—'
    case 'created_time':
      return h(NTime, { time: new Date(item.created_time), format: 'MM-dd HH:mm' })
    default:
      return '—'
  }
}

const columns = computed<DataTableColumns>(() => {
  const keys = Object.keys(list.value[0]?.properties || {}).filter(k => !['发布人', '发布日期', '分类', '标签'].includes(k))
  const primary = keys.includes('名称') ? '名称' : keys[0]
  const others = keys.filter(key => key !== primary)
  const result: DataTableColumns = []
  if (compact.value || keys.length > 5) {
    result.push({
      title: primary || '名称', key: primary || 'name',
      render: (row: any) => h('details', { class: 'resource-details' }, [
        h('summary', [field(row.properties[primary])]),
        ...others.map(key => h('div', [h('strong', key), field(row.properties[key])]))
      ])
    })
  } else {
    for (const key of keys) {
      result.push({
        title: key, key, width: key === '大小' ? 96 : undefined,
        ellipsis: { tooltip: { placement: 'bottom' } },
        render: (row: any) => field(row.properties[key])
      })
    }
  }
  result.push({
    title: '操作', key: 'action', width: 66, align: 'right',
    render: (row: any) => h(NButton, {
      text: true, type: 'primary', class: 'save-resource',
      disabled: !row.properties['链接']?.rich_text?.[0]?.plain_text,
      onClick: () => addUrl(row.properties['链接'].rich_text[0].plain_text)
    }, { default: () => '保存' })
  })
  return result
})
const loading = ref(false)
const nextCursor = ref()
const getList = () => {
  loading.value = true
  notionHttp.post('https://api.notion.com/v1/databases/f90e8e28b55e423185f44c89c53c573c/query', {
    start_cursor: nextCursor.value || undefined,
    page_size: 50
  })
  .then((res:any) => {
    loading.value = false
    if(!nextCursor.value) {
      list.value = []
    }
    list.value = list.value.concat(res.data.results)
    nextCursor.value = res.data.has_more && res.data.next_cursor
  })
  .catch(error => {
    loading.value = false
    window.$message.error(errorMessage(error))
  })
}
const uploadFolder = ref()
const getUploadFolder = () => {
  return JSON.parse(window.localStorage.getItem('pikpakUploadFolder') || '{}')
}
const addUrl = (url:string) => {
  let postData = {}
  if(!getUploadFolder().id) {
    window.$message.error('请先设置默认上传目录')
    return false
  }
  if(url.indexOf('PikPak://') === 0) {
    const urlData = url.substring(9).split('|')
    postData = {
        kind: "drive#file",
        parent_id: getUploadFolder().id,
        name: urlData[0],
        size: urlData[1],
        hash: urlData[2],
        upload_type: "UPLOAD_TYPE_RESUMABLE",
        objProvider: {
            provider: "UPLOAD_TYPE_UNKNOWN"
        }
    }
  } else {
    postData = {
      kind: "drive#file",
      name: "",
      // parent_id: route.params.id || '',
      upload_type: "UPLOAD_TYPE_URL",
      url: {
        url: url
      },
      params: {"from":"file"},
      folder_type: "DOWNLOAD"
    }
  }
  http.post('https://api-drive.mypikpak.com/drive/v1/files', postData)
    .then((res:any) => {
      if(res.data.upload_type === 'UPLOAD_TYPE_UNKNOWN' || url.indexOf('PikPak://') === -1) {
        window.$message.success('添加成功')
      }
    })
}

const scrollHandle = (e:any) =>  {
  if(e.target.clientHeight + e.target.scrollTop >= e.target.scrollHeight - 30) {
    if(nextCursor.value && !loading.value) {
      getList()
    }
  }
}
onMounted(() => {
  uploadFolder.value = getUploadFolder()
  nextCursor.value = ''
  getList()
})
</script>

<style scoped>
.credits { font-size: 13px; gap: 16px; }
.credits a { color: var(--muted); display: inline-flex; align-items: center; min-height: 36px; }
.upload-folder, :deep(.resource-details) { overflow-wrap: anywhere; }
:deep(.resource-details summary) { padding: 8px 0; cursor: pointer; }
:deep(.resource-details div) { margin-block: 8px; color: var(--muted); }
:deep(.resource-details strong) { display: block; }
:deep(.save-resource) { min-width: 42px; min-height: 40px; }
</style>
