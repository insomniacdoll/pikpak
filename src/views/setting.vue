<template>
  <div class="list-page">
    <router-link v-if="!signedIn" to="/login" style="color: #306eff">返回登录</router-link>
    <n-collapse :default-expanded-names="['-1', '0', '2', '3']">
      <n-collapse-item name="-1" >
        <template #header>
          绑定telegram   <a @click.stop="" href="https://www.tjsky.net/?p=220#Telegram" target="_blank"> <n-icon style="vertical-align: middle;" size="20" color="#d03050"><zoom-question></zoom-question></n-icon> </a>
        </template>
        <n-input v-model:value="telegramUrl" placeholder="复制telegram绑定链接到这"></n-input>
        <p></p>
        <n-button :disabled="!telegramUrl" type="primary" @click="goTelegram">Telegram绑定</n-button>
        <a href="https://t.me/PikPak_Bot" target="_blank">Telegram机器人地址</a>
      </n-collapse-item>
      <n-collapse-item name="0" title="aria2设置">
        <template #header>aria2设置   <a @click.stop="" href="https://www.tjsky.net/?p=220#arai2" target="_blank"> <n-icon style="vertical-align: middle;" size="20" color="#d03050"><zoom-question></zoom-question></n-icon> </a></template>
        <n-form label-width="100px" label-align="left" label-placement="left">
          <n-form-item label="aria2链接：">
            <n-input v-model:value="aria2Data.host" placeholder="例如http://localhost:6800/jsonrpc"></n-input>
          </n-form-item>
          <n-form-item label="aria2Token：">
            <n-input v-model:value="aria2Data.token" type="password" show-password-on="mousedown"></n-input>
          </n-form-item>
          <n-form-item label="文件夹设置：">
            <n-switch v-model:value="aria2Data.dir" >
              <template #checked>选择文件夹时保存文件夹结构</template>
              <template #unchecked>选择文件夹时仅保存文件</template>
            </n-switch>
          </n-form-item>
          <n-alert title="由于浏览器限制，请按下图设置开始混合模式" type="info"  v-if="aria2Data.host && aria2Data.host.indexOf('https://') === -1 && aria2Data.host.indexOf('http://localhost') == -1 && aria2Data.host.indexOf('http://127.0.0.1') === -1">
            <img src="../assets/aria2-tip-1.png" alt=""> 
            <br />
            <br />
            <img src="../assets/aria2-tip-2.png" alt="">
          </n-alert>
          <n-form-item>
            <n-button type="primary" @click="testAria2">测试并保存</n-button>
          </n-form-item>
        </n-form>
      </n-collapse-item>
      <n-collapse-item v-if="signedIn" name="1" title="自动登录设置">
        <n-switch v-model:value="loginSwitch" /> 在此设备记住登录
        <p>开启后，浏览器会保存登录令牌。请勿在公共设备上开启。</p>
        <n-button type="primary" @click="loginPost">保存</n-button>
      </n-collapse-item>
      <n-collapse-item name="3" title="代理设置">
        <p>代理会接收密码和登录令牌。请只填写自己管理的 HTTPS Worker 地址。</p>
        <n-input type="textarea" v-model:value="proxyData" rows="4" placeholder="支持多个随机，一行一个，为空则不代理"></n-input>
        <p></p>
        <n-button type="primary" @click="proxyPost">保存设置</n-button>
        <n-button text @click="proxyReset">恢复默认</n-button>
      </n-collapse-item>
      <n-collapse-item title="关于" name="2">
        <n-space>
          <a href="https://mypikpak.com/" target="_blank" class="n-button">官方网站</a>
          <a href="https://t.me/pikpak_userservice" target="_blank" class="n-button">官方交流群</a>
          <a href="https://github.com/mumuchenchen/pikpak" target="_blank" class="n-button">开源仓库</a>
          <a href="https://www.tjsky.net/?p=201" target="_blank" class="n-button">部署教程</a>
          <a href="https://t.me/mumuchenchen" target="_blank">问题反馈</a>
        </n-space>
        <br />
      </n-collapse-item>
      <n-collapse-item title="功能列表" name="4">
        <n-log :lines="logs"></n-log>
      </n-collapse-item>
    </n-collapse>
  </div>
</template>

<script setup lang="ts">
import { ref } from '@vue/reactivity';
import { onMounted } from '@vue/runtime-core';
import http from '../utils/axios'
import { NForm, NFormItem, NButton, NInput, NCollapse, NCollapseItem, NSpace, NSwitch, NAlert, NLog, NIcon } from 'naive-ui'
import { ZoomQuestion } from '@vicons/tabler'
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

<style>
.list-page {
  padding: 40px;
}

@media(max-width: 968px) {
  .list-page {
    padding: 10px;
  }
}
</style>