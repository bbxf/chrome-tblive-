// Popup 控制逻辑
let isCapturing = false;

document.addEventListener('DOMContentLoaded', async () => {
    const toggleBtn = document.getElementById('toggleBtn');
    const openDashboardBtn = document.getElementById('openDashboardBtn');
    const exportBtn = document.getElementById('exportBtn');
    const clearBtn = document.getElementById('clearBtn');
    const statusBadge = document.getElementById('statusBadge');
    const totalCountEl = document.getElementById('totalCount');
    const userCountEl = document.getElementById('userCount');

    // 更新统计信息
    async function updateStats() {
        try {
            const response = await chrome.runtime.sendMessage({ type: 'getAllComments' });
            if (response && response.success) {
                const comments = response.data;
                totalCountEl.textContent = comments.length;
                
                // 计算独立用户数
                const uniqueUsers = new Set(comments.map(c => c.sender));
                userCountEl.textContent = uniqueUsers.size;
                
                isCapturing = response.isCapturing || false;
                updateUI();
            }
        } catch (error) {
            console.error('获取统计信息失败:', error);
        }
    }

    // 更新界面状态
    function updateUI() {
        if (isCapturing) {
            toggleBtn.textContent = '停止捕获';
            toggleBtn.className = 'btn btn-danger';
            statusBadge.textContent = '运行中';
            statusBadge.className = 'status-badge status-active';
        } else {
            toggleBtn.textContent = '开始捕获';
            toggleBtn.className = 'btn btn-primary';
            statusBadge.textContent = '未启动';
            statusBadge.className = 'status-badge status-inactive';
        }
    }

    // 切换捕获状态
    toggleBtn.addEventListener('click', async () => {
        try {
            const tabs = await chrome.tabs.query({ 
                url: ['*://*.taobao.com/*', '*://*.tmall.com/*'] 
            });

            if (tabs.length === 0) {
                alert('请先打开淘宝直播页面');
                return;
            }

            const messageType = isCapturing ? 'stopCapture' : 'startCapture';
            
            // 先通知 background 更新状态
            await chrome.runtime.sendMessage({ type: messageType });
            
            // 向所有标签页发送消息
            let successCount = 0;
            for (const tab of tabs) {
                try {
                    await chrome.tabs.sendMessage(tab.id, { type: messageType });
                    successCount++;
                } catch (e) {
                    // "Receiving end does not exist" 是正常情况（content script 未注入或已卸载）
                    // 静默跳过，不显示错误
                    if (!e.message.includes('Receiving end does not exist')) {
                        console.warn(`向标签页 ${tab.id} 发送消息失败:`, e.message);
                    }
                }
            }

            if (successCount === 0 && tabs.length > 0) {
                // 所有标签页都失败，尝试重新注入 content script
                console.log('所有标签页连接失败，尝试重新注入...');
                for (const tab of tabs) {
                    try {
                        await chrome.scripting.executeScript({
                            target: { tabId: tab.id },
                            files: ['content.js']
                        });
                        await chrome.tabs.sendMessage(tab.id, { type: messageType });
                        successCount++;
                    } catch (e) {
                        console.warn(`标签页 ${tab.id} 重新注入失败:`, e.message);
                    }
                }
            }

            isCapturing = !isCapturing;
            updateUI();
            updateStats();
            
            // 显示友好提示
            const actionText = messageType === 'startCapture' ? '开始' : '停止';
            if (successCount > 0) {
                console.log(`✓ 已向 ${successCount} 个标签页发送${actionText}捕获命令`);
            } else {
                console.warn('️ 未能连接到任何淘宝直播标签页，请确认页面已加载完成');
            }
        } catch (error) {
            console.error('切换捕获状态失败:', error);
            alert('操作失败: ' + error.message);
        }
    });

    // 打开可视化大屏
    openDashboardBtn.addEventListener('click', async () => {
        const url = chrome.runtime.getURL('dashboard.html');
        await chrome.windows.create({
            url: url,
            type: 'popup',
            width: 1400,
            height: 900
        });
    });

    // 导出 Excel
    exportBtn.addEventListener('click', async () => {
        try {
            const response = await chrome.runtime.sendMessage({ type: 'getAllComments' });
            if (!response || !response.success || response.data.length === 0) {
                alert('没有数据可导出');
                return;
            }

            // 调用 dashboard 的导出功能（通过创建临时窗口）
            const comments = response.data;
            exportToExcel(comments);
        } catch (error) {
            console.error('导出失败:', error);
            alert('导出失败: ' + error.message);
        }
    });

    // 清空数据
    clearBtn.addEventListener('click', async () => {
        if (!confirm('确定要清空所有弹幕数据吗？')) {
            return;
        }

        try {
            await chrome.runtime.sendMessage({ type: 'clearComments' });
            updateStats();
            alert('数据已清空');
        } catch (error) {
            console.error('清空数据失败:', error);
        }
    });

    // Excel/CSV 导出函数
    function exportToExcel(comments) {
        try {
            // 准备 CSV 数据（兼容所有浏览器，无需外部依赖）
            const BOM = '\uFEFF'; // UTF-8 BOM，确保 Excel 正确识别中文
            const headers = ['时间', '用户', '用户Token', '内容', '直播间ID', '完整时间戳'];
            
            const rows = comments.map(c => [
                c.time,
                c.sender,
                c.userToken,
                '"' + c.content.replace(/"/g, '""') + '"', // 转义引号
                c.liveId,
                new Date(c.timestamp).toLocaleString('zh-CN')
            ]);
            
            const csvContent = BOM + 
                headers.join(',') + '\n' + 
                rows.map(row => row.join(',')).join('\n');
            
            // 创建 Blob 并下载
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
            link.href = URL.createObjectURL(blob);
            link.download = `淘宝直播弹幕_${timestamp}.csv`;
            link.click();
            URL.revokeObjectURL(link.href);
            
            alert(`✓ 已导出 ${comments.length} 条弹幕为 CSV 格式\n\n提示：CSV 文件可用 Excel 直接打开。如需 .xlsx 格式，请使用项目中的 excel_export_host.py 脚本转换。`);
        } catch (error) {
            console.error('导出失败:', error);
            alert('导出失败: ' + error.message);
        }
    }

    // 初始化
    updateStats();
    
    // 定时更新统计
    setInterval(updateStats, 3000);
});
