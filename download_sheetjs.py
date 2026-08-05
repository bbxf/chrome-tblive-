"""下载 SheetJS 库到本地"""
import urllib.request
import os

url = "https://cdn.jsdelivr.net/npm/xlsx@0.20.0/dist/xlsx.full.min.js"
output_dir = os.path.dirname(os.path.abspath(__file__)) + "\\libs"
output_path = output_dir + "\\xlsx.full.min.js"

os.makedirs(output_dir, exist_ok=True)

print(f"正在下载 SheetJS...")
print(f"URL: {url}")
print(f"保存至: {output_path}")

urllib.request.urlretrieve(url, output_path)

size = os.path.getsize(output_path)
print(f"\n✓ 下载完成！文件大小: {size / 1024:.1f} KB")
