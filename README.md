# PikPak 个人网页版

GitHub Pages 托管前端，Cloudflare Worker 代理 [PikPak](https://mypikpak.com) 请求。Worker 会接收账号、密码和登录令牌，请只使用自己管理的 Worker。

## 部署

**旧版升级**可沿用原 Worker 和域名。更新代码后，将 Pages 发布源从 `gh-pages` 分支切换到 `GitHub Actions`。

### 1. 配置 Cloudflare Worker

1. 登录 [Cloudflare 控制台](https://dash.cloudflare.com/)，进入 `Workers & Pages`。选择已有 Worker，或通过 `Create application → Hello World → Deploy` 新建。
2. 点击 `Edit code`，用 [cf-worker/index.js](cf-worker/index.js) 的全部内容替换原代码，点击 `Deploy`。
3. 建议在 `Settings → Variables and Secrets → Add` 添加文本变量 `ALLOWED_ORIGIN`，填入前端地址的协议和域名，如 `https://example.github.io`，不带路径或末尾斜杠。点击 `Deploy` 生效。
4. 在 `Settings → Domains & Routes` 复制已启用的 Worker 域名。

### 2. 发布到 GitHub Pages

1. 在仓库的 `Settings → Pages → Build and deployment → Source` 选择 [GitHub Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。
2. 在 `Settings → Secrets and variables → Actions → Variables` 添加 `CF_DOMAIN`，填写 Worker 域名，例如 `pikpak.example.workers.dev`。已有同名 Secret 可继续使用，变量优先。
3. 推送代码到 `main`，或在 `Actions → deploy → Run workflow` 选择 `main`。待 [工作流](.github/workflows/main.yml) 完成后，打开部署地址。

### 3. 验证登录

若曾手动设置代理，先在登录页点击 `代理设置 → 恢复默认`。登录并按提示完成 PikPak 官方验证，确认能打开文件列表。

<details>
<summary>登录失败时检查 Worker 和站点路径</summary>

将下方示例中的 Worker 和前端域名换成实际域名。

```sh
curl -i -X OPTIONS 'https://pikpak.example.workers.dev/https://user.mypikpak.com/v1/auth/signin' \
  -H 'Origin: https://example.github.io' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type,x-client-id,x-device-id,x-captcha-token'
```

| 现象 | 判断或处理 |
| --- | --- |
| 预检返回 `204` | 确认 `Access-Control-Allow-Origin` 与请求的 `Origin` 一致。 |
| 预检返回 `403` | 核对 `ALLOWED_ORIGIN` 与实际站点的协议、域名。 |
| `PREFLIGHT_INIT is not defined` | Worker 仍在运行旧代码，重新部署并核对 `CF_DOMAIN`。 |
| 静态资源或验证回调返回 `404` | 核对 `BASE_PATH`，确认发布目录包含 `captcha.html`。 |

</details>

## 可选配置

以下 GitHub Actions 变量会写入公开的前端文件，勿填入密码或令牌。

| 变量 | 用途 |
| --- | --- |
| `CF_DOMAIN` | 留空可在登录页设置代理，`DIRECT` 表示直连。 |
| `BASE_PATH` | 默认 `/<仓库名>/`，用户站点或已设置 `CNAME_DOMAIN` 时默认 `/`。 |
| `CNAME_DOMAIN` | 自定义域名。另需在 `Settings → Pages` 绑定域名并配置 DNS。 |
| `INVITE_CODE`、`CF_INVITE` | APK 邀请码、手动邀请服务域名。 |

如需查询公开资源库，在 Cloudflare Worker 中添加密钥 `NOTION_TOKEN`。旧版前端暴露过的密钥应撤销并更换。

## 本地开发

建议使用 Node.js 24.11 或更高的 24.x 版本，与 CI 保持一致。默认使用 Vite 代理，也可在 `.env.local` 设置 `CF_DOMAIN`。需要验证时，点击「在新窗口验证」。

```sh
npm ci
npm run dev
```

测试使用模拟账号和接口。构建产物位于 `dist/`，默认预览路径为 `/pikpak/`。

```sh
npx playwright install --only-shell chromium
npm test
npm run build
npm run serve
```
