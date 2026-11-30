# 바람소리 오늘 365 손글씨 그림 만들기 (data/today365.json → img/today/MM-DD.webp)
# 글꼴: 나눔손글씨 펜·붓 (OFL, google/fonts 저장소 ofl/nanumpenscript · ofl/nanumbrushscript). F 경로를 받은 곳으로 바꿔 쓰세요.
# 쓰는 법: render(md, kind, text, title, by, path, note=...) — 날짜·계절마다 종이색이 달라요
import sys, random, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F = "/tmp/fonts/gf/ofl/"
PEN = F + "nanumpenscript/NanumPenScript-Regular.ttf"
BRUSH = F + "nanumbrushscript/NanumBrushScript-Regular.ttf"
SEASON = {  # 종이 바탕 · 잉크 · 포인트
    "spring": ((250, 243, 240), (70, 52, 60), (226, 150, 170)),
    "summer": ((240, 247, 244), (32, 64, 60), (90, 170, 150)),
    "autumn": ((248, 241, 228), (78, 52, 32), (196, 120, 60)),
    "winter": ((241, 244, 248), (40, 48, 70), (120, 140, 190)),
}
def season_of(md):
    m = int(md[:2])
    return "spring" if 3 <= m <= 5 else "summer" if 6 <= m <= 8 else "autumn" if 9 <= m <= 11 else "winter"
KIND = {"시": "오늘의 시", "단상": "오늘의 단상", "에세이": "오늘의 문장", "명시": "오늘의 명시", "시소개": "오늘 읽을 시"}

def wrap(draw, text, font, width):
    out = []
    for para in text.split("\n"):
        line = ""
        for ch in para:
            t = line + ch
            if draw.textlength(t, font=font) > width and line:
                # 낱말 중간이면 앞 띄어쓰기에서 끊기
                cut = line.rfind(" ")
                if cut > 0:
                    out.append(line[:cut]); line = line[cut + 1:] + ch
                else:
                    out.append(line); line = ch
            else:
                line = t
        out.append(line)
    return out

def render(md, kind, text, title="", by="", path="out.png", W=1080, H=1350, note=""):
    bg, ink, acc = SEASON[season_of(md)]
    rnd = random.Random(md)
    im = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(im)
    # 종이 결: 옅은 점
    for _ in range(9000):
        x, y = rnd.randrange(W), rnd.randrange(H)
        c = tuple(max(0, v - rnd.randrange(4, 12)) for v in bg)
        d.point((x, y), fill=c)
    # 날짜 (붓글씨)
    m, dd = int(md[:2]), int(md[3:])
    fdate = ImageFont.truetype(BRUSH, 120)
    d.text((90, 90), f"{m}월 {dd}일", font=fdate, fill=acc)
    fk = ImageFont.truetype(PEN, 52)
    d.text((96, 230), KIND.get(kind, ""), font=fk, fill=tuple(int(v * 0.8 + b * 0.2) for v, b in zip(ink, bg)))
    # 본문
    size = 92 if len(text) < 40 else 80 if len(text) < 70 else 70
    fb = ImageFont.truetype(PEN, size)
    lines = wrap(d, text.replace("/", "\n"), fb, W - 200)
    lh = int(size * 1.32)
    total = lh * len(lines)
    y = max(360, (H - total) // 2 + 40)
    for i, ln in enumerate(lines):
        x = 100 + rnd.randint(-4, 4)
        d.text((x, y + rnd.randint(-2, 2)), ln, font=fb, fill=ink)
        y += lh
    # 제목·시인
    if title or by:
        fs = ImageFont.truetype(PEN, 56)
        s = f"{by}, {title}" if title else by
        d.text((W - 100 - d.textlength(s, font=fs), y + 30), s, font=fs, fill=acc)
        if note:
            fn = ImageFont.truetype(PEN, 44)
            ny = y + 120
            for ln in wrap(d, note, fn, W - 200):
                d.text((100, ny), ln, font=fn, fill=tuple(int(v * 0.6 + b * 0.4) for v, b in zip(ink, bg)))
                ny += 56
    # 아래 서명
    fsig = ImageFont.truetype(PEN, 44)
    sig = "바람소리"
    d.text((W - 90 - d.textlength(sig, font=fsig), H - 110), sig, font=fsig, fill=tuple(int(v * 0.5 + b * 0.5) for v, b in zip(ink, bg)))
    # 밑줄 하나 (손으로 그은 듯)
    pts = [(90 + i * 20, H - 130 + math.sin(i / 3) * 3 + rnd.uniform(-1.5, 1.5)) for i in range(20)]
    d.line(pts, fill=acc, width=4)
    if path.endswith('.webp'):
        im.save(path, 'WEBP', quality=82, method=6)
    else:
        im.save(path, optimize=True)

