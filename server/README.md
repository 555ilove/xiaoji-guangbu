# 日子有迹 · 统一后端

这是一套零第三方依赖的 Node.js + SQLite 后端，供原生微信小程序和手机端网页共享数据。它提供微信登录换票、四类记录的 CRUD、账本月统计、影视资料搜索、追更提醒查询、图片与视频存储、软删除恢复和完整 JSON 备份。

## 本地启动

要求 Node.js 22.5 或更高版本，当前工程已在 Node.js 24 验证。

```powershell
cd "C:\Users\Administrator\Documents\ChatGPT\个人生活管理\server"
npm start
```

- API：`http://127.0.0.1:3080`
- 网页预览：`http://127.0.0.1:3080/app/`
- 健康检查：`http://127.0.0.1:3080/api/health`
- 自动化测试：`npm test`

开发环境未设置 `NODE_ENV=production` 时，允许使用 `code: "dev:..."` 的本地登录。生产环境默认禁用开发登录。

本机联调可创建 `server/.env.local` 后运行：

```powershell
npm run start:local
```

微信开发者工具中的开发版会自动把空白 `apiBase` 解析为 `http://127.0.0.1:3080`。正式版和真机仍必须填写公网 HTTPS 地址。

## 生产配置

先复制 `server/.env.example` 中的变量到部署平台的 Secret 或环境变量，再以 `NODE_ENV=production` 启动。

| 变量 | 用途 |
| --- | --- |
| `PORT` | 服务端口，默认 `3080` |
| `HOST` | 监听地址，默认 `0.0.0.0` |
| `TOKEN_SECRET` | JWT 与媒体访问签名密钥，生产环境必须替换为长随机值 |
| `WX_APPID` / `WX_APPSECRET` | 微信登录换取真实 `openid` |
| `WX_REMINDER_TEMPLATE_ID` | 追更订阅消息模板 ID；未设置时只查询提醒，不主动发送 |
| `WX_REMINDER_FIELD_*` | 与所选订阅模板字段名对应的标题、时间、集数键 |
| `WX_MINIPROGRAM_STATE` | 订阅消息跳转状态，正式发布使用 `formal` |
| `REMINDER_LEAD_MINUTES` | 更新前多少分钟发送，默认 60 |
| `ALLOW_DEV_LOGIN` | 生产环境保持 `0` |
| `TMDB_READ_TOKEN` 或 `TMDB_API_KEY` | 开启真实影视目录；缺失时使用内置演示目录 |
| `CORS_ORIGIN` | 允许访问 API 的网页来源，生产建议填写明确域名 |
| `DATA_DIR` / `DB_PATH` | 数据库目录与路径 |
| `UPLOAD_DIR` | 图片视频持久化目录 |
| `MAX_UPLOAD_BYTES` | 单个附件上限，默认 25 MB |
| `MAX_BACKUP_BYTES` | JSON 备份请求上限，默认 120 MB |
| `MEDIA_URL_TTL_SECONDS` | 单次签名媒体 URL 的有效期，默认 1 小时 |

容器部署可直接使用 `server/Dockerfile`。务必把 `/data` 挂载到持久磁盘，否则容器重建后会丢失数据库与附件。

## 小程序接入

在 `miniprogram/config.js` 把 `apiBase` 设置为已经在微信后台登记的 HTTPS 域名，例如：

```js
apiBase: 'https://api.example.com'
```

如果要启用真实追更订阅消息，再填写同一小程序的订阅模板 ID：

```js
reminderTemplateId: '你的订阅消息模板 ID'
```

`utils/backend.js` 会调用 `wx.login()` 换取 Token，并自动在 Token 失效时重新登录。`utils/sync.js` 负责本地优先合并、附件上传、远端附件下载和离线删除队列。个人空间的“立即同步到云端”是手动同步入口，未配置后端时所有现有本地功能保持可用。

微信公众平台需要把同一域名加入 `request`、`uploadFile` 和 `downloadFile` 合法域名。开发工具可以临时关闭域名校验，正式体验版和发布版必须使用有效的 HTTPS 证书。

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康检查与微信配置状态 |
| `POST` | `/api/auth/wx-login` | 微信登录换票；开发环境支持 `dev:` 登录 |
| `POST` | `/api/auth/refresh` | 刷新当前用户 Token |
| `GET/PATCH` | `/api/me` | 获取或修改称呼、主题、欢迎页与行星 |
| `GET` | `/api/stats?month=YYYY-MM` | 全部记录统计与指定月份收支 |
| `GET` | `/api/entries` | 按 `kind`、`q`、`month`、`status`、`mood` 筛选 |
| `POST` | `/api/entries` | 新建生活瞬间、观影、训练或账目，支持 `clientId` 幂等 |
| `GET/PATCH/DELETE` | `/api/entries/:id` | 详情、编辑与软删除 |
| `GET` | `/api/entries/deleted` | 回收站列表 |
| `POST` | `/api/entries/:id/restore` | 从回收站恢复 |
| `POST` | `/api/entries/:id/episode` | 观影进度加一集 |
| `DELETE` | `/api/entries` | 清除当前用户全部记录与附件 |
| `DELETE` | `/api/entries/samples` | 清除示例记录 |
| `POST` | `/api/media/upload` | 上传常见 JPG、PNG、WebP、GIF、HEIC、MP4、MOV、WebM、M4V 或 3GP |
| `GET/HEAD` | `/api/media/:id?token=` | 使用短期签名访问本人附件 |
| `DELETE` | `/api/media/:id` | 删除未被记录引用的本人附件 |
| `GET` | `/api/catalog/search?q=&type=` | 搜索影视资料 |
| `GET` | `/api/catalog/items/:catalogId` | 获取作品详情 |
| `GET` | `/api/reminders/upcoming?days=14` | 获取近期追更提醒 |
| `GET/POST` | `/api/subscriptions/reminder` | 查询或登记一次用户订阅授权 |
| `POST` | `/api/reminders/dispatch` | 手动触发当前用户的到期提醒发送 |
| `GET/POST` | `/api/backup/export`、`/api/backup/import` | 导出或导入完整备份 |

除健康检查、登录换票和签名媒体读取外，所有 API 都要求 `Authorization: Bearer <token>`。每条查询和写入都绑定当前微信用户，不能跨账号读取记录。

## 数据迁移与维护

启动时会自动创建 SQLite 表，并把旧版三类型记录表迁移到支持 `ledger` 的新表。迁移保留原记录、软删除状态和时间戳。生产备份应同时保存 `DB_PATH` 与 `UPLOAD_DIR`。

`data/`、`uploads/` 和真实环境变量不应提交到代码仓库。
