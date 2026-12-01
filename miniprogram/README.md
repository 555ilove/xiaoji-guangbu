# 小迹光簿 · 微信小程序

这是原生微信小程序工程，不依赖浏览器 DOM。当前默认使用本地存储和本地文件系统，可以直接在开发者工具中体验；配置 AppID、云环境和影视目录接口后可以继续上线。

## 立即运行

1. 安装微信开发者工具。
2. 选择“导入项目”，目录选择本仓库根目录，开发者工具会读取根目录的 `project.config.json`。
3. 没有 AppID 时保持测试号 `touristappid`，先在模拟器中运行。
4. 正式真机体验前，把 `project.config.json` 中的 `appid` 换成自己的小程序 AppID。

## 已实现

- 欢迎进入与个人称呼
- 首页最近记录与追更提醒
- 每周回顾、六个月趋势和个人纪录墙
- 生活瞬间：多图/视频、媒体排序、心情、地点、标签、珍藏切换和月度回顾
- 观影手记：TMDB 电影与剧集搜索、Bangumi 番剧归档搜索、状态、集数、追更日期与提醒
- 训练日志：模板、自定义模板、上次训练复用、逐组数据、组间计时、RPE、个人纪录、容量、有氧配速和周统计
- 日常账本：收入、支出、快捷金额、自定义分类、月度预算、分类占比，云端保存并按当前微信用户隔离
- 资料库搜索与状态/心情筛选
- 详情、编辑、删除
- 剪贴板 JSON 备份与合并

## 云开发配置

1. 在开发者工具中开通云开发，创建环境。
2. 将环境 ID 填入 `config.js` 的 `cloudEnv`。
3. 创建 `rizhi_users`、`rizhi_entries`、`rizhi_media`、`rizhi_subscriptions`、`rizhi_config` 和 `rizhi_catalog_cache` 集合。
4. 上传 `cloudfunctions/api`、`cloudfunctions/catalog`、`cloudfunctions/bangumi` 和 `cloudfunctions/reminder`。
5. 为 `catalog` 云函数配置 `TMDB_READ_TOKEN`、`TMDB_API_KEY`，或在 `rizhi_config/tmdb` 中保存 TMDB 凭据。
6. Bangumi 默认读取云函数内置的真实归档索引，不需要实时 API。只有设置 `BANGUMI_LIVE_FALLBACK=true` 时才会在归档无结果后请求实时 API。
7. 在云函数控制台配置 `reminder` 定时触发器和微信订阅消息模板。

当前个人版默认不启用云同步，数据保存在当前微信设备。正式多设备同步还需要把 `entries` 和媒体文件接入云数据库、云存储；不要把云函数返回的 OpenID 暴露到前端页面。

## 媒体说明

`wx.chooseMedia` 得到的临时路径只在当前会话可靠使用。编辑保存时通过 `wx.saveFile` 转为持久文件路径，正文和附件元数据写入本地存储。微信单个小程序本地文件空间有限，正式使用前应增加图片压缩、单文件上限和云端对象存储。

## 发布前检查

- 使用真实 AppID 并完成个人主体实名认证
- 在小程序后台配置隐私保护指引
- 声明相册、相机和定位等实际使用权限
- 正式发布前完成小程序备案
- 配置合法 HTTPS 域名，或改用微信云开发
- 在 iPhone 和 Android 真机测试媒体、键盘、安全区和弱网
- 不要宣称提供医疗、诊断或专业训练建议
