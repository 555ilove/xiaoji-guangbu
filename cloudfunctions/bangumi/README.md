# Bangumi 数据服务

`bangumi` 云函数优先使用随函数发布的真实 Bangumi 动画归档，因此不依赖当前网络能否访问 `api.bgm.tv`。

## 当前数据

- 更新时间：2026-11-24
- 动画条目：31,431 条
- 含封面和简介：18,313 条
- 搜索字段：中文名、日文名、别名、年份
- 详情字段：简介、评分、评分人数、集数、题材、导演、系列构成、音乐、播出状态、平台、封面
- 播出日程：约 8,800 条 Bangumi 条目，每天自动更新
- 压缩格式：Brotli

`catalog.json.br` 用于快速搜索，`details.json.br` 只在打开作品详情时载入。
`schedule.json.br` 根据开播日期和每周播送周期自动计算下一次播出时间和集数。

## 数据来源

- [Bangumi 官方 Wiki 数据归档](https://github.com/bangumi/Archive)
- [Bangumi-Archive-Excel](https://github.com/awujiana/Bangumi-Archive-Excel)，CC BY-SA 4.0
- [时光番库](https://github.com/tuotuogehh/anime-archive)，用于补充公共 API 快照中的简介和封面
- [bangumi-data](https://github.com/bangumi-data/bangumi-data)，用于提供开播日期、播送周期和结束日期

各条目的原始资料页仍以 `https://bgm.tv/subject/{id}` 为准。产品内以 `Bangumi` 标记来源，并保留作品原始链接。

## 可选实时 API

归档没有命中时，可以自行提供可访问的 Bangumi API 地址并启用实时回退：

```text
BANGUMI_BASE_URL=https://可访问的官方API或中转地址
BANGUMI_LIVE_FALLBACK=true
```

不设置 `BANGUMI_LIVE_FALLBACK=true` 时，云函数完全使用归档，不会因为官方 API 超时而阻塞搜索。

## 自动更新

`.github/workflows/update-bangumi-schedule.yml` 每天运行一次并提交新的 `schedule.json.br`。云函数默认从：

```text
https://cdn.jsdelivr.net/gh/555ilove/xiaoji-guangbu@main/cloudfunctions/bangumi/data/schedule.json.br
```

云函数的定时触发器会下载这个文件，并缓存到云数据库 `rizhi_catalog_cache` 的 `bangumi_schedule` 文档。普通搜索和详情请求只读取缓存或函数包内的快照，不会在用户请求中等待远程下载。设置 `BANGUMI_DISABLE_REMOTE_SCHEDULE=true` 可完全禁用日程缓存读取与更新。
