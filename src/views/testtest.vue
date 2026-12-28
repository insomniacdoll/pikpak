<template>
  <main class="list-page">
    <header class="page-heading"><h1>邀请</h1></header>
    <div class="control-row">
      <n-button type="primary" @click="invite">接受邀请</n-button>
      <n-button @click="inviteInfo">我的邀请</n-button>
    </div>
  </main>
</template>

<script setup lang="ts">
import { NButton } from 'naive-ui'
import axios from 'axios';
import http from '../utils/axios'
import { getSession } from '../utils/session'
import { inviteWorker } from '../config'

  const invite = () => {
    const loginData = getSession()
    if (!loginData) return window.$message.error('请先登录')
    if (!inviteWorker || inviteWorker === 'DIRECT') return window.$message.error('未配置邀请服务')
    axios.get(inviteWorker + '/' + loginData.sub, {
      headers: {
        'authorization': (loginData.token_type || 'Bearer') + ' ' + loginData.access_token
      }
    })
      .then((res:any) => {
        if(res.data.invited_days) {
          window.$message.success('恭喜您，您已成功增加' + res.data.invited_days + '天')
        } else {
          window.$message.error('您已经邀请过了')
        }
      })
  }
  const inviteInfo = () => {
    http.get('https://api-drive.mypikpak.com/vip/v1/activity/inviteInfo')
      .then((res:any) => {
        if(res.data.invited_nums >= 0) {
          window.$message.success('您已成功邀请' + res.data.invited_nums + '人，' + res.data.add_days + '天')
        } else {
          window.$message.error(JSON.stringify(res.data))
        }
      })
  }
</script>


<style scoped>
.page-heading { margin-bottom: var(--group-gap); }
</style>
