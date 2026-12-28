<template>
  <auth-frame title="邮箱登录">
    <template #switch>
      <router-link to="/sms"><n-icon><device-mobile /></n-icon>手机登录</router-link>
    </template>
    <form class="login-form" @submit.prevent="loginPost">
      <label for="email">邮箱</label>
      <n-input v-model:value="loginData.username" placeholder="请输入邮箱"
        :input-props="{ id: 'email', autocomplete: 'username', inputmode: 'email' }" />
      <label for="password">密码</label>
      <n-input v-model:value="loginData.password" placeholder="请输入密码" type="password"
        show-password-on="mousedown" :input-props="{ id: 'password', autocomplete: 'current-password' }" />
      <div class="login-options">
        <n-checkbox v-model:checked="remember">记住登录</n-checkbox>
        <a target="_blank" href="https://i.mypikpak.com/v1/file/center/account/v1/password/?type=forget_password&locale=zh-cn">忘记密码</a>
      </div>
      <n-button type="primary" attr-type="submit" class="block" :loading="loading">登录</n-button>
    </form>
    <template #extra>
      <button type="button" @click="getApk"><n-icon><download /></n-icon>下载注册得 5 天 VIP</button>
    </template>
    <CaptchaDialog ref="captcha" />
  </auth-frame>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { NInput, NButton, useMessage, NCheckbox, NIcon } from 'naive-ui'
import { useRoute, useRouter } from 'vue-router'
import { DeviceMobile, Download } from '@vicons/tabler'
import AuthFrame from '../components/AuthFrame.vue'
import CaptchaDialog from '../components/CaptchaDialog.vue'
import http, { authPost, errorMessage } from '../utils/axios'
import { saveSession } from '../utils/session'
import { inviteCode } from '../config'

const loginData = ref({ username: '', password: '' })
const route = useRoute()
const router = useRouter()
const loading = ref(false)
const remember = ref(false)
const message = useMessage()
const captcha = ref()

async function loginPost() {
  if (loading.value) return
  const username = loginData.value.username.trim()
  const password = loginData.value.password
  if (!username || !password) return message.error('请输入邮箱和密码')
  loading.value = true
  try {
    const captcha_token = await captcha.value.verify('signin', username)
    const data = await authPost('auth/signin', { username, password, captcha_token })
    saveSession(data, remember.value)
    loginData.value.password = ''
    message.success('登录成功')
    const redirect = route.query.redirect
    await router.replace(typeof redirect === 'string' && /^\/(?!\/)/.test(redirect) ? redirect : '/')
  } catch (error) {
    message.error(errorMessage(error))
  } finally {
    loading.value = false
  }
}

const getApk = () => {
  http.get('https://api-drive.mypikpak.com/package/v1/apk/url/' + encodeURIComponent(inviteCode))
    .then((res:any) => {
      window.open(res.data.apk_url)
    })
}
</script>
