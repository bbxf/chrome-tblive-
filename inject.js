// 检查是否已经注入
if (window.hasOwnProperty('__TAOBAO_DANMU_INJECT_LOADED__')) {
    console.log('[Inject] 已加载，跳过');
} else {
    window.__TAOBAO_DANMU_INJECT_LOADED__ = true;

    console.log('[Inject] Inject script loaded');

    // 初始化全局对象
    window.__DANMU_HELPER__ = {
        processedMessages: new Set(),
        maxProcessedMessages: 2000
    };

    // 处理 JSONP 响应数据
    window.__processJSONPResponse = function(data) {
        try {
            if (!data || !data.data) {
                return;
            }

            // 从不同数据结构中提取评论
            let comments = [];
            if (data.data.commentList) {
                comments = data.data.commentList;
            } else if (data.data.comments) {
                comments = data.data.comments;
            } else if (data.data.result && data.data.result.commentList) {
                comments = data.data.result.commentList;
            } else if (Array.isArray(data.data)) {
                comments = data.data;
            }

            if (!comments || comments.length === 0) {
                return;
            }

            // 标准化评论数据
            const normalizedComments = comments.map(comment => {
                // 提取用户token
                let userToken = '';
                if (comment.renders && comment.renders.userToken) {
                    userToken = comment.renders.userToken;
                } else if (comment.userToken) {
                    userToken = comment.userToken;
                } else if (comment.userId) {
                    userToken = comment.userId;
                } else if (comment.publisherId) {
                    userToken = comment.publisherId;
                }

                // 提取直播间ID
                let liveId = '';
                if (comment.renders && comment.renders.liveId) {
                    liveId = comment.renders.liveId;
                }

                return {
                    content: comment.content || comment.message || '',
                    nick: comment.userNick || comment.tbNick || comment.publisherNick || '',
                    userId: userToken,
                    time: comment.timestamp || comment.gmtCreate || Date.now(),
                    liveId: liveId
                };
            }).filter(comment => comment.content && comment.content.trim());

            // 发送到 content script
            if (normalizedComments.length > 0) {
                window.postMessage({
                    type: 'newComments',
                    data: normalizedComments
                }, '*');
            }
        } catch (error) {
            console.error('[Inject] 处理数据出错:', error);
        }
    };

    // 创建回调代理
    window.__createCallbackProxy = function(callbackName) {
        const originalCallback = window[callbackName];
        window[callbackName] = function(data) {
            if (originalCallback) {
                originalCallback(data);
            }
            window.__processJSONPResponse(data);
        };
    };

    // 监听 DOM 变化，捕获新的 JSONP 请求
    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            mutation.addedNodes.forEach((node) => {
                if (node.tagName === 'SCRIPT') {
                    const src = node.src;
                    if (src && src.includes('mtop.taobao.iliad.comment.query.latest')) {
                        // 提取 callback 参数
                        const match = src.match(/callback=(mtopjsonp\d+)/);
                        if (match) {
                            const callbackName = match[1];
                            const injectScript = document.createElement('script');
                            injectScript.textContent = `window.__createCallbackProxy('${callbackName}');`;
                            document.head.appendChild(injectScript);
                            injectScript.remove();
                        }
                    }
                }
            });
        });
    });

    observer.observe(document, {
        childList: true,
        subtree: true
    });

    // 拦截 createElement
    const originalCreateElement = document.createElement;
    document.createElement = function(tagName) {
        const element = originalCreateElement.call(document, tagName);
        if (tagName.toLowerCase() === 'script') {
            const originalSetAttribute = element.setAttribute;
            element.setAttribute = function(name, value) {
                if (name === 'src' && value.includes('mtop.taobao.iliad.comment.query.latest')) {
                    const match = value.match(/callback=(mtopjsonp\d+)/);
                    if (match) {
                        const callbackName = match[1];
                        setTimeout(() => {
                            window.__createCallbackProxy(callbackName);
                        }, 0);
                    }
                }
                return originalSetAttribute.call(this, name, value);
            };
        }
        return element;
    };

    console.log('[Inject] Initialization complete');
}
