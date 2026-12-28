import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import http from './utils/axios'

// Older releases stored the account password here. Never replay it.
localStorage.removeItem('pikpakLoginData')

const app = createApp(App)
app.config.globalProperties.$http = http
app.use(router)
app.mount('#app')
