<template>
  <auth-frame title="手机登录">
    <template #switch>
      <router-link to="/login"><n-icon><mail /></n-icon>邮箱登录</router-link>
    </template>
    <n-form @submit.prevent="register" :model="loginData" :rules="rules" ref="formRef" class="login-form">
      <n-form-item label="手机号（含区号，如 +86）" path="phone_number">
        <n-input v-model:value="loginData.phone_number" placeholder="请输入区号和手机号"
          :input-props="{ 'aria-label': '手机号', autocomplete: 'tel', inputmode: 'tel' }" />
      </n-form-item>
      <n-form-item label="验证码" path="verification_code">
        <div class="field-action">
          <n-input v-model:value="loginData.verification_code" placeholder="请输入验证码"
            :input-props="{ 'aria-label': '验证码', autocomplete: 'one-time-code', inputmode: 'numeric' }" />
          <n-button @click="sendCode" :disabled="time < 60" :loading="codeLoading">
            {{ time >= 60 ? '发送验证码' : ('重新发送 ' + time + 's') }}
          </n-button>
        </div>
      </n-form-item>
      <n-button type="primary" attr-type="submit" class="block" :loading="loading">登录</n-button>
    </n-form>
    <CaptchaDialog ref="captcha" />
  </auth-frame>
</template>

<script setup lang='ts'>
import { ref } from 'vue'
import { NForm, NFormItem, NInput, NButton, useMessage, NIcon, FormRules } from 'naive-ui'
import AuthFrame from '../components/AuthFrame.vue'
import CaptchaDialog from '../components/CaptchaDialog.vue'
import { authPost, errorMessage } from '../utils/axios'
import { saveSession } from '../utils/session'
import { useVerification } from '../utils/verification'
import { useRouter } from 'vue-router'
import { Mail } from '@vicons/tabler'
const loginData = ref({
  phone_number: '',
  verification_code: ''
})
const formRef = ref()
const rules:FormRules = {
  phone_number: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
  ],
  verification_code: [
    { required: true, message: '请输入验证码', trigger: 'blur' },
  ],
}
const loading = ref(false)
const router = useRouter()
const message = useMessage()
const { captcha, time, codeLoading, requestCode, verifyCode } = useVerification('phone_number')

function sendCode() {
  const username = loginData.value.phone_number.trim()
  if (!/^\+\d{5,15}$/.test(username)) return message.error('请输入区号加手机号，如 +8615113254562')
  requestCode(username)
}

function register() {
  if (loading.value || codeLoading.value) return
  formRef.value.validate(async (errors: unknown) => {
    if (errors || loading.value) return
    loading.value = true
    try {
      const username = loginData.value.phone_number.trim()
      const { action, verification_token, captcha_token } = await verifyCode(username, loginData.value.verification_code)
      const account = action === 'signin' ? { username } : {
        phone_number: username, password: '', name: 'U_' + username.slice(-4)
      }
      const data = await authPost('auth/' + action, { ...account, verification_token, captcha_token })
      saveSession(data, false)
      message.success(action === 'signin' ? '登录成功' : '注册成功')
      await router.replace('/')
    } catch (error) {
      message.error(errorMessage(error))
    } finally {
      loading.value = false
    }
  })
}
</script>
