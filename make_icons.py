from PIL import Image, ImageDraw

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def make(size, maskable_pad=0.0, path="icon.png"):
    S = size * 4
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    # gradient background
    grad = Image.new("RGB", (S, S))
    d = ImageDraw.Draw(grad)
    c1, c2 = (255, 51, 102), (155, 92, 255)
    for y in range(S):
        for_x = y / max(S - 1, 1)
        d.line([(0, y), (S, y)], fill=lerp(c1, c2, for_x))
    inset = int(S * maskable_pad)
    r = int((S - 2 * inset) * 0.23)
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([inset, inset, S - 1 - inset, S - 1 - inset], radius=r, fill=255)
    img.paste(grad, (0, 0), mask)

    dr = ImageDraw.Draw(img)
    def sc(v):  # scale from 48-unit viewbox into the (possibly inset) square
        span = S - 2 * inset
        return inset + v / 48.0 * span

    # letter P stem + bowl
    dr.rounded_rectangle([sc(15.5), sc(9.5), sc(20.5), sc(39)], radius=sc(2.0) - sc(0), fill=(255, 255, 255, 255))
    dr.ellipse([sc(17.5), sc(9.5), sc(33.5), sc(25.5)], fill=(255, 255, 255, 255))
    cx, cy, rr = sc(26.2), sc(18.0), (sc(3.7) - sc(0))
    dr.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(255, 51, 102, 255))
    # lightning bolt
    bolt = [(31.5, 30.5), (38.5, 19.0), (37.0, 27.2), (41.5, 27.2), (33.5, 40.0), (35.2, 30.5)]
    dr.polygon([(sc(x), sc(y)) for x, y in bolt], fill=(255, 215, 0, 255))

    img = img.resize((size, size), Image.LANCZOS)
    img.save(path)
    print("wrote", path)

make(192, 0.0, "/home/user/workspace/procrastify-app/icons/icon-192.png")
make(512, 0.0, "/home/user/workspace/procrastify-app/icons/icon-512.png")
make(512, 0.12, "/home/user/workspace/procrastify-app/icons/icon-512-maskable.png")
make(180, 0.0, "/home/user/workspace/procrastify-app/icons/apple-touch-icon.png")
make(32, 0.0, "/home/user/workspace/procrastify-app/icons/favicon-32.png")
