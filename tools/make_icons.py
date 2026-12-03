"""앱 아이콘 만들기: 종이색 바탕에 검정 '켜짐' 스위치.

사용법 (저장소 루트에서):  python3 tools/make_icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

BG = (232, 230, 224)  # 페이퍼 배경 #e8e6e0
FG = (22, 22, 22)     # 글자색 #161616
OUT = Path(__file__).resolve().parent.parent / "public" / "icons"


def make(size: int, track_ratio: float, path: Path) -> None:
    s = size * 4  # 크게 그린 뒤 줄여서 가장자리를 부드럽게
    img = Image.new("RGB", (s, s), BG)
    d = ImageDraw.Draw(img)
    w = s * track_ratio
    h = w * 0.52
    cx = cy = s / 2
    x0, y0, x1, y1 = cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2
    d.rounded_rectangle([x0, y0, x1, y1], radius=h / 2, fill=FG)
    r = h * 0.36
    kx = x1 - h / 2  # 손잡이가 오른쪽 = 켜짐
    d.ellipse([kx - r, cy - r, kx + r, cy + r], fill=BG)
    img.resize((size, size), Image.LANCZOS).save(path, optimize=True)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    make(180, 0.58, OUT / "apple-touch-icon.png")
    make(192, 0.58, OUT / "icon-192.png")
    make(512, 0.58, OUT / "icon-512.png")
    make(512, 0.50, OUT / "icon-maskable-512.png")
    print("icons ->", OUT)
