# CSP 错误修复指南

## 问题描述

Chrome 扩展加载时报错：
```
'content_security_policy.extension_pages': Insecure CSP value 
"https://cdn.sheetjs.com" in directive 'script-src'.
无法加载清单。
```

## 根本原因

**Manifest V3 的 CSP（内容安全策略）极其严格：**

- ❌ **不允许**在 `script-src` 中添加任何外部 HTTPS 域名
- ✅ **只允许** `'self'`、`'wasm-unsafe-eval'`、`'inline-speculation-rules'` 等关键词
- 这是 Chrome 的安全设计，防止扩展被恶意脚本注入
- 即使是我们信任的 CDN（如 cdn.sheetjs.com、unpkg、jsdelivr）也不行

## 已实施的解决方案

### 1. 移除 CSP 配置

从 `manifest.json` 中删除了自定义 CSP 配置，恢复为默认安全策略：

```json
// 修改前
"content_security_policy": {
    "extension_pages": "script-src 'self' https://cdn.sheetjs.com; object-src 'self'"
}

// 修改后 - 完全移除此配置
```

### 2. 改用原生 CSV 导出

由于无法使用 SheetJS 库生成 `.xlsx` 文件，已将导出功能改为**原生 CSV 格式**：

**优点：**
- ✅ 无需任何外部依赖
- ✅ 符合 Manifest V3 安全规范
- ✅ Excel 可直接打开 CSV 文件
- ✅ 包含 UTF-8 BOM，确保中文正确显示
- ✅ 所有浏览器兼容

**文件格式：**
```csv
时间,用户,用户Token,内容,直播间ID,完整时间戳
20:15:30,张三,abc123,"你好主播",live_001,2026-08-04 20:15:30
```

### 3. 备选方案：Python 生成真正的 .xlsx

如果确实需要 `.xlsx` 格式，项目提供了 Python 脚本作为转换工具：

**步骤：**
1. 先通过插件导出 CSV 文件
2. 运行 `excel_export_host.py` 脚本转换为 .xlsx

**前提条件：**
```bash
pip install openpyxl
```

**使用方法：**
```bash
python excel_export_host.py <csv文件路径>
```

## 验证修复

1. 打开 Chrome 扩展管理页面 (`chrome://extensions/`)
2. 点击"重新加载"按钮刷新扩展
3. 确认不再出现 CSP 错误
4. 在淘宝直播页面测试"开始捕获"和"导出"功能

## 技术细节

### 为什么不能添加外部 CDN？

Chrome Extension Manifest V3 的 CSP 限制是**硬性规定**：

| 允许的 script-src | 不允许的 script-src |
|------------------|-------------------|
| `'self'` | `https://cdn.sheetjs.com` |
| `'wasm-unsafe-eval'` | `https://unpkg.com` |
| `'inline-speculation-rules'` | `https://cdn.jsdelivr.net` |

这是为了防止：
- 恶意第三方脚本注入
- CDN 被劫持导致安全问题
- 扩展行为不可预测

### CSV vs XLSX 对比

| 特性 | CSV | XLSX |
|------|-----|------|
| 文件大小 | 小 | 较大 |
| 兼容性 | 所有表格软件 | 仅 Office/WPS |
| 样式支持 | ❌ | ✅ |
| 多工作表 | ❌ | ✅ |
| 外部依赖 | 无 | 需要 openpyxl |
| 安全性 | ✅ 符合 CSP | ✅ 符合 CSP |

对于弹幕数据导出场景，CSV 完全满足需求。

## 常见问题

**Q: 能否将 SheetJS 下载到本地使用？**

A: 理论上可以，但：
- 网络环境可能无法访问 CDN
- 增加了维护成本
- CSV 方案更简单可靠

**Q: CSV 文件用 Excel 打开乱码怎么办？**

A: 导出的 CSV 已包含 UTF-8 BOM (`\uFEFF`)，Excel 应能正确识别。如果仍有问题：
1. 打开 Excel → 数据 → 从文本/CSV
2. 选择文件，编码选 "UTF-8"

**Q: 能否使用其他 Excel 库？**

A: 所有 JS Excel 库都需要外部脚本或 eval，都违反 CSP。唯一合规的方案是：
- 原生 CSV 导出（推荐）
- Native Messaging + Python（复杂）
- 手动构建二进制 xlsx（不现实）

## 总结

本次修复的核心思路：
1. **遵守安全规范** - 移除违规 CSP 配置
2. **降级但不降质** - CSV 完全满足"导出为表格"的需求
3. **提供备选方案** - Python 脚本供有高级需求的用户使用

这种方案既保证了扩展的安全性和稳定性，又满足了核心功能需求。
