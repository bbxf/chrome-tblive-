/**
 * 弹幕监控功能测试脚本
 * 用于验证核心数据处理逻辑
 * 使用方法：在浏览器控制台或 Node.js 环境中运行
 */

// ============================================
// 1. 消息去重测试
// ============================================
function testDeduplication() {
    console.log('\n=== 测试1: 消息去重机制 ===');
    
    const processedIds = new Set();
    const maxProcessed = 2000;
    
    function generateMessageId(comment) {
        return `${comment.content}_${comment.time}_${comment.nick || comment.userId}`;
    }
    
    function cleanupProcessedMessages() {
        if (processedIds.size > maxProcessed) {
            const messagesArray = Array.from(processedIds);
            const keepMessages = messagesArray.slice(-1000);
            processedIds.clear();
            keepMessages.forEach(id => processedIds.add(id));
        }
    }
    
    // 测试用例1: 相同消息应该被去重
    const comment1 = {
        content: '这个产品不错',
        time: 1691234567890,
        nick: '用户A'
    };
    
    const id1 = generateMessageId(comment1);
    const isDuplicate1 = processedIds.has(id1);
    processedIds.add(id1);
    
    const id1_again = generateMessageId(comment1);
    const isDuplicate2 = processedIds.has(id1_again);
    
    console.log('✓ 首次消息:', !isDuplicate1 ? '通过' : '失败');
    console.log('✓ 重复检测:', isDuplicate2 ? '通过' : '失败');
    
    // 测试用例2: 不同消息不应被去重
    const comment2 = {
        content: '价格有点贵',
        time: 1691234568000,
        nick: '用户B'
    };
    
    const id2 = generateMessageId(comment2);
    const isDuplicate3 = processedIds.has(id2);
    
    console.log('✓ 不同消息:', !isDuplicate3 ? '通过' : '失败');
    
    // 测试用例3: 清理机制
    for (let i = 0; i < 2500; i++) {
        processedIds.add(`test_${i}`);
    }
    cleanupProcessedMessages();
    console.log('✓ 清理后数量:', processedIds.size <= 1000 ? `通过 (${processedIds.size})` : '失败');
}

// ============================================
// 2. 时间格式化测试
// ============================================
function testTimeFormatting() {
    console.log('\n=== 测试2: 时间格式化 ===');
    
    function formatTimestamp(timestamp) {
        const date = new Date(parseInt(timestamp));
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        const seconds = date.getSeconds().toString().padStart(2, '0');
        return `${hours}:${minutes}:${seconds}`;
    }
    
    // 测试用例
    const testCases = [
        { input: 1691234567890, expected: /^\d{2}:\d{2}:\d{2}$/ },
        { input: Date.now(), expected: /^\d{2}:\d{2}:\d{2}$/ }
    ];
    
    testCases.forEach((tc, idx) => {
        const result = formatTimestamp(tc.input);
        const passed = tc.expected.test(result);
        console.log(`✓ 用例${idx + 1}:`, passed ? `通过 (${result})` : '失败');
    });
}

// ============================================
// 3. 评论数据标准化测试
// ============================================
function testCommentNormalization() {
    console.log('\n=== 测试3: 评论数据标准化 ===');
    
    function normalizeComment(comment) {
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
    }
    
    // 测试用例1: 完整数据
    const comment1 = {
        content: '测试消息1',
        userNick: '张三',
        userId: 'user123',
        timestamp: 1691234567890,
        renders: {
            liveId: 'live456',
            userToken: 'token789'
        }
    };
    
    const normalized1 = normalizeComment(comment1);
    console.log('✓ 完整数据:', 
        normalized1.content === '测试消息1' && 
        normalized1.nick === '张三' && 
        normalized1.userId === 'token789' &&
        normalized1.liveId === 'live456' ? '通过' : '失败');
    
    // 测试用例2: 缺失字段（降级处理）
    const comment2 = {
        message: '测试消息2',
        tbNick: '李四',
        publisherId: 'user456',
        gmtCreate: 1691234568000
    };
    
    const normalized2 = normalizeComment(comment2);
    console.log('✓ 降级处理:', 
        normalized2.content === '测试消息2' && 
        normalized2.nick === '李四' && 
        normalized2.userId === 'user456' ? '通过' : '失败');
    
    // 测试用例3: 空内容过滤
    const comment3 = { content: '' };
    const normalized3 = normalizeComment(comment3);
    console.log('✓ 空内容处理:', normalized3.content === '' ? '通过' : '失败');
}

// ============================================
// 4. Excel 导出数据结构测试
// ============================================
function testExcelExportStructure() {
    console.log('\n=== 测试4: Excel 导出数据结构 ===');
    
    const mockComments = [
        {
            content: '这个颜色好看',
            sender: '买家A',
            userToken: 'token001',
            time: '19:30:15',
            timestamp: 1691234567890,
            liveId: 'live123'
        },
        {
            content: '多少钱？',
            sender: '买家B',
            userToken: 'token002',
            time: '19:30:20',
            timestamp: 1691234572000,
            liveId: 'live123'
        }
    ];
    
    // 模拟 Excel 导出的数据转换
    const excelData = mockComments.map(c => ({
        '时间': c.time,
        '用户': c.sender,
        '用户Token': c.userToken,
        '内容': c.content,
        '直播间ID': c.liveId,
        '时间戳': new Date(c.timestamp).toLocaleString('zh-CN')
    }));
    
    console.log('✓ 数据条数:', excelData.length === 2 ? '通过' : '失败');
    console.log('✓ 字段数量:', Object.keys(excelData[0]).length === 6 ? '通过' : '失败');
    console.log('✓ 字段名称:', 
        excelData[0].hasOwnProperty('时间') &&
        excelData[0].hasOwnProperty('用户') &&
        excelData[0].hasOwnProperty('内容') ? '通过' : '失败');
    
    console.log('\n示例数据:');
    console.table(excelData);
}

// ============================================
// 5. 用户统计计算测试
// ============================================
function testUserStats() {
    console.log('\n=== 测试5: 用户统计计算 ===');
    
    const comments = [
        { sender: '用户A' },
        { sender: '用户B' },
        { sender: '用户A' },
        { sender: '用户C' },
        { sender: '用户B' },
        { sender: '用户A' }
    ];
    
    const userStats = {};
    comments.forEach(c => {
        if (!userStats[c.sender]) {
            userStats[c.sender] = 0;
        }
        userStats[c.sender]++;
    });
    
    const sorted = Object.entries(userStats).sort((a, b) => b[1] - a[1]);
    
    console.log('✓ 独立用户数:', Object.keys(userStats).length === 3 ? '通过' : '失败');
    console.log('✓ 用户A次数:', userStats['用户A'] === 3 ? '通过' : '失败');
    console.log('✓ 排序正确:', sorted[0][0] === '用户A' ? '通过' : '失败');
    
    console.log('\n用户排行:');
    sorted.forEach(([user, count]) => {
        console.log(`  ${user}: ${count} 条`);
    });
}

// ============================================
// 6. 搜索过滤测试
// ============================================
function testSearchFilter() {
    console.log('\n=== 测试6: 搜索过滤功能 ===');
    
    const comments = [
        { content: '这个产品很好用', sender: '用户A' },
        { content: '价格太贵了', sender: '用户B' },
        { content: '质量不错', sender: '用户C' },
        { content: '推荐购买', sender: '用户A' }
    ];
    
    // 测试关键词搜索
    const keyword = '产品';
    const filtered = comments.filter(d => 
        d.content.toLowerCase().includes(keyword.toLowerCase()) || 
        d.sender.toLowerCase().includes(keyword.toLowerCase())
    );
    
    console.log('✓ 搜索结果数量:', filtered.length === 1 ? '通过' : '失败');
    console.log('✓ 匹配内容:', filtered[0]?.content.includes('产品') ? '通过' : '失败');
    
    // 测试用户名搜索
    const keyword2 = '用户A';
    const filtered2 = comments.filter(d => 
        d.content.toLowerCase().includes(keyword2.toLowerCase()) || 
        d.sender.toLowerCase().includes(keyword2.toLowerCase())
    );
    
    console.log('✓ 用户名搜索:', filtered2.length === 2 ? '通过' : '失败');
}

// ============================================
// 运行所有测试
// ============================================
function runAllTests() {
    console.log('╔══════════════════════════════════════╗');
    console.log('║   淘宝直播弹幕监控 - 功能测试套件     ║');
    console.log('╚══════════════════════════════════════╝');
    
    try {
        testDeduplication();
        testTimeFormatting();
        testCommentNormalization();
        testExcelExportStructure();
        testUserStats();
        testSearchFilter();
        
        console.log('\n╔══════════════════════════════════════╗');
        console.log('║         ✅ 所有测试完成               ║');
        console.log('╚══════════════════════════════════════╝');
    } catch (error) {
        console.error('\n❌ 测试失败:', error);
    }
}

// 自动运行测试
if (typeof window !== 'undefined') {
    // 浏览器环境
    console.log('在浏览器控制台中运行: runAllTests()');
    window.runAllTests = runAllTests;
} else {
    // Node.js 环境
    runAllTests();
}
