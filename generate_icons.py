"""
生成 Chrome 扩展图标（PNG 格式）
需要安装: pip install Pillow
"""
from PIL import Image, ImageDraw, ImageFont
import os

def create_icon(size, output_path):
    """创建指定尺寸的图标"""
    # 创建图像
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # 绘制渐变背景圆形
    center = size // 2
    radius = int(size * 0.47)
    
    # 简化：使用纯色背景
    bg_color = (102, 126, 234)  # #667eea
    draw.ellipse([center-radius, center-radius, center+radius, center+radius], 
                 fill=bg_color)
    
    # 绘制白色矩形（直播屏幕）
    rect_left = int(size * 0.27)
    rect_top = int(size * 0.31)
    rect_right = int(size * 0.73)
    rect_bottom = int(size * 0.69)
    draw.rounded_rectangle([rect_left, rect_top, rect_right, rect_bottom], 
                           radius=int(size*0.05), fill=(255, 255, 255, 240))
    
    # 绘制播放按钮三角形
    tri_points = [
        (int(size * 0.45), int(size * 0.41)),
        (int(size * 0.45), int(size * 0.59)),
        (int(size * 0.62), int(size * 0.50))
    ]
    draw.polygon(tri_points, fill=bg_color)
    
    # 保存
    img.save(output_path, 'PNG')
    print(f'✓ 已生成 {output_path} ({size}x{size})')

if __name__ == '__main__':
    icons_dir = os.path.dirname(os.path.abspath(__file__))
    
    # 生成 48x48 和 128x128 图标
    create_icon(48, os.path.join(icons_dir, 'icon48.png'))
    create_icon(128, os.path.join(icons_dir, 'icon128.png'))
    
    print('\n图标生成完成！可以在 Chrome 扩展中使用。')
