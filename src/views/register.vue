<template>
  <auth-frame title="邮箱注册">
    <template #switch>
      <router-link to="/login">返回登录</router-link>
    </template>
    <n-form @submit.prevent="register" :model="loginData" :rules="rules" ref="formRef" class="login-form">
      <n-form-item label="邮箱" path="email">
        <n-input v-model:value="loginData.email" placeholder="请输入邮箱"
          :input-props="{ 'aria-label': '邮箱', autocomplete: 'email', inputmode: 'email' }" />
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
      <n-form-item label="用户名" path="name">
        <n-input v-model:value="loginData.name" placeholder="请输入用户名" :input-props="{ 'aria-label': '用户名', autocomplete: 'username' }" />
      </n-form-item>
      <n-form-item label="密码" path="password">
        <n-input v-model:value="loginData.password" placeholder="请输入密码" type="password" show-password-on="mousedown"
          :input-props="{ 'aria-label': '密码', autocomplete: 'new-password' }" />
      </n-form-item>
      <n-form-item label="确认密码" path="password1">
        <n-input :disabled="!loginData.password" v-model:value="loginData.password1" placeholder="请再次输入密码" type="password"
          show-password-on="mousedown" :input-props="{ 'aria-label': '确认密码', autocomplete: 'new-password' }" />
      </n-form-item>
      <n-button type="primary" attr-type="submit" class="block" :loading="loading">注册</n-button>
    </n-form>
    <CaptchaDialog ref="captcha" />
  </auth-frame>
</template>

<script setup lang='ts'>
import { ref } from 'vue'
import { NForm, NFormItem, NInput, NButton, useMessage, FormRules } from 'naive-ui'
import AuthFrame from '../components/AuthFrame.vue'
import CaptchaDialog from '../components/CaptchaDialog.vue'
import { authPost, errorMessage } from '../utils/axios'
import { saveSession } from '../utils/session'
import { useVerification } from '../utils/verification'
import { useRouter } from 'vue-router'
const loginData = ref({
  email: '',
  password: '',
  password1: '',
  name: '',
  verification_code: ''
})
const formRef = ref()
const validatePasswordSame = (rule:any, value:string) => {
  return !value || value === loginData.value.password
}
const rules:FormRules = {
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '请输入邮箱', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码',  trigger: 'blur'},
    {
      min: 6,
      max: 16,
      message: '16位密码使用字母数字和符号混合',
      trigger: 'blur'
    },
    {
      type: 'pattern',
      pattern: /^(?:(?=.*[a-zA-Z])(?=.*[\d])|(?=.*[!#+,.\\=:=@-])(?=.*[\d])|(?=.*[!#+,.\\=:=@-])(?=.*[a-zA-Z])).+$/g,
      message: '6-16位密码使用字母数字和符号混合',
      trigger: 'blur'
    },
  ],
  password1: [
    { required: true, message: '请再次输入密码', trigger: 'blur' },
    {
      validator: validatePasswordSame,
      message: '两次密码输入不一致',
      trigger: 'blur'
    }
  ],
  name: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
  ],
  verification_code: [
    { required: true, message: '请输入验证码', trigger: 'blur' },
  ],
}
const loading = ref(false)
const router = useRouter()
const message = useMessage()
const { captcha, time, codeLoading, requestCode, verifyCode } = useVerification('email')

function sendCode() {
  const username = loginData.value.email.trim()
  if (!username.includes('@')) return message.error('请输入邮箱')
  requestCode(username)
}

function register() {
  if (loading.value || codeLoading.value) return
  formRef.value.validate(async (errors: unknown) => {
    if (errors || loading.value) return
    loading.value = true
    try {
      const username = loginData.value.email.trim()
      const { action, verification_token, captcha_token } = await verifyCode(username, loginData.value.verification_code)
      const account = { email: username, name: loginData.value.name, password: loginData.value.password }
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
