<script setup lang="ts">
  import './styles.css'
  import { GlobalThemeOverrides, NConfigProvider, NMessageProvider, zhCN, dateZhCN, NDialogProvider, NNotificationProvider } from 'naive-ui'
  import MessageContent from './components/MessageContent.vue';
  const themeOverrides: GlobalThemeOverrides = {
    common: {
      fontFamily: 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
      primaryColor: '#245ddc',
      primaryColorHover: '#174ec9',
      primaryColorPressed: '#123fa7',
      primaryColorSuppl: '#245ddc',
      textColor1: '#16243b',
      textColor2: '#2d3d56',
      textColor3: '#596b85',
      placeholderColor: '#627088',
      iconColor: '#718199',
      iconColorHover: '#365275',
      hoverColor: '#edf3ff',
      tableHeaderColor: '#f5f7fb',
      tableColorHover: '#f2f6ff',
      dividerColor: '#e5eaf2',
      borderColor: '#c5d0e0',
      borderRadius: '9px',
      borderRadiusSmall: '4px',
      heightMedium: '42px',
      heightLarge: '46px',
    },
    Checkbox: { border: '1px solid #8596af' },
    DataTable: {
      thTextColor: '#52647e',
      thFontWeight: '500',
      emptyPadding: '56px 12px',
      thPaddingSmall: '10px 8px',
      tdPaddingSmall: '8px',
    },
    Card: { borderRadius: '16px' },
  }
</script>

<template>
  <n-config-provider :locale="zhCN" :date-locale="dateZhCN" :theme-overrides="themeOverrides">
    <n-message-provider>
      <n-dialog-provider>
        <n-notification-provider>
          <MessageContent></MessageContent>
          <router-view></router-view>
        </n-notification-provider>
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>
