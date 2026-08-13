#!/usr/bin/env python3
"""Measure rendered contrast INSIDE the planner window, over moving footage.

verify-hero.py covers the hero's own copy but never sampled .uidemo, which is
why the v11 green board's rows could drift out of spec unnoticed. Same method:
hide the glyphs, screenshot what is actually behind them (footage + glass +
row veil), composite each element's own colour per pixel, take the worst tenth,
repeat across the loop and keep the worst frame.

Plays rather than seeks — http.server answers no Range requests, so seeking
silently measures frame 0 every time. See _src/contrast-hero.md.
"""
from playwright.sync_api import sync_playwright
from PIL import Image

URL = "http://localhost:8899/index.html"
SAMPLES = 5
SETTLE_MS = 1400


def srgb(c):
    c /= 255.0
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4


def lum(p):
    return 0.2126 * srgb(p[0]) + 0.7152 * srgb(p[1]) + 0.0722 * srgb(p[2])


def ratio(a, b):
    l1, l2 = lum(a), lum(b)
    return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)


def over(fg, fa, bg):
    return [fg[i] * fa + bg[i] * (1 - fa) for i in range(3)]


def parse(css):
    body = css[css.index("(") + 1:css.index(")")]
    scaled = body.startswith("srgb")
    body = body.replace("srgb", "").replace("/", " ").replace(",", " ")
    n = [float(x) for x in body.split() if x.strip()]
    rgb = [c * 255 for c in n[:3]] if scaled else n[:3]
    return rgb, (n[3] if len(n) > 3 else 1.0)


# Icons are non-text UI: 3.0 floor. Everything else is text at its own size.
TARGETS = """() => {
  const R = e => { const r = e.getBoundingClientRect();
    return {l:r.left, t:r.top, r:r.right, b:r.bottom}; };
  const floorOf = e => {
    const cs = getComputedStyle(e);
    const px = parseFloat(cs.fontSize), w = parseInt(cs.fontWeight,10) || 400;
    return (px >= 24 || (px >= 18.66 && w >= 700)) ? 3.0 : 4.5;
  };
  const out = [];
  const push = (sel, label, floor, colorFrom) => {
    [...document.querySelectorAll(sel)].forEach((e,i,arr) => {
      const cs = getComputedStyle(e);
      out.push({
        label: label + (arr.length>1 ? ' '+(i+1) : ''),
        box: R(e),
        color: colorFrom === 'stroke' ? cs.color : cs.color,
        size: Math.round(parseFloat(cs.fontSize)),
        floor: floor === null ? floorOf(e) : floor
      });
    });
  };
  push('.uidemo .ud-chrome span', 'chrome url', null);
  /* the LABEL's span, not .ud-head — the head box spans the dark Generate
     chip, so sampling it measures the label against pixels it never covers
     and the worst tenth lands inside the button (1.1:1 against nothing). */
  push('.uidemo .ud-head > span', 'head', null);
  push('.uidemo .ud-gen', 'Generate', null);
  push('.uidemo .ud-row .ud-txt', 'row', null);
  push('.uidemo .ud-row svg', 'row icon', 3.0);
  return out;
}"""

# NOT visibility:hidden — unlike the hero's copy, everything in here sits on a
# background of its own (.ud-gen's chip, the rows' white veil). Hiding the
# element hides that background too and measures the type against the glass it
# never touches: .ud-gen's cream label "failed" at 1.3:1 that way, against a
# plate it does not have. Transparent glyphs keep every background painted.
HIDE = ('.uidemo .ud-chrome span, .uidemo .ud-head, .uidemo .ud-gen, '
        '.uidemo .ud-row, .uidemo .ud-row .ud-txt, .uidemo .ud-row svg')


def main():
    results, state = {}, None
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome",
                               args=["--autoplay-policy=no-user-gesture-required"])
        p = b.new_page(viewport={"width": 1440, "height": 900},
                       device_scale_factor=1)
        p.goto(URL)
        p.wait_for_timeout(7000)          # let the type-on settle
        state = p.evaluate("""()=>{const v=document.querySelector('[data-hero-video]');
            return v ? {on:v.classList.contains('on'), src:v.currentSrc} : {on:false};}""")
        targets = p.evaluate(TARGETS)

        for i in range(SAMPLES):
            p.evaluate(f"()=>{{document.querySelectorAll('{HIDE}').forEach(e=>{{"
                       "e.style.setProperty('color','transparent','important');"
                       "e.style.setProperty('-webkit-text-fill-color','transparent','important');"
                       "})}")
            p.wait_for_timeout(120)
            p.screenshot(path=f"/tmp/board_plate_{i}.png")
            p.evaluate(f"()=>{{document.querySelectorAll('{HIDE}').forEach(e=>{{"
                       "e.style.removeProperty('color');"
                       "e.style.removeProperty('-webkit-text-fill-color');"
                       "})}")

            img = Image.open(f"/tmp/board_plate_{i}.png").convert("RGB")
            W, H = img.size
            for tg in targets:
                bx = tg["box"]
                x0, y0 = max(0, int(bx["l"]) + 2), max(0, int(bx["t"]) + 2)
                x1, y1 = min(W, int(bx["r"]) - 2), min(H, int(bx["b"]) - 2)
                if x1 <= x0 or y1 <= y0:
                    continue
                px = [img.getpixel((x, y))
                      for y in range(y0, y1, 2) for x in range(x0, x1, 2)]
                if not px:
                    continue
                rgb, a = parse(tg["color"])
                rs = sorted(ratio(over(rgb, a, bg) if a < 1 else rgb, bg)
                            for bg in px)
                w = rs[len(rs) // 10]
                k = tg["label"]
                results.setdefault(k, {"floor": tg["floor"], "worst": 99,
                                       "plate": None, "size": tg["size"],
                                       "at": None})
                if w < results[k]["worst"]:
                    results[k].update(
                        worst=w, at=i,
                        plate=tuple(round(sum(q[j] for q in px) / len(px))
                                    for j in range(3)))
            p.wait_for_timeout(SETTLE_MS)
        b.close()

    print(f"\n=== planner window · 1440px · worst tenth over {SAMPLES} frames ===")
    print(f"source: {state}")
    print(f"{'element':<12} {'size':>5} {'worst':>9}  {'floor':>5}   "
          f"{'plate behind':<20} verdict")
    print("-" * 76)
    ok = True
    for k, v in results.items():
        good = v["worst"] >= v["floor"]
        ok = ok and good
        pl = v["plate"]
        print(f"{k:<12} {str(v['size'])+'px':>5} {v['worst']:>6.1f}:1  "
              f"{v['floor']:>5.1f}   rgb({pl[0]:>3},{pl[1]:>3},{pl[2]:>3}) @f{v['at']}"
              f"     {'PASS' if good else '*** FAIL ***'}")
    print("-" * 76)
    print("ALL PASS" if ok else "SOME BELOW FLOOR")
    return 0 if ok else 1


raise SystemExit(main())
