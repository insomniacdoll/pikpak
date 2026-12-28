<template>
  <component :is="interactive ? 'button' : 'div'" class="file-info" :title="file.name">
    <img v-if="source && !failed" :src="source" alt="" loading="lazy" @error="failed = true">
    <n-icon v-else :class="{ folder: file.kind === 'drive#folder' }">
      <component :is="icon" />
    </n-icon>
    <span>
      <span class="file-title">{{ file.name }}</span>
      <small v-if="showSize && Number(file.size) > 0">{{ byteConvert(Number(file.size)) }}</small>
    </span>
  </component>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { NIcon } from 'naive-ui'
import { Folder, Movie, Photo, FileText, Music } from '@vicons/tabler'
import { byteConvert } from '../utils'

const props = defineProps<{ file: Record<string, any>, interactive?: boolean, showSize?: boolean }>()
const failed = ref(false)
const source = computed(() => props.file.thumbnail_link || props.file.icon_link)
watch(source, () => { failed.value = false })
const icon = computed(() => {
  if (props.file.kind === 'drive#folder') return Folder
  switch (props.file.mime_type?.split('/')[0]) {
    case 'video': return Movie
    case 'image': return Photo
    case 'audio': return Music
    default: return FileText
  }
})
</script>

<style scoped>
.file-info {
  display: flex;
  align-items: center;
  width: 100%;
  text-align: left;
  gap: 12px;
  min-height: 38px;
}
.file-info img, .file-info .n-icon {
  flex: none;
  width: 28px;
  height: 28px;
  object-fit: contain;
  border-radius: 5px;
  font-size: 26px;
  color: #617697;
}
.file-info .folder { color: #306eff; }
.file-info > span { min-width: 0; }
.file-title { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
button.file-info:hover { color: var(--blue); }
small { display: block; color: var(--muted); font-size: 12px; }
@media (max-width: 600px) {
  .file-info { gap: 8px; }
  .file-info img, .file-info .n-icon { width: 23px; height: 23px; font-size: 22px; }
}
</style>
