// Background service worker
console.log('[Background] Service worker loaded');

// 全局状态
let isCapturing = false;
let allComments = []; // 存储所有弹幕数据
const MAX_COMMENTS = 10000; // 最大存储数量

// 监听插件图标点击（打开可视化大屏）
chrome.action.onClicked.addListener(async () => {
    const url = chrome.runtime.getURL('dashboard.html');
    await chrome.windows.create({
        url: url,
        type: 'popup',
        width: 1400,
        height: 900
    });
});

// 监听来自 content script 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'startCapture') {
        isCapturing = true;
        allComments = [];
        sendResponse({ success: true });
        return true;
    }
    
    if (message.type === 'stopCapture') {
        isCapturing = false;
        sendResponse({ success: true });
        return true;
    }

    if (message.type === 'newComments') {
        if (!isCapturing) {
            sendResponse({ success: false, error: '未开始捕获' });
            return true;
        }

        const newComments = message.data;
        
        // 添加到全局存储
        allComments.push(...newComments);
        
        // 限制存储数量
        if (allComments.length > MAX_COMMENTS) {
            allComments = allComments.slice(-MAX_COMMENTS);
        }

        // 广播到所有打开的 dashboard 窗口
        chrome.runtime.sendMessage({
            type: 'danmuUpdate',
            data: newComments
        }).catch(() => {
            // 忽略没有接收者的错误
        });

        sendResponse({ success: true });
        return true;
    }

    if (message.type === 'getAllComments') {
        sendResponse({ 
            success: true, 
            data: allComments,
            isCapturing: isCapturing
        });
        return true;
    }

    if (message.type === 'clearComments') {
        allComments = [];
        sendResponse({ success: true });
        return true;
    }

    return true;
});

// 保持 service worker 活跃
function keepAlive() {
    chrome.runtime.getPlatformInfo(() => {});
    setTimeout(keepAlive, 25000);
}
keepAlive();
