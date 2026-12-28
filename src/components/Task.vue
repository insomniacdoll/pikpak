<template>
  <div class="task-dock" @keydown.esc="hide = true">
    <button class="status-bar" :aria-expanded="!hide" @click="hide = !hide">
      <n-icon><cloud-download /></n-icon>
      {{ filesList?.length ? filesList.length + ' 项保存中' : '保存任务' }}
      <n-spin size="small" v-if="loading" />
      <n-icon class="chevron"><chevron-up /></n-icon>
    </button>
    <div class="task-list" v-if="!hide" @scroll="scrollHandle">
      <div v-if="!filesList?.length" class="loading">{{ loading ? '加载中…' : '暂无保存任务' }}</div>
      <div v-for="(item, key) in filesList" :key="item.id" class="task">
        <img v-if="item.icon_link" :src="item.icon_link" alt="">
        <n-icon v-else size="24"><file /></n-icon>
        <div class="task-info">
          <div class="task-name" :title="item.file_name">{{ item.file_name }}</div>
          <small>{{ byteConvert(item.file_size) }} · {{ item.message }}</small>
          <n-progress type="line" :percentage="item.progress" :height="5" />
        </div>
        <n-popconfirm @positive-click="deleteTask(key)" placement="top-end">
          <template #trigger>
            <button class="icon-button" aria-label="删除任务"><n-icon><x /></n-icon></button>
          </template>
          确定删除？
        </n-popconfirm>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import http, { handleApiFailure } from '../utils/axios'
import { NProgress, NIcon, NPopconfirm, NSpin } from 'naive-ui'
import { byteConvert } from '../utils'
import { X, CloudDownload, ChevronUp, File } from '@vicons/tabler'
  interface Task {
    id: string
    file_name: string
    file_size: number
    icon_link?: string
    message: string
    progress: number
  }
  const filesList = ref<Task[]>([])
  const loading = ref(false)
  const hasTask = ref(0)
  const timeOut = ref()
  const hide = ref(true)
  const pageToken = ref()
  const getTask = () => {
    loading.value = true
    http.get('https://api-drive.mypikpak.com/drive/v1/tasks', {
      params: {
        type: 'offline',
        filters: JSON.stringify({ phase: { eq: 'PHASE_TYPE_RUNNING' } }),
        page_token: pageToken.value || undefined,
        thumbnail_size: 'SIZE_LARGE',
        with: 'reference_resource'
      }
    })
      .then((res:any) => {
        const {tasks, next_page_token} = res.data
        timeOut.value && clearTimeout(timeOut.value)
        if(!pageToken.value) {
          filesList.value = []
        }
        filesList.value = filesList.value.concat(tasks)
        pageToken.value = next_page_token
        if(filesList.value.length && !hide.value) {
          timeOut.value = setTimeout(() => {
            getTask()
          }, 30000)
        }
      })
      .catch(handleApiFailure)
      .finally(() => { loading.value = false })
  }
  const deleteTask = (key:number) => {
    http.delete('https://api-drive.mypikpak.com/drive/v1/tasks', {
      params: {
        task_ids: filesList.value[key].id,
        _t: new Date().getTime()
      }
    })
      .then(() => {
        if(filesList.value[key].progress < 100) {
          hasTask.value--
        }
        filesList.value.splice(key, 1)
      })
  }
  const scrollHandle = (e:any) =>  {
    if(e.target.clientHeight + e.target.scrollTop >= e.target.scrollHeight - 30) {
      if(pageToken.value && !loading.value) {
        getTask()
      }
    }
  }
  watch(hide, () => {
    if(hide.value && timeOut.value) {
      clearTimeout(timeOut.value)
    } else {
      getTask()
    }
  })
  onMounted(getTask)
  onUnmounted(() => {
    timeOut.value && clearTimeout(timeOut.value)
  })
  defineExpose({
    getTask
  })
</script>

<style scoped>
.task-dock { position: relative; align-self: flex-end; }
.status-bar, .task { display: flex; gap: 10px; align-items: center; }
button.status-bar {
  min-height: 42px;
  padding: 0 14px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
}
button.status-bar:hover, button.status-bar[aria-expanded="true"] { color: var(--blue); background: var(--tint); }
.status-bar .n-icon { font-size: 20px; }
.chevron { margin-left: auto; transition: transform .2s; }
[aria-expanded="true"] .chevron { transform: rotate(180deg); }
.task-list {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  z-index: 5;
  width: min(380px, 100vw - 2 * var(--gutter));
  box-sizing: border-box;
  max-height: min(400px, 55vh);
  overflow: auto;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: 0 6px 26px #172e551f;
}
.task { padding: 12px 8px 12px 16px; }
.task + .task { border-top: 1px solid var(--line); }
.task-info { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.task-name { text-overflow: ellipsis; overflow: hidden; white-space: nowrap; }
.task img { width: 28px; height: 28px; object-fit: contain; }
.task small { color: var(--muted); }
@media (max-width: 600px) {
  .task-dock { align-self: stretch; }
  .status-bar { width: 100%; }
}
</style>
