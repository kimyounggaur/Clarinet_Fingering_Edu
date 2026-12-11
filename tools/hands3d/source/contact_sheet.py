"""Contact sheet of all fingering renders with Korean labels."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw, ImageFont
import appdata as ad
SRC, OUT = sys.argv[1], sys.argv[2]
D = ad.load()
SOL = {"C": "도", "D": "레", "E": "미", "F": "파", "G": "솔", "A": "라", "B": "시"}
items = [("rest", "대기 자세", "rest")]
for n in D:
    nm = n["primaryName"]; letter = nm[0]; acc = "♯" if "♯" in nm else ""; octv = nm[-1]
    label = f"{SOL[letter]}{acc}{octv} · {nm}"
    items.append((n["id"], label, "기본"))
    if n["alternate"]:
        items.append((n["id"] + "_alt", label, "대체"))
font_p = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
f1 = ImageFont.truetype(font_p, 22, index=1); f2 = ImageFont.truetype(font_p, 17, index=1); ft = ImageFont.truetype(font_p, 34, index=1)
TW, TH = 210, 305; cols = 8; rows = (len(items) + cols - 1) // cols
pad, head = 14, 110
W = cols * (TW + pad) + pad; H = head + rows * (TH + 58 + pad) + pad
cv = Image.new("RGB", (W, H), (247, 248, 250)); d = ImageDraw.Draw(cv)
d.text((pad + 4, 18), "클라리넷 운지 3D 렌더 — 기본 42 + 대체 19 + 대기 1", font=ft, fill=(25, 30, 38))
d.text((pad + 4, 66), "빨강 = 손가락이 누르는 키 · 분홍 = 함께 닫히는 연동 키 · 파일 이름 = 앱 음 id (대체는 _alt)", font=f2, fill=(80, 88, 100))
for i, (cid, label, kind) in enumerate(items):
    r, c = divmod(i, cols)
    x = pad + c * (TW + pad); y = head + r * (TH + 58 + pad)
    d.rounded_rectangle([x, y, x + TW, y + TH + 52], 10, fill=(255, 255, 255), outline=(222, 226, 232))
    fn = os.path.join(SRC, f"{cid}.png")
    if os.path.exists(fn):
        im = Image.open(fn).convert("RGBA"); im.thumbnail((TW - 8, TH - 6))
        cv.paste(im, (x + (TW - im.width) // 2, y + 4), im)
    d.text((x + 8, y + TH + 2), label, font=f1, fill=(25, 30, 38))
    kc = (200, 16, 46) if kind == "대체" else (80, 88, 100)
    d.text((x + TW - 8, y + TH + 28), kind, font=f2, fill=kc, anchor="ra")
    d.text((x + 8, y + TH + 28), cid, font=f2, fill=(120, 128, 140))
cv.save(OUT); print("saved", OUT, cv.size)
