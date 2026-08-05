// Dashboard 控制逻辑
let allComments = [];
let userStats = {};
let isCapturing = false;
let recentMessages = [];

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
    // 绑定按钮事件（替代 inline onclick）
    document.getElementById('toggleCaptureBtn').addEventListener('click', toggleCapture);
    document.getElementById('exportExcelBtn').addEventListener('click', exportExcel);
    document.getElementById('clearDataBtn').addEventListener('click', clearData);
    
    await loadExistingData();
    setInterval(updateRealtimeStats, 5000);
});

// 加载已有数据
async function loadExistingData() {
    try {
        const response = await chrome.runtime.sendMessage({ type: 'getAllComments' });
        if (response && response.success) {
            allComments = response.data;
            isCapturing = response.isCapturing || false;
            
            // 重建用户统计
            userStats = {};
            allComments.forEach(comment => {
                if (!userStats[comment.sender]) {
                    userStats[comment.sender] = 0;
                }
                userStats[comment.sender]++;
            });

            updateDisplay();
            updateConnectionStatus(isCapturing);
        }
    } catch (error) {
        console.error('加载数据失败:', error);
    }
}

// 监听来自 background 的实时更新
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'danmuUpdate') {
        const newComments = message.data;
        
        // 添加到全局数据
        allComments.push(...newComments);
        
        // 限制存储数量
        if (allComments.length > 10000) {
            allComments = allComments.slice(-10000);
        }

        // 更新用户统计
        newComments.forEach(comment => {
            if (!userStats[comment.sender]) {
                userStats[comment.sender] = 0;
            }
            userStats[comment.sender]++;
        });

        // 更新最近消息
        newComments.forEach(() => {
            recentMessages.push(Date.now());
        });
        recentMessages = recentMessages.filter(time => Date.now() - time < 60000);

        updateDisplay();
    }
    
    return true;
});

// 切换捕获状态
async function toggleCapture() {
    try {
        const tabs = await chrome.tabs.query({ 
            url: ['*://*.taobao.com/*', '*://*.tmall.com/*'] 
        });

        if (tabs.length === 0) {
            showToast('请先打开淘宝直播页面', 'warning');
            return;
        }

        const messageType = isCapturing ? 'stopCapture' : 'startCapture';
        
        let successCount = 0;
        for (const tab of tabs) {
            try {
                await chrome.tabs.sendMessage(tab.id, { type: messageType });
                successCount++;
            } catch (e) {
                // "Receiving end does not exist" 是正常情况，静默跳过
                if (!e.message.includes('Receiving end does not exist')) {
                    console.warn(`发送消息失败:`, e.message);
                }
            }
        }

        // 如果全部失败，尝试重新注入
        if (successCount === 0 && tabs.length > 0) {
            for (const tab of tabs) {
                try {
                    await chrome.scripting.executeScript({
                        target: { tabId: tab.id },
                        files: ['content.js']
                    });
                    await chrome.tabs.sendMessage(tab.id, { type: messageType });
                    successCount++;
                } catch (e) {
                    // 忽略重新注入失败
                }
            }
        }

        isCapturing = !isCapturing;
        
        if (!isCapturing) {
            // 停止时清空本地数据
            allComments = [];
            userStats = {};
            recentMessages = [];
        }

        updateConnectionStatus(isCapturing);
        updateDisplay();
        
        showToast(isCapturing ? '✓ 开始捕获' : '已停止捕获', 'success');
    } catch (error) {
        console.error('切换失败:', error);
        showToast('操作失败: ' + error.message, 'error');
    }
}

// 更新连接状态显示
function updateConnectionStatus(active) {
    const indicator = document.getElementById('statusIndicator');
    const btnText = document.getElementById('captureBtnText');
    
    if (active) {
        indicator.className = 'status-indicator status-active';
        btnText.textContent = '停止捕获';
    } else {
        indicator.className = 'status-indicator status-inactive';
        btnText.textContent = '开始捕获';
    }
}

// 更新显示
function updateDisplay() {
    updateStats();
    updateUserList();
    renderDanmuList();
}

// 渲染弹幕列表
function renderDanmuList() {
    const list = document.getElementById('danmuList');
    const filterText = document.getElementById('filterInput').value.toLowerCase();
    
    const filtered = allComments.filter(d => 
        d.content.toLowerCase().includes(filterText) || 
        d.sender.toLowerCase().includes(filterText)
    );

    if (filtered.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/>
                </svg>
                <p>${allComments.length === 0 ? '等待开始捕获...' : '没有找到匹配的弹幕'}</p>
            </div>
        `;
        return;
    }

    // 只显示最近的100条
    const displayData = filtered.slice(-100).reverse();
    
    list.innerHTML = displayData.map(danmu => `
        <div class="danmu-item">
            <div class="danmu-header">
                <span class="danmu-user">${escapeHtml(danmu.sender)}</span>
                <span class="danmu-time">${danmu.time}</span>
            </div>
            <div class="danmu-content">${escapeHtml(danmu.content)}</div>
        </div>
    `).join('');
}

// 更新统计信息
function updateStats() {
    document.getElementById('totalCount').textContent = allComments.length;
    document.getElementById('userCount').textContent = Object.keys(userStats).length;
    document.getElementById('recentCount').textContent = recentMessages.length;
    
    if (allComments.length > 0) {
        const lastComment = allComments[allComments.length - 1];
        const lastTime = new Date(lastComment.timestamp);
        document.getElementById('lastUpdate').textContent = lastTime.toLocaleTimeString();
        
        // 更新直播间ID
        if (lastComment.liveId) {
            document.getElementById('liveIdDisplay').textContent = lastComment.liveId;
        }
        
        // 计算平均间隔（最近10条）
        if (allComments.length >= 2) {
            const recent = allComments.slice(-10);
            const times = recent.map(d => d.timestamp);
            const intervals = [];
            for (let i = 1; i < times.length; i++) {
                intervals.push(times[i] - times[i-1]);
            }
            if (intervals.length > 0) {
                const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
                document.getElementById('avgInterval').textContent = (avg / 1000).toFixed(1) + '秒';
            }
        }
    }
}

// 更新实时统计
function updateRealtimeStats() {
    recentMessages = recentMessages.filter(time => Date.now() - time < 60000);
    document.getElementById('recentCount').textContent = recentMessages.length;
}

// 更新用户列表
function updateUserList() {
    const userList = document.getElementById('userList');
    const sorted = Object.entries(userStats)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20);

    if (sorted.length === 0) {
        userList.innerHTML = '<div class="empty-state" style="padding: 20px;"><p style="font-size: 12px;">暂无数据</p></div>';
        return;
    }

    userList.innerHTML = sorted.map(([user, count]) => `
        <div class="user-item">
            <span class="user-name">${escapeHtml(user)}</span>
            <span class="user-count">${count}</span>
        </div>
    `).join('');
}

// 导出 CSV（无需外部依赖）
function exportExcel() {
    if (allComments.length === 0) {
        showToast('没有数据可导出', 'warning');
        return;
    }

    try {
        // 准备 CSV 数据
        const BOM = '\uFEFF';
        const headers = ['时间', '用户', '用户Token', '内容', '直播间ID', '完整时间戳'];
        
        const rows = allComments.map(c => [
            c.time,
            c.sender,
            c.userToken,
            '"' + c.content.replace(/"/g, '""') + '"',
            c.liveId,
            new Date(c.timestamp).toLocaleString('zh-CN')
        ]);
        
        const csvContent = BOM + 
            headers.join(',') + '\n' + 
            rows.map(row => row.join(',')).join('\n');
        
        // 下载文件
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        link.href = URL.createObjectURL(blob);
        link.download = `淘宝直播弹幕_${timestamp}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
        
        showToast(`✓ 已导出 ${allComments.length} 条弹幕为 CSV`, 'success');
    } catch (error) {
        console.error('导出失败:', error);
        showToast('导出失败: ' + error.message, 'error');
    }
}

// 清空数据
async function clearData() {
    if (!confirm('确定要清空所有弹幕数据吗？')) {
        return;
    }

    try {
        await chrome.runtime.sendMessage({ type: 'clearComments' });
        allComments = [];
        userStats = {};
        recentMessages = [];
        updateDisplay();
        showToast('数据已清空', 'success');
    } catch (error) {
        console.error('清空失败:', error);
        showToast('清空失败: ' + error.message, 'error');
    }
}

// HTML 转义
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 显示提示
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.style.background = type === 'success' ? '#28a745' : 
                            type === 'error' ? '#dc3545' : 
                            type === 'warning' ? '#ffc107' : '#667eea';
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// 搜索过滤
document.getElementById('filterInput').addEventListener('input', function() {
    renderDanmuList();
});
