<template>
  <div class="auth-page">
    <header class="auth-header">
      <div class="brand"><img src="../assets/pikpak.png" alt="">PikPak</div>
      <router-link to="/setting"><n-icon><settings /></n-icon>代理设置</router-link>
    </header>
    <main class="auth-content">
      <div class="auth-art">
        <img src="../assets/phone-pc2.png" alt="" width="2160" height="2160">
      </div>
      <section class="auth-panel">
        <div class="auth-heading">
          <h1>{{ title }}</h1>
          <slot name="switch" />
        </div>
        <slot />
        <div class="auth-extras">
          <details>
            <summary><n-icon><brand-google /></n-icon>Google 账号登录说明</summary>
            <p>如果你在 App 中使用 Google 登录，请先通过「忘记密码」设置密码，再用邮箱登录。</p>
          </details>
          <slot name="extra" />
        </div>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { NIcon } from 'naive-ui'
import { BrandGoogle, Settings } from '@vicons/tabler'
defineProps<{ title: string }>()
</script>

<style scoped>
.auth-page {
  --inset: clamp(24px, 5vw, 88px);
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
  background: #2d67ed;
}
.auth-header, .auth-heading, .auth-panel :deep(.login-options) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.auth-header {
  padding: 30px var(--inset);
  color: #fff;
}
.auth-header a, .auth-panel :deep(a), summary, .auth-extras :deep(button) {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  cursor: pointer;
}
.auth-header a { color: inherit; font-size: 15px; }
.auth-header a:focus-visible { outline-color: white; }
.auth-page :deep(.n-icon) { font-size: 19px; }
.auth-content {
  flex: 1;
  display: grid;
  align-items: center;
  grid-template-columns: minmax(0, 1fr) minmax(370px, 39%);
  gap: 4%;
  width: min(1120px, 100% - 2 * var(--inset));
  margin: 0 auto;
  padding: 16px 0 clamp(56px, 12vh, 124px);
}
.auth-art img {
  display: block;
  width: 100%;
  height: auto;
  max-height: max(466px, 100vh - 225px);
  object-fit: contain;
}
.auth-panel {
  min-width: 0;
  background: #fff;
  padding: clamp(28px, 3vw, 40px);
  border-radius: 22px;
  box-shadow: 0 18px 54px #102f8f30;
}
.auth-heading { margin-bottom: 28px; }
.auth-heading h1 { font-size: 26px; line-height: 1.35; }
.auth-heading :deep(a) { font-size: 15px; font-weight: 500; }
.auth-panel :deep(.n-form-item-label), .auth-panel :deep(.login-form label) {
  color: var(--ink);
  font-weight: 500;
}
.auth-panel :deep(.login-form > label) {
  display: block;
  margin: 0 0 7px;
}
.auth-panel :deep(.login-form > .n-input + label) { margin-top: 20px; }
.auth-panel :deep(.n-input) { font-size: 16px; }
.auth-panel :deep(.login-options) { margin: 12px 0 20px; }
.auth-panel :deep(.block) { width: 100%; height: 46px; font-size: 16px; font-weight: 600; }
.auth-extras {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px 16px;
  flex-wrap: wrap;
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 13px;
}
summary::-webkit-details-marker { display: none; }
summary:hover, details[open] summary, .auth-extras :deep(button:hover) { color: var(--blue); }
details p { margin: 4px 0; }
@media (max-width: 820px) {
  .auth-page { --inset: clamp(16px, 5vw, 32px); }
  .auth-header { padding-block: 22px; }
  .auth-content {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: stretch;
    width: min(440px, 100% - 2 * var(--inset));
    padding: 16px 0 clamp(40px, 12vh, 110px);
  }
  .auth-art { display: none; }
  .auth-panel { padding: clamp(20px, 6vw, 32px); border-radius: 18px; }
  .auth-heading h1 { font-size: 23px; }
  .auth-heading { margin-bottom: 22px; }
  .auth-extras { justify-content: center; gap: 8px 18px; }
}
</style>
