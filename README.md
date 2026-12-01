# 小迹光簿

小迹光簿是一款面向个人使用的微信小程序，用于记录生活瞬间、观影进度、训练内容和日常收支。项目采用本地优先设计，并支持通过微信云开发同步数据和附件。

完整的产品结构、功能逻辑、数据结构、云函数和测试说明见 [小迹光簿V1.0](小迹光簿V1.0.md)。

## 主要功能

- 生活瞬间：图文记录、心情、地点、同行者、媒体排序、珍藏筛选和月度回顾
- 观影手记：电影、剧集、番剧、观看状态、评分、进度和追更提醒
- 训练日志：逐组记录、组间计时、上次训练复用、自定义模板、个人纪录、有氧配速和周训练统计
- 日常账本：收入、支出、快捷金额、自定义分类、月度预算、固定周期账目、分类占比，云端保存并按当前用户隔离
- 数据概览：阶段统计、备份、导入和云端同步
- 回顾中心：支持最近 7 天与全年回顾，展示趋势、精选记录和个人纪录墙
- 资料检索：支持跨四类记录搜索，以及全部时间、近 7 天和本月筛选
- 隐私说明：展示账号隔离、云端保存、媒体压缩和备份边界
- 影视搜索：支持 TMDB 官方 API；番剧另有 31,431 条 Bangumi 归档目录，网络受限时也能返回真实资料
- 自动追番：每天同步播出日程，自动计算下一集，并在首页或微信订阅消息中提醒

## 技术结构

```text
miniprogram/       微信小程序客户端
cloudfunctions/    微信云函数
server/            本地 Node.js + SQLite 后端
tests/             小程序和前后端测试
网页版基线/        视觉与交互参考
重构设计/          可运行的 Web 交互原型
```

小程序正式运行时使用 `cloudfunctions/api` 管理云数据库。`server/` 可用于本地开发或部署成独立的 HTTP API。

## 本地运行

### 云开发模式

1. 在微信开发者工具中导入仓库根目录。
2. 在 `miniprogram/config.js` 配置云环境 ID。
3. 创建云函数需要的数据库集合。
4. 使用开发者工具部署 `cloudfunctions/api`、`cloudfunctions/catalog` 和 `cloudfunctions/bangumi`。

影视目录需要 `TMDB_READ_TOKEN` 或 `TMDB_API_KEY`。推荐把凭据配置为云函数环境变量；也可以仅由云函数读取数据库集合 `rizhi_config` 中的 `tmdb` 文档。密钥不能写入小程序客户端或提交到公开仓库。

`cloudfunctions/bangumi` 自带 2026-11-24 的 Bangumi 动画归档索引，不依赖 `api.bgm.tv` 的实时连通性。默认查询归档；需要优先补充归档之外的新条目时，可以设置 `BANGUMI_LIVE_FALLBACK=true`，并通过 `BANGUMI_BASE_URL` 指向可访问的官方 API 或自建中转。

日常账本会参与主动云同步。`cloudfunctions/api` 使用当前微信 OpenID 作为唯一所有权标识，列表、详情、修改、删除、恢复、统计和备份都只查询当前用户自己的记录。其他微信用户无法读取或操作该账本。

播出日程来自 `bangumi-data`。仓库中的 GitHub Actions 每天北京时间 10:15 更新 `cloudfunctions/bangumi/data/schedule.json.br`；云函数定时任务随后把最新日程缓存到云数据库，普通搜索请求不会等待远程下载。

追番进度保存在 `rizhi_entries`，不会因为公开资料更新而被覆盖。微信订阅消息需要另外创建模板并配置 `REMINDER_TEMPLATE_ID`，具体步骤见 [cloudfunctions/reminder/README.md](cloudfunctions/reminder/README.md)。

### Node.js 后端

```powershell
cd server
npm start
```

本机测试后端默认运行在 `http://127.0.0.1:3080`。生产部署和环境变量说明见 [server/README.md](server/README.md)。

## 测试

```powershell
cd server
npm test

cd ..
node tests/miniprogram_static_test.cjs
node tests/miniprogram_logic_test.cjs
node tests/miniprogram_backend_test.cjs
node tests/miniprogram_cloud_client_test.cjs
node tests/bangumi_archive_test.cjs
```

## 数据来源

电影和剧集资料可通过 TMDB 官方 API 获取。番剧资料来自 [Bangumi 官方公开归档](https://github.com/bangumi/Archive)，并通过 [Bangumi-Archive-Excel](https://github.com/awujiana/Bangumi-Archive-Excel) 的 CC BY-SA 4.0 分片数据、[时光番库](https://github.com/tuotuogehh/anime-archive) 的公共 API 快照和 [bangumi-data](https://github.com/bangumi-data/bangumi-data) 的播出日程补充简介、封面与更新时间。Bangumi 归档索引位于 `cloudfunctions/bangumi/data/`，详细来源记录在其中的 `SOURCE.json`。使用时需遵守各平台条款并保留相应署名。仓库不包含任何 API Token、用户数据库或上传的私人附件。

This product uses the TMDB API but is not endorsed or certified by TMDB.

## 隐私

项目面向个人生活记录，不提供公开分享、点赞、排行榜或陌生人内容。部署者需要自行配置微信隐私保护指引、数据库权限、云存储权限和合规备案。
