# 小迹光簿

小迹光簿是一款面向个人使用的微信小程序，用于记录生活瞬间、观影进度、训练内容和日常收支。项目采用本地优先设计，并支持通过微信云开发同步数据和附件。

## 主要功能

- 生活瞬间：图文记录、心情、地点、同行者、标签和珍藏状态
- 观影手记：电影、剧集、番剧、观看状态、评分、进度和追更提醒
- 训练日志：力量训练逐组记录、有氧记录、容量和估算 1RM
- 日常账本：收入、支出、分类和月度汇总
- 数据概览：阶段统计、备份、导入和云端同步
- 影视搜索：支持 TMDB 官方 API，并提供无凭据时的演示目录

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
```

## 数据来源

电影和剧集资料可通过 TMDB 官方 API 获取，番剧同时支持 Bangumi v0 官方 API 作为补充来源。使用时需遵守各平台 API 条款并保留相应署名。仓库不包含任何 API Token、用户数据库或上传的私人附件。

This product uses the TMDB API but is not endorsed or certified by TMDB.

## 隐私

项目面向个人生活记录，不提供公开分享、点赞、排行榜或陌生人内容。部署者需要自行配置微信隐私保护指引、数据库权限、云存储权限和合规备案。
