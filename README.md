# 淘宝直播弹幕监控助手

一个纯前端 Chrome 扩展，用于实时监控淘宝直播间弹幕，支持可视化展示和 Excel 导出。

## ✨ 功能特性

- 🎯 **实时弹幕捕获**：自动拦截淘宝直播 API 请求，提取弹幕数据
- 📊 **可视化大屏**：美观的实时监控界面，显示弹幕列表、用户排行、统计数据
- 📈 **数据分析**：活跃用户统计、弹幕频率分析、时间间隔计算
- 📥 **Excel 导出**：一键导出所有弹幕数据为 .xlsx 格式（含时间、用户、内容、直播间ID等字段）
- 🔍 **搜索过滤**：支持按用户名或内容快速筛选弹幕
- 💾 **本地存储**：纯前端方案，无需外部服务器，数据保存在浏览器内存中

## 📦 安装方法

1. 打开 Chrome 浏览器，访问 `chrome://extensions/`
2. 开启右上角的"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择本项目的 `taobao-danmu-monitor` 文件夹
5. 安装完成后，工具栏会出现插件图标

## 🚀 使用步骤

### 开始捕获弹幕

1. 打开淘宝直播页面（任意直播间）
2. 点击插件图标，在弹窗中点击 **"开始捕获"** 按钮
3. 返回直播页面，等待弹幕数据流入

### 查看可视化大屏

**方式一**：点击插件弹窗中的 **"打开可视化大屏"** 按钮  
**方式二**：直接点击浏览器工具栏的插件图标

大屏功能：
- 实时弹幕滚动列表（最新100条）
- 活跃用户排行榜（Top 20）
- 实时统计数据（总弹幕数、用户数、最近1分钟数量、平均间隔）
- 搜索框快速过滤弹幕

### 导出 Excel 表格

1. 在插件弹窗或可视化大屏中点击 **"导出 Excel"** 按钮
2. 自动生成 `.xlsx` 文件并下载
3. 文件名格式：`淘宝直播弹幕_YYYY-MM-DD_HH-mm-ss.xlsx`

导出字段包括：
- 时间（HH:MM:SS）
- 用户昵称
- 用户Token
- 弹幕内容
- 直播间ID
- 完整时间戳

### 清空数据

点击 **"清空数据"** 按钮可清除所有已捕获的弹幕记录。

## 🏗️ 技术架构

```
taobao-danmu-monitor/
├── manifest.json          # Chrome 扩展清单（Manifest V3）
├── background.js          # Service Worker，管理全局数据和消息通信
├── content.js             # 内容脚本，注入到淘宝页面
├── inject.js              # 页面上下文脚本，拦截 JSONP 回调
├── popup.html/js          # 插件弹窗界面和控制逻辑
├── dashboard.html/js      # 可视化大屏界面和控制逻辑
└── icons/                 # 插件图标资源
```

### 工作流程

1. **inject.js** 在淘宝直播页面中拦截 `mtop.taobao.iliad.comment.query.latest` API 的 JSONP 回调
2. 提取评论数据后通过 `window.postMessage` 发送给 **content.js**
3. **content.js** 去重后批量发送给 **background.js**
4. **background.js** 存储所有弹幕数据，并广播给打开的 **dashboard.html** 窗口
5. 用户可通过弹窗或大屏查看数据、导出 Excel

## ⚠️ 注意事项

- 本插件为纯前端方案，**不需要 Python 后端或 WebSocket 服务器**
- 数据存储在浏览器内存中，关闭标签页后数据会丢失（如需持久化可自行修改）
- 最大存储 10,000 条弹幕，超出后自动清理最早的数据
- 仅在 `*.taobao.com` 和 `*.tmall.com` 域名下生效
- 需要允许插件访问这些网站的权限

## 🔧 开发说明

### 依赖库

- **SheetJS (xlsx)**：通过 CDN 加载，用于 Excel 文件生成
  - CDN: `https://cdn.sheetjs.com/xlsx-0.20.0/package/dist/xlsx.full.min.js`

### 本地调试

1. 修改代码后，在 `chrome://extensions/` 页面点击插件的"刷新"按钮
2. 打开 Chrome 开发者工具（F12）查看 Console 日志
3. 各脚本日志前缀：
   - `[Content]` - content.js
   - `[Inject]` - inject.js
   - `[Background]` - background.js

## 📝 版本历史

- **v2.0**（当前版本）
  - 移除 WebSocket 依赖，改为纯前端方案
  - 新增 Excel 导出功能（替代原有 CSV）
  - 优化可视化大屏 UI
  - 改进消息去重机制

- **v1.0**（原始版本）
  - 基于 WebSocket 连接 Python 后端
  - 仅支持 CSV 导出
  - 简单的弹窗界面

## 📄 许可证

本项目仅供学习和个人使用。
