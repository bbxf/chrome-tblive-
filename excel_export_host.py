"""
Chrome Extension Native Messaging Host
用于导出弹幕数据为 Excel 文件
"""
import sys
import json
import struct
from datetime import datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
import os

def export_to_excel(comments):
    """将弹幕数据导出为 Excel 文件"""
    wb = Workbook()
    ws = wb.active
    ws.title = "弹幕数据"
    
    # 设置表头样式
    header_font = Font(bold=True, color="FFFFFF", size=12)
    header_fill = PatternFill(start_color="667eea", end_color="667eea", fill_type="solid")
    header_alignment = Alignment(horizontal="center", vertical="center")
    thin_border = Border(
        left=Side(style='thin'),
        right=Side(style='thin'),
        top=Side(style='thin'),
        bottom=Side(style='thin')
    )
    
    # 写入表头
    headers = ['时间', '用户', '用户Token', '内容', '直播间ID', '完整时间戳']
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_alignment
        cell.border = thin_border
    
    # 设置列宽
    ws.column_dimensions['A'].width = 12
    ws.column_dimensions['B'].width = 20
    ws.column_dimensions['C'].width = 30
    ws.column_dimensions['D'].width = 50
    ws.column_dimensions['E'].width = 20
    ws.column_dimensions['F'].width = 22
    
    # 写入数据
    for row_idx, comment in enumerate(comments, 2):
        data = [
            comment.get('time', ''),
            comment.get('sender', ''),
            comment.get('userToken', ''),
            comment.get('content', ''),
            comment.get('liveId', ''),
            datetime.fromtimestamp(comment.get('timestamp', 0) / 1000).strftime('%Y-%m-%d %H:%M:%S') if comment.get('timestamp') else ''
        ]
        
        for col_idx, value in enumerate(data, 1):
            cell = ws.cell(row=row_idx, column=col_idx, value=value)
            cell.border = thin_border
            cell.alignment = Alignment(vertical="center", wrap_text=True)
    
    # 生成文件名
    timestamp = datetime.now().strftime('%Y-%m-%d_%H-%M-%S')
    filename = f"淘宝直播弹幕_{timestamp}.xlsx"
    
    # 保存到桌面或当前目录
    desktop = os.path.join(os.path.expanduser("~"), "Desktop")
    if os.path.exists(desktop):
        filepath = os.path.join(desktop, filename)
    else:
        filepath = os.path.join(os.getcwd(), filename)
    
    wb.save(filepath)
    return filepath

def read_message():
    """读取 Chrome 发送的消息"""
    raw_length = sys.stdin.buffer.read(4)
    if len(raw_length) == 0:
        return None
    message_length = struct.unpack('@I', raw_length)[0]
    message = sys.stdin.buffer.read(message_length).decode('utf-8')
    return json.loads(message)

def send_response(response):
    """发送响应给 Chrome"""
    encoded = json.dumps(response).encode('utf-8')
    sys.stdout.buffer.write(struct.pack('@I', len(encoded)))
    sys.stdout.buffer.write(encoded)
    sys.stdout.buffer.flush()

if __name__ == '__main__':
    try:
        message = read_message()
        if message and message.get('type') == 'exportExcel':
            comments = message.get('data', [])
            filepath = export_to_excel(comments)
            send_response({
                'success': True,
                'filepath': filepath,
                'count': len(comments)
            })
        else:
            send_response({'success': False, 'error': 'Invalid message'})
    except Exception as e:
        send_response({'success': False, 'error': str(e)})
