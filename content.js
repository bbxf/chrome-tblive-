// 检查是否已经注入
if (window.hasOwnProperty('__TAOBAO_DANMU_MONITOR_LOADED__')) {
    console.log('[Content] 脚本已注入，跳过');
} else {
    window.__TAOBAO_DANMU_MONITOR_LOADED__ = true;

    console.log('[Content] Content script loaded');

    // 全局状态
    const state = {
        isCapturing: false,
        processedMessageIds: new Set(),
        maxProcessedMessages: 2000
    };

    // 生成消息唯一ID
    function generateMessageId(comment) {
        return `${comment.content}_${comment.time}_${comment.nick || comment.userId}`;
    }

    // 清理过期消息ID
    function cleanupProcessedMessages() {
        if (state.processedMessageIds.size > state.maxProcessedMessages) {
            const messagesArray = Array.from(state.processedMessageIds);
            const keepMessages = messagesArray.slice(-1000);
            state.processedMessageIds.clear();
            keepMessages.forEach(id => state.processedMessageIds.add(id));
        }
    }

    // 格式化时间戳
    function formatTimestamp(timestamp) {
        const date = new Date(parseInt(timestamp));
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        const seconds = date.getSeconds().toString().padStart(2, '0');
        return `${hours}:${minutes}:${seconds}`;
    }

    // 处理评论数据
    function processComments(comments) {
        if (!state.isCapturing) {
            return;
        }

        if (!Array.isArray(comments)) {
            console.error('[Content] 无效的评论数据格式');
            return;
        }

        const newComments = [];

        comments.forEach(comment => {
            if (!comment || !comment.content) return;

            const messageId = generateMessageId(comment);
            if (state.processedMessageIds.has(messageId)) {
                return;
            }

            state.processedMessageIds.add(messageId);
            cleanupProcessedMessages();

            // 构造标准化消息对象
            const message = {
                content: comment.content.trim(),
                sender: comment.nick || comment.userNick || comment.publisherNick || '未知用户',
                userToken: comment.userId || comment.userToken || comment.publisherId || '',
                time: formatTimestamp(comment.time || comment.timestamp || Date.now()),
                timestamp: parseInt(comment.time || comment.timestamp || Date.now()),
                liveId: comment.liveId || ''
            };

            newComments.push(message);
        });

        // 批量发送到 background
        if (newComments.length > 0) {
            chrome.runtime.sendMessage({
                type: 'newComments',
                data: newComments
            }).catch(error => {
                console.error('[Content] 发送消息失败:', error);
            });
        }
    }

    // 注入脚本到页面上下文
    function injectScript() {
        if (document.getElementById('taobao-danmu-monitor-inject')) {
            return;
        }

        const script = document.createElement('script');
        script.id = 'taobao-danmu-monitor-inject';
        script.src = chrome.runtime.getURL('inject.js');
        script.onload = () => {
            console.log('[Content] Inject script loaded');
            script.remove();
        };
        script.onerror = (error) => {
            console.error('[Content] Inject script failed:', error);
            script.remove();
        };
        (document.head || document.documentElement).appendChild(script);
    }

    // 监听来自 background 的消息
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'startCapture') {
            state.isCapturing = true;
            state.processedMessageIds.clear();
            sendResponse({ success: true });
        }
        else if (message.type === 'stopCapture') {
            state.isCapturing = false;
            sendResponse({ success: true });
        }
        
        return true;
    });

    // 监听来自页面注入脚本的消息
    window.addEventListener('message', event => {
        if (event.source !== window) return;
        
        if (event.data.type === 'newComments' && event.data.data) {
            processComments(event.data.data);
        }
    });

    // 延迟注入，等待页面加载
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(injectScript, 1500);
        });
    } else {
        setTimeout(injectScript, 1500);
    }

    console.log('[Content] Initialization complete');
}
