<template>
  <main class="upload-page">
    <n-upload ref="uploadRef" :show-retry-button="false" @remove="moveFile" multiple :show-file-list="false" v-model:file-list="fileListRef" :default-upload="false" @change="changeFile">
        <n-upload-dragger class="drop-zone">
          <n-upload-file-list style="text-align: left" v-if="fileListRef?.length" @click.stop="(e:Event) => e.preventDefault()"></n-upload-file-list>
          <div v-else class="upload-help">
            <n-icon size="48"><cloud-upload /></n-icon>
            <h1>点击或拖动文件到这里上传</h1>
            <p>在链接末尾添加文件夹 ID 可指定上传目录，例如 /t/12154sds。</p>
            <p>请勿上传银行卡号、密码、信用卡安全码等敏感信息。</p>
            <p>请确认浏览器允许跨域请求。</p>
          </div>
        </n-upload-dragger>
    </n-upload>
  </main>
</template>

<script lang="ts" setup>
  import Gcid from '../utils/gcid.worker?worker'
  import type { calculateGcid } from '../utils/gcid.worker'
  import type OSSClient from 'ali-oss'
  import * as Comlink from 'comlink'
  import { NUpload, UploadFileInfo, NUploadDragger, NUploadFileList, NIcon } from 'naive-ui'
  import { ref } from 'vue'
  import http from '../utils/axios'
  import { useRoute } from 'vue-router'
  import { CloudUpload } from '@vicons/tabler'

  const uploadRef = ref()
  const route = useRoute()
  const fileListRef = ref<UploadFileInfo[]>()
  const max = ref(5)
  const maxRetries = 3
  const uploadig = ref(0)
  const fileUpload = ref<{
    [key:string]: {
      oss?: Pick<OSSClient, 'cancel'>,
      hash?: string,
      retry?: number
    }
  }>({})
  const changeFile = async ({fileList}:{fileList:UploadFileInfo[]}) => {
    fileListRef.value = fileList
    const maxLengt = fileList.length > max.value ? max.value : fileList.length
    for(let i= uploadig.value; i< maxLengt; i++){
      postFile()
    }
  }
  const postFile = async () => {
    if(uploadig.value >= max.value){
      return false
    }
    let fileInfo:UploadFileInfo | undefined = undefined
    if(fileListRef.value) {
      for(let i in fileListRef.value) {
        if(fileListRef.value[i].status === 'pending') {
          fileInfo = fileListRef.value[i]
          break
        }
      }
    }
    if(!fileInfo) {
      max.value = 1
      if(uploadig.value >= max.value) {
        return false
      }
      if(fileListRef.value) {
        for(let i in fileListRef.value) {
          if(fileListRef.value[i].status === 'error' && (fileUpload.value[fileListRef.value[i].id].retry || 0) < maxRetries) {
            fileUpload.value[fileListRef.value[i].id].retry  = (fileUpload.value[fileListRef.value[i].id].retry || 0) + 1
            fileInfo = fileListRef.value[i]
            break
          }
        }
      }
    }
    
    if(!fileInfo?.file) {
      return false
    }
    fileInfo.status = 'uploading'
    uploadig.value++
    const state = fileUpload.value[fileInfo.id] ??= {}
    if (!state.hash) {
      const worker = new Gcid()
      const gcid = Comlink.wrap<typeof calculateGcid>(worker)
      const name = fileInfo.name
      fileInfo.name = name + '-正在校验文件'
      try {
        state.hash = await gcid(fileInfo.file, Comlink.proxy((ratio: number) => {
          if (fileInfo) fileInfo.percentage = ratio * 100
        }))
      } catch {
        uploadig.value--
        state.retry = maxRetries
        fileInfo.status = 'error'
        window.$message.error('无法校验文件 ' + name)
        postFile()
        return
      } finally {
        worker.terminate()
        fileInfo.name = name
      }
    }
    const gcidItem = state.hash
    if(fileInfo.status !== 'uploading') {
      uploadig.value--
      postFile()
      return false
    }
    try {
      const localStorageKey = 'pikpakUpload-' + gcidItem
      let uplodaInfo:any = window.localStorage.getItem(localStorageKey)
      uplodaInfo = uplodaInfo && JSON.parse(uplodaInfo)
      if(!uplodaInfo?.data?.resumable?.params?.expiration || new Date(uplodaInfo?.data?.resumable?.params?.expiration) < new Date()) {
        uplodaInfo = false
      }
      if(!uplodaInfo) {
        let postData = {
            kind: "drive#file",
            parent_id: route.params.id || undefined,
            name: fileInfo.name,
            size: fileInfo.file?.size,
            hash: gcidItem,
            upload_type: "UPLOAD_TYPE_RESUMABLE",
            objProvider: {
                provider: "UPLOAD_TYPE_UNKNOWN"
            }
        }
        uplodaInfo = await http.post('https://api-drive.mypikpak.com/drive/v1/files', postData)
      }
      const {upload_type, resumable} = uplodaInfo.data
      if(upload_type === 'UPLOAD_TYPE_RESUMABLE') {
        const { default: OSS } = await import('ali-oss')
        if (fileInfo.status !== 'uploading') {
          uploadig.value--
          postFile()
          return
        }
        const oss = new OSS({
            accessKeyId: resumable.params.access_key_id,
            accessKeySecret: resumable.params.access_key_secret,
            bucket: resumable.params.bucket,
            endpoint: resumable.params.endpoint,
            stsToken: resumable.params.security_token,
            cname: true,
            secure: true
          })
          state.oss = oss
          try {
            const ossParams: OSSClient.MultipartUploadOptions = {
              partSize: 1024000,
              parallel: 3,
              timeout:  60000,
              progress: (p:number, checkpoint:object) => {
                if(fileInfo) {
                  if(fileInfo.name.indexOf('-正在上传文件') === -1) {
                     fileInfo.name += '-正在上传文件'
                  }
                  fileInfo.status = 'uploading'
                  fileInfo.percentage = p * 100
                }
                if(checkpoint) {
                  uplodaInfo.data.checkpoint = checkpoint
                  window.localStorage.setItem(localStorageKey, JSON.stringify({ data: uplodaInfo.data }))
                }
              }
            }
            if(uplodaInfo.data.checkpoint) {
              ossParams.checkpoint = uplodaInfo.data.checkpoint
            }
            await oss.multipartUpload(resumable.params.key, fileInfo.file, ossParams)
            fileInfo.status = 'finished'
            fileInfo.percentage = 100
            uploadig.value--
            fileInfo.name = fileInfo.name.replace('-正在上传文件', '')
            window.localStorage.removeItem(localStorageKey)
            postFile()
          } catch {
            uploadig.value--
            fileInfo.name = fileInfo.name.replace('-正在上传文件', '')
            if (fileInfo.status === 'uploading') {
              fileInfo.status = 'error'
              if ((state.retry || 0) < maxRetries) window.$message.error('稍后会重试' + fileInfo.name)
            }
            postFile()
          }
      } else {
        fileInfo.status = 'finished'
        fileInfo.percentage = 100
        uploadig.value--
        window.localStorage.removeItem(localStorageKey)
        postFile()
      }
    } catch {
      uploadig.value--
      state.retry = maxRetries
      fileInfo.status = 'error'
      window.$message.error('无法初始化上传 ' + fileInfo.name)
      postFile()
    }
  }
  const moveFile = ({file}:{file:UploadFileInfo}) => {
    if(file.status === 'uploading' && file.id && uploadig.value && fileUpload.value[file.id]) {
      fileUpload.value[file.id].oss?.cancel()
    }
    if(fileListRef.value) {
      for(let i in fileListRef.value) {
        if(fileListRef.value[i].id === file.id) {
          fileListRef.value[i].status = 'removed'
          break
        }
      }
    }
    
  }
</script>

<style scoped>
.upload-page {
  display: grid;
  place-items: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: var(--gutter);
  box-sizing: border-box;
  background: var(--surface);
}
.upload-page :deep(.n-upload) { width: min(640px, 100%); min-width: 0; }
.upload-page :deep(.n-upload-trigger) { width: 100%; }
.upload-page .drop-zone { padding: clamp(20px, 6vw, 56px); background: white; border-radius: 16px; }
.upload-help { display: grid; justify-items: center; gap: 14px; overflow-wrap: anywhere; }
.upload-help .n-icon { color: var(--blue); }
p { margin: 0; color: var(--muted); }
</style>
