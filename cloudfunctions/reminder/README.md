# 追番提醒

追番记录保存在 `rizhi_entries`。用户把作品状态设为“在看”或“追更中”，并启用提醒后，`reminder` 云函数每小时检查一次下一集时间。

## 自动刷新日程

定时任务会调用 `bangumi` 云函数的 `schedules` 动作，批量更新所有 Bangumi 追番记录的：

- `totalEpisodes`
- `nextEpisode`
- `nextAirAt`

刷新后再判断提醒时间，因此不要求用户每次打开并重新编辑作品。

## 微信订阅消息

微信不允许小程序自行向用户发送营销消息。必须先在微信公众平台创建一次性的“追番更新提醒”订阅消息模板，并由用户主动授权。

1. 在微信公众平台的“订阅消息”中选择与影视更新相关的模板。
2. 把模板 ID 填入 `miniprogram/config.js` 的 `reminderTemplateId`。
3. 给 `reminder` 云函数配置同名环境变量 `REMINDER_TEMPLATE_ID`。
4. 根据模板字段配置映射，例如：

```text
REMINDER_TEMPLATE_FIELDS={"title":"thing1","time":"time2","episode":"character_string3"}
```

5. 可选配置：

```text
REMINDER_LEAD_MINUTES=1440
REMINDER_MINIPROGRAM_STATE=formal
```

`REMINDER_LEAD_MINUTES` 表示提前多少分钟发送，默认一天。开发版测试时可把状态设为 `developer`，正式发布时设为 `formal`。

## 微信限制

普通个人小程序通常只能申请一次性订阅。用户授权一次只能收到一条通知。若模板所属类目支持长期订阅，才可以在不重复授权的情况下持续接收后续提醒。没有可用订阅次数时，首页仍会显示站内追番提醒。
