<template>
  <n-modal :show="show" :mask-closable="maskClosable" @update:show="close" @after-leave="restoreFocus">
    <n-card :class="{ 'media-modal': media }" role="dialog" aria-modal="true" :aria-label="title"
      @keydown.esc.stop="close" @keydown.tab="cycleFocus">
      <template #header><slot name="header">{{ title }}</slot></template>
      <template #header-extra>
        <button ref="closeButton" type="button" class="icon-button" aria-label="关闭" @click="close">
          <n-icon><x /></n-icon>
        </button>
      </template>
      <slot />
      <template #action v-if="$slots.action"><slot name="action" /></template>
    </n-card>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { NCard, NModal, NIcon } from 'naive-ui'
import { X } from '@vicons/tabler'

const props = withDefaults(defineProps<{ show: boolean, title: string, maskClosable?: boolean, media?: boolean }>(), {
  maskClosable: true
})
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>()
const closeButton = ref<HTMLButtonElement>()
let previous: HTMLElement | null

watch(closeButton, button => {
  if (button) {
    previous = document.activeElement as HTMLElement
    button.focus({ preventScroll: true })
  }
})
function close() {
  emit('update:show', false)
}
function restoreFocus() {
  previous?.focus({ preventScroll: true })
}
function cycleFocus(event: KeyboardEvent) {
  const items = (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(
    'button:enabled, input:enabled, textarea:enabled, a[href], [tabindex="0"], iframe'
  )
  const visible = Array.from(items).filter(item => item.tabIndex >= 0 && item.getClientRects().length)
  const first = visible[0]
  const last = visible[visible.length - 1]
  if (document.activeElement === (event.shiftKey ? first : last)) {
    event.preventDefault()
    const target = event.shiftKey ? last : first
    target?.focus()
  }
}
</script>
