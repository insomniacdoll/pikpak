<template>
  <div class="list-page settings">
    <header class="page-heading">
      <h1>设置</h1>
      <router-link v-if="!signedIn" to="/login">返回登录</router-link>
    </header>
    <details open>
      <summary>代理设置</summary>
      <div class="settings-body">
        <p>代理会接收密码和登录令牌。请只填写自己管理的 HTTPS Worker 地址。</p>
        <n-input type="textarea" v-model:value="proxyData" :rows="3" :input-props="{ 'aria-label': '代理地址' }"
          placeholder="每行一个地址，多个地址随机使用。留空则不使用代理。" />
        <div class="control-row">
          <n-button type="primary" @click="proxyPost">保存设置</n-button>
          <n-button @click="proxyReset">恢复默认</n-button>
        </div>
      </div>
    </details>
    <details v-if="signedIn">
      <summary>自动登录设置</summary>
      <div class="settings-body">
        <div class="control-row">
          <n-switch v-model:value="loginSwitch" aria-label="在此设备记住登录" />
          在此设备记住登录
        </div>
        <p>开启后，浏览器会保存登录令牌。请勿在公共设备上开启。</p>
        <n-button type="primary" @click="loginPost">保存</n-button>
      </div>
    </details>
    <details :open="signedIn">
      <summary>绑定 Telegram</summary>
      <div class="settings-body">
        <n-input v-model:value="telegramUrl" placeholder="粘贴 Telegram 绑定链接" :input-props="{ 'aria-label': 'Telegram 绑定链接' }" />
        <div class="control-row">
          <n-button :disabled="!telegramUrl" type="primary" @click="goTelegram">绑定 Telegram</n-button>
          <a href="https://t.me/PikPak_Bot" target="_blank">Telegram 机器人</a>
          <a href="https://www.tjsky.net/?p=220#Telegram" target="_blank">绑定帮助</a>
        </div>
      </div>
    </details>
    <details :open="signedIn">
      <summary>aria2 设置</summary>
      <div class="settings-body">
        <div class="fields">
          <div>
            <label for="aria-host">aria2 地址</label>
            <n-input v-model:value="aria2Data.host" :input-props="{ id: 'aria-host' }" placeholder="http://localhost:6800/jsonrpc" />
          </div>
          <div>
            <label for="aria-token">aria2 令牌</label>
            <n-input v-model:value="aria2Data.token" :input-props="{ id: 'aria-token' }" type="password"
              show-password-on="mousedown" placeholder="输入令牌" />
          </div>
        </div>
        <div class="control-row">
          <n-switch v-model:value="aria2Data.dir" aria-label="保留文件夹结构" />
          {{ aria2Data.dir ? '保留文件夹结构' : '仅保存文件' }}
        </div>
        <n-alert title="请按图示设置混合模式" type="info" v-if="aria2Data.host && aria2Data.host.indexOf('https://') === -1 && aria2Data.host.indexOf('http://localhost') == -1 && aria2Data.host.indexOf('http://127.0.0.1') === -1">
          <img src="../assets/aria2-tip-1.png" alt="从地址栏打开网站设置">
          <img src="../assets/aria2-tip-2.png" alt="网站设置中的不安全内容选项">
        </n-alert>
        <div class="control-row">
          <n-button type="primary" @click="testAria2">测试并保存</n-button>
          <a href="https://www.tjsky.net/?p=220#arai2" target="_blank">设置帮助</a>
        </div>
      </div>
    </details>
    <details open>
      <summary>关于</summary>
      <div class="settings-body">
        <div class="control-row">
          <a href="https://mypikpak.com/" target="_blank">官方网站</a>
          <a href="https://t.me/pikpak_userservice" target="_blank">官方交流群</a>
          <a href="https://github.com/mumuchenchen/pikpak" target="_blank">开源仓库</a>
          <a href="https://www.tjsky.net/?p=201" target="_blank">部署教程</a>
          <a href="https://t.me/mumuchenchen" target="_blank">问题反馈</a>
        </div>
      </div>
    </details>
    <details>
      <summary>功能列表</summary>
      <ul><li v-for="line in logs" :key="line">{{ line }}</li></ul>
    </details>
  </div>
</template>

<script setup lang="ts">
import { ref } from '@vue/reactivity';
import { onMounted } from '@vue/runtime-core';
import http from '../utils/axios'
import { NButton, NInput, NSwitch, NAlert } from 'naive-ui'
import { getProxies, normalizeProxy } from '../config'
import { getSession, isRemembered, saveSession } from '../utils/session'
const logs = ref([
  '手机注册登陆',
  '添加推广下载',
  '绑定Telegram',
  '直接分享功能（下线）',
  '修改传输自动请求方式',
  '传输只显示保存中',
  '自定义菜单',
  '资源库分页，分享秒传支持文件及',
  '....'
])
const aria2Data = ref({
  host: '',
  token: '',
  dir: true
})
const testAria2 = () => {
  let postData:any = {
      id:'',
      jsonrpc:'2.0',
      method:'aria2.getGlobalStat',
      params:[]
  }
  if(aria2Data.value.token) {
    postData.params.splice(0, 0, 'token:' + aria2Data.value.token)
  }
  fetch(aria2Data.value.host, {
      method: 'POST',
      body: JSON.stringify(postData),
      headers: new Headers({
      'Content-Type': 'application/json'
    })
  })
    .then(response => response.json())
    .then(res => {
      if(res.error && res.error.message) {
        window.$message.error(res.error.message)
      } else if(res.result) {
        window.localStorage.setItem('pikpakAria2', JSON.stringify(aria2Data.value))
        window.$message.success('保存成功')
      }
    })
    .catch(error => console.error('Error:', error))
}
const signedIn = !!getSession()
const loginSwitch = ref(isRemembered())
const loginPost = () => {
  const session = getSession()
  if (!session) return window.$message.error('请先登录')
  saveSession(session, loginSwitch.value)
  window.$message.success('保存成功')
}
const proxyData = ref(getProxies().join('\n'))
const proxyPost = () => {
  try {
    const values = proxyData.value.split('\n').map(item => item.trim()).filter(Boolean).map(normalizeProxy)
    localStorage.setItem('proxy', JSON.stringify(values))
    localStorage.setItem('isSettingProxy', 'true')
    proxyData.value = values.join('\n')
    window.$message.success('代理设置已保存')
  } catch {
    window.$message.error('请填写有效的 HTTPS Worker 地址')
  }
}
const proxyReset = () => {
  localStorage.removeItem('proxy')
  localStorage.removeItem('isSettingProxy')
  proxyData.value = getProxies().join('\n')
  window.$message.success('已恢复默认代理')
}
onMounted(() => {
  let aria2 = JSON.parse(window.localStorage.getItem('pikpakAria2') || '{}')
  if(aria2.dir === undefined) {
    aria2.dir = true
  }
  if(aria2.host) {
    aria2Data.value = aria2
  }
})
const telegramUrl = ref()
const goTelegram = () => {
  const login = getSession()
  if (!login) {
    window.$message.error('请先登陆')
    return false
  }
  
  let matchArray = telegramUrl.value &&  decodeURIComponent(telegramUrl.value).match(/(^|&)token=([^&]*)(&|$)/)
  if(!matchArray || !matchArray.length || matchArray.length != 4) {
    window.$message.error('请输入正确链接')
    return false
  }
  http.post('https://api-drive.mypikpak.com/user/v1/bind', {
      accessToken: login.access_token,
      thirdType: "TG",
      thirdToken: matchArray[2]
    })
    .then((res:any) => {
      telegramUrl.value = ''
      if(res.data.bound) {
        window.$message.success('绑定成功')
      } else {
        window.$message.error('绑定失败')
      }
    })
}
</script>

<style scoped>
.settings { max-width: 900px; }
.page-heading { margin-bottom: 20px; }
details { border-top: 1px solid var(--line); padding-block: 6px; }
summary { cursor: pointer; font-weight: 600; font-size: 17px; padding: 12px 0; color: var(--ink); }
summary::marker { color: var(--muted); font-size: .75em; }
.settings-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: start;
  gap: var(--group-gap);
  padding: 4px 0 18px;
}
.settings-body > * { max-width: 100%; }
.fields { display: grid; width: 100%; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: var(--group-gap); }
.fields label { display: block; margin-bottom: 8px; }
p { color: var(--muted); margin: 0; }
img { display: block; max-width: 100%; margin-top: 14px; }
a { display: inline-flex; align-items: center; min-height: 36px; }
.control-row { column-gap: 16px; }
@media (max-width: 640px) {
  .fields { grid-template-columns: minmax(0, 1fr); }
}
</style>
