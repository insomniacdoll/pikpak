<template>
  <div class="list-page table-page">
    <header class="page-heading"><h1>回收站</h1></header>
    <div v-if="checkedRowKeys.length" class="selection-bar" role="group" aria-label="批量操作">
      <span>已选 {{ checkedRowKeys.length }} 项</span>
      <button class="icon-button" aria-label="还原所选" title="还原所选" @click="unTransh(checkedRowKeys)">
        <n-icon><corner-up-left-double /></n-icon>
      </button>
      <button class="icon-button danger" aria-label="删除所选" title="删除所选" @click="deleteTransh(checkedRowKeys)">
        <n-icon><trash /></n-icon>
      </button>
    </div>
    <div class="table-scroll" @scroll="scrollHandle">
      <n-data-table v-model:checked-row-keys="checkedRowKeys" :row-key="row => row.id" :data="filesList"
        size="small" :columns="columns" :bordered="false" table-layout="fixed">
        <template #empty>{{ loading ? '正在加载文件…' : '回收站为空' }}</template>
      </n-data-table>
      <div class="loading" v-if="loading && filesList?.length"><n-spin size="small" />加载中</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, h, computed, onMounted } from 'vue'
import http, { handleApiFailure } from '../utils/axios'
import { DataTableColumns, NDataTable, NTime, NButton, NPopconfirm, NIcon, NSpin } from 'naive-ui'
import { byteConvert } from '../utils'
import { Trash, CornerUpLeftDouble } from '@vicons/tabler'
import FileName from '../components/FileName.vue'
import { useMediaQuery } from '../utils/useMediaQuery'

  const filesList = ref()
  const checkedRowKeys = ref([])
  const compact = useMediaQuery('(max-width: 640px)')
  const columns = computed<DataTableColumns>(() => {
    const result: DataTableColumns = [
      { type: 'selection' },
      {
        title: '名称', key: 'name', sorter: 'default',
        render: row => h(FileName, { file: row, showSize: compact.value })
      }
    ]
    if (!compact.value) result.push(
      {
        title: '删除时间', key: 'modified_time', sorter: 'default', className: 'modified_time',
        width: 136, align: 'right',
        render: row => row.created_time ? h(NTime, { time: new Date(String(row.created_time)), format: 'MM-dd HH:mm' }) : '—'
      },
      {
        title: '大小', key: 'size', sorter: 'default', className: 'size', width: 104, align: 'right',
        render: row => Number(row.size) > 0 ? byteConvert(Number(row.size)) : '—'
      }
    )
    result.push({
      title: '操作', key: 'action', width: 102, align: 'right',
      render: row => h('div', { class: 'row-actions' }, [
        h(NButton, { text: true, type: 'primary', onClick: () => unTransh(String(row.id)) }, { default: () => '还原' }),
        h(NPopconfirm, {
          placement: 'top-end', onPositiveClick: () => deleteTransh(String(row.id))
        }, {
          trigger: () => h(NButton, { text: true, type: 'error' }, { default: () => '删除' }),
          default: () => '确定删除文件吗？'
        })
      ])
    })
    return result
  })
  const loading = ref(false)
  const pageToken = ref()
  const getFileList = () => {
    loading.value = true
    http.get('https://api-drive.mypikpak.com/drive/v1/files', {
      params: {
        parent_id: '*',
        thumbnail_size: 'SIZE_LARGE',
        with_audit: true,
        page_token: pageToken.value || undefined,
        filters: JSON.stringify({
          phase: { eq: 'PHASE_TYPE_COMPLETE' },
          trashed: { eq: true }
        })
      }
    })
      .then((res:any) => {
        const {data} = res
        if(!pageToken.value) {
          filesList.value = []
        }
        filesList.value = filesList.value.concat(data.files)
        pageToken.value = data.next_page_token
      })
      .catch(handleApiFailure)
      .finally(() => {
        loading.value = false
      })
  }
  const deleteTransh = (id:string | string[]) => {
    http.post('https://api-drive.mypikpak.com/drive/v1/files:batchDelete', {
      ids: typeof id === 'string' ? [id] : id
    })
      .then(() => {
        window.$message.success('删除成功')
        getFileList()
      })
  }
  const unTransh = (id: string | string[]) => {
    http.post('https://api-drive.mypikpak.com/drive/v1/files:batchUntrash', {
      ids: typeof id === 'string' ? [id] : id
    })
      .then(() => {
        getFileList()
      })
  }
  
  const scrollHandle = (e:any) =>  {
    if(e.target.clientHeight + e.target.scrollTop >= e.target.scrollHeight - 30) {
      if(pageToken.value && !loading.value) {
        getFileList()
      }
    }
  }
  onMounted(getFileList)
</script>

<style scoped>
.table-scroll :deep(.row-actions button) { min-width: 42px; min-height: 40px; }
</style>
