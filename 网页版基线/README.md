# 日子有迹｜网页版基线

基线版本：`web-baseline-2026-11-30`

这是“日子有迹”网页版的可独立运行副本，也是后续重做微信小程序、制作其他前端版本时的唯一视觉基准。目录内包含完整页面、样式、交互脚本、本地存储逻辑、演示数据、图片资源以及手机端和双端预览入口。

## 项目定位

“日子有迹”是一个单用户私人生活记录工具，不做社交关系、公开主页、点赞、排名或团队协作。

产品由三种记录组成：

- 生活瞬间：照片或视频、心情、地点、同行者、天气、标签和珍藏状态。
- 观影手记：电影、剧集、番剧、纪录片、观看状态、评分、短评、集数和追更提醒。
- 训练日志：力量训练、有氧训练、仅记时长、动作、组次、重量、RPE、休息和身体状态。

网页版的设计比喻是“一个人的私人放映厅”：

- 大画面用于回看真正发生过的一天。
- 首页先呈现一条主回忆，再呈现“本周放映”的影像收藏架。
- 深色空间、江面暮色、暖金色微光与青蓝色玻璃共同构成视觉基调。
- 手机端保持同一叙事，不把首页压缩成普通的功能仪表盘。

## 快速打开

### 直接打开

双击 [index.html](./index.html) 即可运行。该页面不依赖构建工具、npm 包或外部 CDN。

### 本地静态服务器

为了获得稳定的 IndexedDB、媒体文件和浏览器本地存储行为，建议通过静态服务器访问：

```powershell
cd "C:\Users\Administrator\Documents\ChatGPT\个人生活管理\网页版基线"
python -m http.server 8080
```

然后访问：

```text
http://localhost:8080/
```

必须在同一访问地址下使用，例如始终使用 `http://localhost:8080/`，否则浏览器会把它视为不同来源，已有本地数据不会自动出现在新的来源下。

### 预览入口

- `index.html`：正式网页体验。
- `手机端预览.html`：手机宽度包装预览。
- `双端同屏.html`：电脑端和手机端并排预览。

## 文件结构

```text
网页版基线/
├─ index.html              # 页面骨架、语义结构和脚本加载顺序
├─ journal.css            # 全站视觉系统、响应式布局、弹层和动画
├─ storage.js             # IndexedDB、localStorage、媒体和备份
├─ catalog.js             # 演示影视目录与远程目录适配器
├─ records.js             # 示例数据、编辑器、详情页和记录模型
├─ planet.js              # Canvas 太阳系行星渲染与交互
├─ interface.js           # 欢迎页、首页、资料库、设置和全局路由
├─ river.svg              # 江景视觉素材与图形回退
├─ 手机端预览.html         # 单手机预览包装页
├─ 双端同屏.html           # 电脑端与手机端对照预览
├─ 设计说明.md             # 原始产品与设计边界说明
├─ README.md              # 当前项目总说明
├─ AI_CONTEXT.md          # 后续 AI 调用与设计对齐上下文
├─ manifest.json          # 文件大小、SHA-256 和基线版本清单
├─ verify.cjs             # Playwright 桌面端与手机端自动验收
├─ 参考截图/               # 欢迎、首页、资料库和详情的新鲜基线截图
└─ assets/
   ├─ river.jpg           # 江边暮色
   ├─ cinema.jpg          # 影院与电影
   ├─ anime.jpg           # 番剧与深夜窗景
   ├─ gym.jpg             # 力量训练
   ├─ food.jpg            # 美食与日常
   └─ run.jpg             # 晨跑与有氧
```

## 文件职责

| 文件 | 职责 |
| --- | --- |
| `index.html` | 定义欢迎页、顶栏、首页、资料库、底部导航、编辑弹层和 Toast。脚本顺序为 `storage → catalog → records → planet → interface`。 |
| `journal.css` | 定义颜色、玻璃材质、胶囊导航、首页舞台、影像架、表单、详情、响应式断点和动效。 |
| `storage.js` | 使用 IndexedDB 保存记录和媒体 Blob，并以 localStorage 做轻量镜像；负责导入、导出、删除和统计。 |
| `catalog.js` | 提供内置影视演示目录；配置 base URL 后调用 `/api/catalog/search` 和 `/api/catalog/items/:id`。 |
| `records.js` | 提供种子记录、创作流程、编辑表单、详情展示、训练指标和影视目录状态逻辑。 |
| `planet.js` | 在 Canvas 上渲染八大行星，支持切换、拖动视角、缩放、光晕、星尘和进入动画。 |
| `interface.js` | 启动应用、欢迎页控制、天气面板、用户偏好、首页选择、资料库筛选、路由和全局点击代理。 |
| `手机端预览.html` | 在包装页面中用手机宽度 iframe 预览正式网页。 |
| `双端同屏.html` | 同时加载电脑端和手机端视口，适合做双端视觉比较。 |
| `manifest.json` | 对目录内所有文件生成大小和 SHA-256 清单，用于确认基线未被意外改动。 |
| `verify.cjs` | 从本目录直接加载页面，验证桌面和手机布局、行星 Canvas、图片资源、导航和详情弹层，并生成参考截图。 |
| `参考截图/` | 保存 `welcome-*`、`home-*`、`library-*` 和 `detail-*` 的桌面与手机截图。 |

## 视觉系统

### 色彩

- 主背景：近黑蓝 `#080a0f`。
- 主文字：冷白 `#f5f7fb`。
- 辅助文字：蓝灰 `#aeb8c7` 与 `#7c8799`。
- 强调色：玻璃青蓝 `#66d4ff`。
- 情绪色：暖金 `#ffd89b`。
- 其他可选主题：琥珀、祖母绿和玫瑰色。

### 玻璃材质

- 胶囊控件使用半透明白色渐变、高光内描边和深色投影。
- 关键玻璃表面使用 `backdrop-filter: blur` 与饱和处理。
- 卡片主体使用低透明度层次，不使用大面积实心灰块。
- 当前设计不是简单降低透明度，而是同时处理高光、阴影、透明度和背景叠层。

### 排版

- 系统字体：SF Pro、PingFang SC、Segoe UI、Microsoft YaHei。
- 展示标题使用大字号高字重，信息标签使用紧凑的小字号。
- 首页主标题是主要视觉锚点，不使用大量分散的小标题。
- 字母间距保持 `0`，不通过负字距压缩文字。

### 布局

- 电脑端：顶栏品牌、当前导航、用户入口和新增按钮共同组成应用外壳。
- 手机端：品牌信息更克制，用户入口和新增操作保持单手可达。
- 首页：一条主回忆占据大幅画面，下面是三张影像卡组成的“本周放映”。
- 资料库：日期分组、搜索、类型筛选以及观影或心情子筛选。
- 编辑和详情使用底部或居中弹层，不跳出当前应用语境。

### 动效

- 欢迎进入后，顶栏、主画面、标题和影像卡按时间顺序依次浮现。
- 主画面切换时使用旧图淡出、新图进入和文字重新入场的组合。
- 导航指示器使用弹性过渡。
- 用户选择减少动态效果时，通过 `prefers-reduced-motion` 降低动画。
- 用户选择减少透明度时，通过 `prefers-reduced-transparency` 提高可读性。

## 页面与交互

### 欢迎页

- 顶部显示日期和天气。
- Canvas 默认展示地球或上次选择的行星。
- 可切换八大行星并拖动观察角度。
- 用户可以直接修改称呼。
- 点击进入后，欢迎层淡出并启动首页入场编排。
- 欢迎页背景和行星选择会保存到本地偏好。

### 首页

- 顶部显示日期、天气和用户入口。
- 追更提醒只在近期确实有更新时出现。
- 主画面默认优先展示用户创建的内容。
- 下方“本周放映”最多展示三张卡片。
- 点击卡片会原地切换主画面，不立即离开首页。
- 点击主画面的“打开这页手记”进入详情。
- 桌面端支持方向键切换影像卡。

### 资料库

- 按类型筛选：全部、生活瞬间、观影手记、训练日志。
- 观影状态下可继续筛选：想看、待看、追更中、已看完、重看、搁置。
- 生活瞬间可按心情筛选。
- 搜索覆盖标题、备注、地点、同行者、训练动作、标签、影视原名、简介和演职员。
- 结果按日期分组，再按时间倒序排列。

### 编辑器

- 新建时可在三种记录类型间切换。
- 生活瞬间支持最多九份图片或视频、心情、回忆类型、地点、同行者、标签、天气和珍藏状态。
- 观影手记支持演示目录搜索、自动填充资料、观看状态、集数、下一集日期和提醒。
- 训练日志支持胸部、背部、下肢、肩部和手臂模板，组类型、重量、次数、RPE、休息和动作备注。
- 训练量、完成组数、总次数和估算 1RM 会实时计算。
- 编辑已有记录时先载入原值，再覆盖保存。

### 详情

- 生活瞬间优先展示媒体墙。
- 观影记录展示海报、状态、评分、进度和下一集提醒。
- 训练记录展示容量、完成组数、估算 1RM 和逐组表格。
- 连载中的番剧或剧集支持 `＋1 集` 快捷更新。
- 编辑和删除动作保留在详情上下文内。

### 个人空间

- 修改称呼、主题和欢迎页背景。
- 选择欢迎页行星。
- 设置演示天气、城市和天气类型。
- 导入或导出完整 JSON 备份。
- 清除示例记录或全部记录。

## 运行架构

该网页版是无构建步骤的传统多文件前端：

```text
index.html
  → storage.js   建立持久化层
  → catalog.js   建立影视目录接口
  → records.js   建立记录编辑和详情能力
  → planet.js    建立行星 Canvas
  → interface.js 启动应用和路由
```

脚本通过 `window` 暴露公共能力：

```javascript
window.JournalStorage  // 持久化、统计和备份
window.MovieCatalog    // 影视目录搜索与详情
window.SOLAR_PLANETS   // 八大行星定义
window.createPlanetStage
```

注意：当前工程没有模块系统或打包器，变量和函数运行在普通页面全局作用域中。后续重构时应保持加载顺序，或者一次性迁移到明确的模块结构。

## 数据持久化

### IndexedDB

- 数据库：`rizhi_journal_db`
- 版本：`1`
- Object Store：
  - `entries`：记录元数据，主键 `id`。
  - `media`：照片和视频 Blob，主键 `id`。
  - `meta`：初始化状态等元数据，主键 `key`。

### localStorage

- `rizhi_entries_v1`：记录镜像，不包含运行时 Object URL。
- `rizhi_initialized_v1`：初始化标记。
- `rizhi_user_name`：用户称呼。
- `rizhi_theme`：主题。
- `rizhi_welcome_bg`：欢迎页背景。
- `rizhi_weather_preset`：天气类型。
- `rizhi_weather_city`：天气城市。
- `rizhi_planet`：当前行星。

### 备份

`JournalStorage.exportBackup(entries, prefs)` 会导出：

- 应用名和备份版本。
- 导出时间。
- 用户偏好。
- 全部记录。
- 媒体 Data URL。

备份是 JSON 文件，媒体直接嵌入其中，因此文件可能较大。导入支持合并或替换模式。

## 核心数据结构

### 通用字段

```json
{
  "id": "唯一记录 ID",
  "kind": "moment | movie | gym",
  "date": "YYYY-MM-DD",
  "time": "HH:mm",
  "title": "记录标题",
  "note": "备注",
  "user": true,
  "createdAt": "ISO 时间",
  "updatedAt": "ISO 时间"
}
```

### 生活瞬间

```json
{
  "kind": "moment",
  "mood": "calm",
  "momentType": "散步",
  "location": "江边",
  "people": "自己",
  "tags": ["晚风", "散步"],
  "weather": "晴朗微风 · 18°C",
  "favorite": true,
  "attachments": [
    {
      "mediaId": "m_xxx",
      "type": "image/jpeg",
      "video": false,
      "size": 123456
    }
  ]
}
```

### 观影手记

```json
{
  "kind": "movie",
  "format": "番剧",
  "status": "追更中",
  "episode": "9",
  "totalEpisodes": "28",
  "nextEpisode": "10",
  "nextAirAt": "2026-12-07T23:00",
  "reminder": true,
  "stars": 5,
  "catalog": {
    "catalogId": "demo-frieren",
    "title": "葬送的芙莉莲",
    "originalTitle": "葬送のフリーレン",
    "year": "2023",
    "region": "日本",
    "genres": ["奇幻", "冒险", "治愈"],
    "overview": "作品简介",
    "cast": ["种崎敦美"],
    "coverUrl": "",
    "tone": ["#6b9177", "#192b39"],
    "posterMark": "旅"
  }
}
```

### 训练日志

```json
{
  "kind": "gym",
  "gymMode": "逐组记录",
  "minutes": 35,
  "intensity": "有点累",
  "sessionRpe": "7",
  "bodyWeight": "72",
  "summary": {
    "volume": 400,
    "sets": 1,
    "reps": 8,
    "top1rm": 63.3
  },
  "exercises": [
    {
      "name": "杠铃深蹲",
      "load": "总重量",
      "rest": 90,
      "note": "",
      "sets": [
        {
          "kg": 50,
          "reps": 8,
          "rpe": 8.5,
          "type": "正式"
        }
      ]
    }
  ]
}
```

## 影视目录接口

默认使用 `catalog.js` 内置演示数据，不依赖网络。

需要接入真实资料时，可在页面加载后配置：

```javascript
MovieCatalog.configure({
  baseUrl: "https://example.com",
  token: "optional-token"
});
```

接口约定：

```text
GET /api/catalog/search?q=关键词&type=可选类型
GET /api/catalog/items/:catalogId
```

远程请求失败时会回退到演示目录，不会阻塞本地记录。

## 无障碍与兼容性

- 使用 `lang="zh-CN"`。
- 主交互使用原生 `button`、`input`、`select`、`textarea` 和 `dialog`。
- 支持键盘焦点样式。
- 弹层通过 `dialog` 的 `cancel` 事件处理 Esc 关闭。
- 影像架支持方向键和 Enter。
- 支持 `prefers-reduced-motion`。
- 支持 `prefers-reduced-transparency`。
- 依赖现代 Chrome、Edge 或 Safari 的 Canvas、Pointer Events、IndexedDB、dialog 和 backdrop-filter。

## 验证记录

2026-11-30 已从独立目录完成浏览器自动验收：

```text
WEB BASELINE VERIFY PASS
```

验证内容：

- 桌面端 `1440 × 900` 与手机端 `390 × 844` 均可加载。
- 欢迎页行星 Canvas 非空。
- 桌面端和手机端首页都能进入。
- 影像架有内容，页面没有横向溢出。
- 图片资源没有未完成加载。
- 资料库可以打开并渲染记录。
- 详情弹层可以打开和关闭。
- 页面运行期间没有 JavaScript 页面错误。

在当前开发环境复跑需要使用 Codex 内置的 Playwright 模块：

```powershell
$env:NODE_PATH='C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node verify.cjs
```

## 当前边界

- 这是浏览器本地原型，不是已经上线的前后端系统。
- 天气是演示配置，不发送真实天气 API 请求。
- 影视目录默认是演示数据，真实接口需要自行提供。
- 没有账号、云同步、公开分享、社交互动、评论、点赞或排行榜。
- 没有跨设备同步。
- 媒体文件保存在当前浏览器，清理浏览器数据会丢失本地文件。
- 浏览器直接打开文件与通过 HTTP 服务器打开会形成不同存储来源。
- 当前目录不包含微信小程序的 WXML、WXSS 和页面代码。

## 后续调用建议

当要求“继续按网页版风格修改小程序”时，应先读取：

1. `README.md`
2. `AI_CONTEXT.md`
3. `index.html`
4. `journal.css`
5. 当前需要对齐页面的截图和对应 DOM/CSS

不要让小程序设计重新从空白开始，也不要把网页版误当成社交产品或普通任务管理工具。

