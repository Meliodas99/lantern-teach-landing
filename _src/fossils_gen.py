#!/usr/bin/env python3
"""Geometry generator for the fossil cast.

Style target (from the reference plate): bones are FILLED masses lifted off the
soil by a soft dark halo, not hairline strokes. The signature is the spine —
vertebrae read as a chain of little four-lobed beads with visible gaps between
them, which is what makes a curve of them read as articulated bone instead of
a drawn line. Membranes (pterosaur wing, ceratopsian frill) are a separate,
darker tan so they sit behind the bone rather than competing with it.

Everything is computed: rib arcs from chord + bow, bead chains from an
arc-length walk down a spline, the ammonite from a real log spiral.

Size discipline: repeated parts (bead, rib, tooth) are emitted ONCE as their
own <g> and placed with <use transform>, so a 30-vertebra tail costs 30 short
attributes rather than 30 baked bezier chains.
"""
import math

# ── formatting ─────────────────────────────────────────────────────────────

def _f(v):
    s = f"{v:.1f}"
    if s == "-0.0":
        s = "0"
    return s[:-2] if s.endswith(".0") else s


def catmull(pts, closed=False, tension=6.0):
    n = len(pts)
    if n < 2:
        return ""
    if closed:
        idx = lambda i: pts[i % n]
        rng = range(n)
    else:
        idx = lambda i: pts[min(max(i, 0), n - 1)]
        rng = range(n - 1)
    d = f"M{_f(pts[0][0])} {_f(pts[0][1])}"
    for i in rng:
        p0, p1, p2, p3 = idx(i - 1), idx(i), idx(i + 1), idx(i + 2)
        c1 = (p1[0] + (p2[0] - p0[0]) / tension, p1[1] + (p2[1] - p0[1]) / tension)
        c2 = (p2[0] - (p3[0] - p1[0]) / tension, p2[1] - (p3[1] - p1[1]) / tension)
        d += (f"C{_f(c1[0])} {_f(c1[1])},{_f(c2[0])} {_f(c2[1])},"
              f"{_f(p2[0])} {_f(p2[1])}")
    return d + ("Z" if closed else "")


def poly(pts, closed=True):
    return "M" + " L".join(f"{_f(x)} {_f(y)}" for x, y in pts) + ("Z" if closed else "")


def path_of(*segs):
    """One closed path out of alternating smooth ('c') and sharp ('l') runs.
    A skull needs both: the cranium wants curvature, the tooth row wants
    corners, and running the whole outline through catmull() scallops the
    teeth into a wavy lip."""
    d = ""
    for kind, pts in segs:
        if not pts:
            continue
        if kind == "l":
            d += ("M" if not d else "L") + " L".join(f"{_f(x)} {_f(y)}" for x, y in pts)
        else:
            c = catmull(pts, closed=False)
            i = c.index("C") if "C" in c else len(c)
            d += ("M" if not d else "L") + c[1:i] + c[i:]
    return d + "Z"


def _normals(pts):
    out, n = [], len(pts)
    for i in range(n):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, n - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1.0
        out.append((-dy / L, dx / L))
    return out


def ribbon(pts, widths):
    """Centerline + half-widths -> closed filled outline. Every long bone is
    one of these; the width profile is what makes a femur read as a femur
    (knobby ends, narrow shaft) rather than a stick."""
    nrm = _normals(pts)
    left = [(p[0] + nx * w, p[1] + ny * w) for p, (nx, ny), w in zip(pts, nrm, widths)]
    right = [(p[0] - nx * w, p[1] - ny * w) for p, (nx, ny), w in zip(pts, nrm, widths)]
    return catmull(left + right[::-1], closed=True)


def arc_pts(a, b, bow, n=9):
    ax, ay = a; bx, by = b
    dx, dy = bx - ax, by - ay
    L = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / L, dx / L
    return [(ax + dx * (i / (n - 1)) + nx * 4 * (i / (n - 1)) * (1 - i / (n - 1)) * bow * L,
             ay + dy * (i / (n - 1)) + ny * 4 * (i / (n - 1)) * (1 - i / (n - 1)) * bow * L)
            for i in range(n)]


def spline_at(pts, t):
    segs = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    total = sum(segs) or 1.0
    target, run = t * total, 0.0
    for i, d in enumerate(segs):
        if run + d >= target or i == len(segs) - 1:
            k = min(max((target - run) / (d or 1), 0), 1)
            return (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k,
                    pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k)
        run += d
    return pts[-1]


def tangent_at(pts, t, eps=0.005):
    a, b = spline_at(pts, max(0, t - eps)), spline_at(pts, min(1, t + eps))
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1.0
    return dx / L, dy / L


def smooth(pts, n):
    """Resample a hand-set control path into n evenly spaced points, then the
    spline walk above reads off it without the control spacing showing."""
    dense = []
    for i in range(len(pts) * 24):
        dense.append(spline_at(pts, i / (len(pts) * 24 - 1)))
    return dense


# ── reusable parts, placed with <use> ──────────────────────────────────────

def bead_shape():
    """One vertebra: a four-lobed bead. r(θ) = R(1 + k·cos4θ) — the lobes are
    the transverse processes and the neural spine, abstracted to the point
    where they still read at 8px."""
    pts = [((1 + .30 * math.cos(4 * (i / 30) * 2 * math.pi + math.pi / 4)) * math.cos((i / 30) * 2 * math.pi),
            (1 + .30 * math.cos(4 * (i / 30) * 2 * math.pi + math.pi / 4)) * math.sin((i / 30) * 2 * math.pi))
           for i in range(30)]
    return f'<path d="{catmull([(x * 10, y * 10) for x, y in pts], closed=True)}"/>'


def rib_shape():
    """Unit rib: hangs 100 down from the origin, bowed, tapering 5.4 -> 1.2.
    Placed with a non-uniform scale, so one shape covers every rib in the
    cast — that distortion is wanted here, since ribs really do differ in
    both length and stoutness down the chest."""
    pts = arc_pts((0, 0), (0, 100), -0.26, 9)
    return f'<path d="{ribbon(pts, [3.6, 3.3, 3.0, 2.7, 2.4, 2.0, 1.6, 1.2, .7])}"/>'


def place(ref, x, y, rot=0.0, sx=1.0, sy=None):
    sy = sx if sy is None else sy
    t = f"translate({_f(x)} {_f(y)})"
    if abs(rot) > .05:
        t += f" rotate({_f(rot)})"
    if abs(sx - 1) > .005 or abs(sy - 1) > .005:
        t += f" scale({_f(sx)}{'' if abs(sx-sy)<.005 else ' ' + _f(sy)})"
    return f'<use href="#{ref}" transform="{t}"/>'


def spine(path, count, r0, r1, gapless=False):
    """Bead chain down a path. Beads shrink along the run, and each is rotated
    to the local tangent so the lobes follow the curve."""
    out = []
    for i in range(count):
        t = i / (count - 1) if count > 1 else 0
        p = spline_at(path, t)
        tx, ty = tangent_at(path, t)
        ang = math.degrees(math.atan2(ty, tx))
        r = (r0 + (r1 - r0) * t) / 10.0
        out.append(place("fx-v", p[0], p[1], ang, r))
    return out


def ribs(path, count, t0, t1, depth_fn, rake=14, stout=1.0, flip=1):
    """Ribs hung off a spline between two parameters. depth_fn(u) returns the
    rib's length at u in 0..1 across the run — a lopsided bell, deepest just
    behind the shoulder, is what gives a chest its shape."""
    out = []
    for i in range(count):
        u = i / (count - 1) if count > 1 else 0
        t = t0 + (t1 - t0) * u
        p = spline_at(path, t)
        tx, ty = tangent_at(path, t)
        d = depth_fn(u)
        ang = math.degrees(math.atan2(ty, tx)) + 90 * flip + rake * (0.35 + u * 0.65) * flip
        out.append(place("fx-rib", p[0], p[1], ang, stout, d / 100))
    return out


def tooth_edge(a, b, count, depth, up=True, taper=.45):
    """A tooth row cut into the silhouette itself. Never stroked on top of the
    jaw — a stroked tooth row in the outline's own colour is invisible, which
    is exactly how the first pass's teeth disappeared."""
    ax, ay = a; bx, by = b
    dx, dy = bx - ax, by - ay
    L = math.hypot(dx, dy) or 1.0
    nx, ny = (-dy / L, dx / L)
    if not up:
        nx, ny = -nx, -ny
    out = []
    steps = count * 2
    for i in range(steps + 1):
        t = i / steps
        k = depth * (1 - taper * t) if i % 2 else 0.0
        out.append((ax + dx * t + nx * k, ay + dy * t + ny * k))
    return out


def limb(a, b, w_end, w_mid, n=7, bow=0.03):
    pts = arc_pts(a, b, bow, n)
    ws = [w_mid + (w_end - w_mid) * abs(math.cos(i / (n - 1) * math.pi)) ** 1.5 for i in range(n)]
    return f'<path d="{ribbon(pts, ws)}"/>'


def foot(base, toes, w=4.4):
    """Toes as short tapering ribbons off one ankle."""
    return "".join(f'<path d="{ribbon([base, ((base[0]+t[0])/2 + t[2], (base[1]+t[1])/2), (t[0], t[1])], [w, w*.66, 1.1])}"/>'
                   for t in toes)


# Two colours, and only two. Anything that used to be a mid-tone — the far
# wing, the membranes, the sockets — is now the brown, so depth reads as value
# rather than as another hue. Must stay in step with body.has-dusk in
# styles.css; that block is the source of truth and says so.
PALETTE = {
    "--bone":      "#ffffff",   # the white half
    "--bone-far":  "#16130f",   # a limb on the far side reads as behind
    "--bone-mem":  "#16130f",   # membrane: pterosaur wing, ceratopsian frill
    "--bone-line": "#16130f",   # vertebrae and keylines — the black half
    "--socket":    "#16130f",   # eye sockets and ammonite chambers
}
BONE = 'fill="var(--bone)"'
MEM = 'fill="var(--bone-mem)"'
# The spine carries the dark, and carries its own light keyline with it. The
# cast's group stroke is the dark one, which on a dark fill would leave each
# vertebra with no edge — and the beads sit closer together than they are wide,
# so the chain would fuse into one solid tube instead of reading as articulated
# bone. Same rule as keyFor() in fossils.js; see the note on body.has-dusk.
SPINE = 'fill="var(--bone-line)" stroke="var(--bone)"'
# Ribs are bone-coloured and the SPINE carries the dark. The other way round
# is what shipped first, and it barely read: ribs are drawn before the beads
# and behind the limbs, so nearly all of that dark ended up hidden and the
# cast came out white with a dark edge. The spine is the one run of the animal
# that nothing is drawn over.


# ══ THEROPOD ═══════════════════════════════════════════════════════════════

def trex():
    o = []
    back = smooth([(6, 2), (-22, -6), (-58, -12), (-92, -10)], 4)
    neck = smooth([(-92, -10), (-112, -26), (-132, -44), (-150, -54)], 4)
    tail = smooth([(6, 2), (44, 10), (86, 18), (128, 22), (166, 22), (196, 18)], 6)

    o.append(f'<g {BONE}>' + "".join(
        ribs(back, 11, .06, .95, lambda u: 30 + 46 * math.sin(min(1, (u + .12) / 1.12) * math.pi) ** .7,
             rake=18, stout=.78)) + '</g>')

    # pelvis: ilium plate with the theropod notch, pubis with its boot, ischium
    ilium = catmull([(-30, -14), (-14, -28), (12, -30), (34, -22), (36, -6),
                     (18, 0), (-4, 2), (-26, -2)], closed=True)
    pubis = ribbon(arc_pts((-6, 4), (-32, 58), 0.07, 7), [8, 5.4, 4.4, 4.0, 4.4, 6, 11])
    ischium = ribbon(arc_pts((16, 6), (44, 46), -0.06, 6), [7.5, 5, 4.2, 4, 4.6, 7])
    o.append(f'<g {BONE}><path d="{ilium}"/><path d="{pubis}"/><path d="{ischium}"/></g>')

    # far leg, knocked back so the near one reads in front of it
    o.append('<g fill="var(--bone-far)">'
             + limb((12, 4), (-2, 56), 9, 5.4) + limb((-2, 56), (26, 104), 8, 4.4)
             + limb((26, 104), (20, 130), 6.4, 3.6)
             + foot((20, 130), [(-2, 144, 4), (12, 150, 2), (30, 146, -2)], 4)
             + '</g>')

    # near leg
    o.append(f'<g {BONE}>' + limb((4, 6), (-18, 60), 10, 5.8) + limb((-18, 60), (14, 110), 8.6, 4.6)
             + limb((14, 110), (6, 138), 7, 3.8)
             + foot((6, 138), [(-24, 152, 6), (-4, 158, 2), (18, 152, -4)], 4.6)
             + '<path d="' + ribbon([(6, 138), (20, 146)], [3.6, 1.3]) + '"/></g>')

    # forelimb, tucked under the shoulder where a tyrannosaur's actually sits
    o.append(f'<g {BONE}>' + limb((-86, 4), (-92, 30), 6, 3.6) + limb((-92, 30), (-78, 46), 5, 2.8)
             + foot((-78, 46), [(-90, 60, -2), (-74, 62, 2)], 3.2) + '</g>')

    o.append(f'<g {SPINE}>' + "".join(spine(tail, 26, 15, 2.6) + spine(back, 12, 17, 16)
                                     + spine(neck, 9, 14, 10)) + '</g>')

    # skull: deep and boxy at the back, tapering to a blunt snout — the
    # tyrannosaur read. Cranium curves; the tooth row is cut in as corners.
    o.append(f'<path {BONE} d="{path_of(
        ("c", [(-148, -40), (-152, -60), (-164, -74), (-184, -80), (-208, -78),
               (-226, -70), (-234, -58)]),
        ("l", tooth_edge((-234, -54), (-150, -44), 9, 7.5, up=False)))}"/>')
    o.append('<ellipse cx="-190" cy="-64" rx="7" ry="7.6" fill="var(--socket)"/>')
    o.append(f'<ellipse cx="-212" cy="-60" rx="6" ry="4" fill="var(--socket)" opacity=".5"/>')

    # mandible, hinged open at the joint
    o.append(f'<path {BONE} d="{path_of(
        ("l", tooth_edge((-228, -22), (-148, -32), 9, 7, up=True)),
        ("c", [(-146, -24), (-172, -12), (-202, -8), (-226, -12)]))}"/>')
    return "\n      ".join(o)


# ══ TRICERATOPS ════════════════════════════════════════════════════════════

def triceratops():
    o = []
    back = smooth([(10, 0), (-22, -10), (-56, -14), (-84, -10)], 4)
    tail = smooth([(10, 0), (44, 6), (76, 16), (100, 30), (114, 44)], 5)

    o.append(f'<g {BONE}>' + "".join(
        ribs(back, 10, .08, .96, lambda u: 40 + 32 * math.sin(min(1, (u + .16) / 1.16) * math.pi) ** .7,
             rake=10, stout=.82)) + '</g>')

    # frill first, so every skull bone lands on top of it
    frill = [(-96, -18), (-104, -44), (-118, -60), (-134, -66), (-148, -62),
             (-154, -46), (-152, -26), (-142, -10), (-120, -4)]
    o.append(f'<path {MEM} d="{catmull(frill, closed=True)}"/>')
    # scalloped epoccipitals around the frill's rim
    o.append(f'<g {BONE}>' + "".join(
        f'<circle cx="{_f(x)}" cy="{_f(y)}" r="4.6"/>' for x, y in
        [(-101, -40), (-110, -55), (-124, -64), (-140, -65), (-151, -54)]) + '</g>')

    o.append(f'<g {BONE}>' + limb((6, 6), (2, 52), 9, 5.2) + limb((2, 52), (10, 96), 7.6, 4.2)
             + foot((10, 96), [(-6, 110, 4), (10, 114, 0), (26, 108, -4)], 4.4)
             + limb((-72, 4), (-78, 48), 8, 4.8) + limb((-78, 48), (-70, 92), 7, 4)
             + foot((-70, 92), [(-86, 106, 4), (-70, 110, 0), (-54, 104, -4)], 4.2) + '</g>')

    o.append(f'<g {SPINE}>' + "".join(spine(tail, 14, 13, 3.4) + spine(back, 11, 16, 15)) + '</g>')

    # skull: beak, jugal, two brow horns and a nose horn
    skull = [(-108, -8), (-128, -14), (-152, -18), (-172, -14), (-182, -4),
             (-176, 8), (-156, 14), (-130, 12), (-112, 6)]
    o.append(f'<path {BONE} d="{catmull(skull, closed=True)}"/>')
    o.append(f'<path {BONE} d="{ribbon(arc_pts((-186, -4), (-206, 12), -.2, 6), [7, 5.6, 4.2, 3, 1.8, .8])}"/>')
    for a, b, bow in [((-150, -16), (-186, -46), .16), ((-136, -14), (-172, -50), .16)]:
        o.append(f'<path {BONE} d="{ribbon(arc_pts(a, b, bow, 7), [8, 6.4, 5, 3.8, 2.6, 1.6, .6])}"/>')
    o.append('<ellipse cx="-158" cy="-4" rx="5" ry="5.4" fill="var(--socket)"/>')
    return "\n      ".join(o)


# ══ PTEROSAUR ══════════════════════════════════════════════════════════════

def pterosaur():
    o = []
    # membrane first, so every wing bone lands on top of it. It runs from the
    # wingtip back to the ankle — that trailing sweep is the whole silhouette;
    # cut it short and the animal reads as a lizard with sticks.
    for s, dep in ((1, 1.0), (-1, .82)):
        tip = (176, -96 * s * dep)
        o.append(f'<path {MEM} d="{catmull([(0, 6 * s), (44, -6 * s), (110, -58 * s * dep), tip, (150, -50 * s * dep), (96, -12 * s), (46, 16 * s), (8, 20 * s)], closed=True)}"/>')

    o.append(f'<g {BONE}>' + "".join(
        # humerus, radius, then the elongated fourth finger in two segments
        limb((0, 6 * s), (44, -6 * s), 7, 4) +
        limb((44, -6 * s), (112, -58 * s * dep), 5.6, 3.2) +
        limb((112, -58 * s * dep), (176, -96 * s * dep), 4.6, 2.2) +
        # the three small free fingers at the wrist
        foot((44, -6 * s), [(62, 16 * s, -2), (72, 6 * s, 0), (70, -6 * s, 0)], 3)
        for s, dep in ((1, 1.0), (-1, .82))) + '</g>')

    back = smooth([(16, 6), (-4, 2), (-24, -4)], 3)
    neck = smooth([(-24, -4), (-46, -16), (-68, -26)], 3)
    tail = smooth([(16, 6), (40, 18), (58, 32)], 3)

    o.append(f'<g {BONE}>' + "".join(
        ribs(back, 6, .1, .92, lambda u: 24 + 15 * math.sin(min(1, (u + .18) / 1.18) * math.pi),
             rake=12, stout=.5)) + '</g>')
    o.append(f'<g {BONE}>' + limb((12, 10), (22, 46), 6, 3.4) + limb((22, 46), (10, 76), 5, 2.8)
             + foot((10, 76), [(-4, 88, 3), (8, 92, 0), (20, 88, -3)], 3) + '</g>')
    o.append(f'<g {SPINE}>' + "".join(spine(tail, 7, 10, 2.8) + spine(back, 6, 12, 11)
                                     + spine(neck, 6, 11, 9)) + '</g>')

    # skull: long toothless beak, backswept crest
    o.append(f'<path {BONE} d="{catmull([(-66, -24), (-78, -38), (-98, -44), (-124, -42), (-148, -34), (-164, -26), (-148, -21), (-116, -23), (-90, -19), (-70, -15)], closed=True)}"/>')
    o.append(f'<path {MEM} d="{catmull([(-70, -32), (-52, -50), (-32, -54), (-48, -36), (-64, -26)], closed=True)}"/>')
    o.append(f'<path {BONE} d="{catmull([(-152, -17), (-124, -17), (-96, -13), (-74, -8), (-94, -6), (-124, -11)], closed=True)}"/>')
    o.append('<ellipse cx="-86" cy="-28" rx="5" ry="5.4" fill="var(--socket)"/>')
    return "\n      ".join(o)


# ══ SERPENT ════════════════════════════════════════════════════════════════

def snake():
    """A coiled bead chain. It earns its place by shape: everything else in
    the cast is a horizontal animal, and a coil fills a narrow vertical
    margin that nothing else fits."""
    o = []
    path = smooth([(-6, -54), (26, -44), (34, -16), (10, 2), (-18, 16), (-16, 44),
                   (14, 58), (52, 56), (84, 40), (104, 18)], 10)
    o.append(f'<g {BONE}>' + "".join(
        place("fx-rib", *spline_at(path, .1 + .8 * i / 17),
              math.degrees(math.atan2(*tangent_at(path, .1 + .8 * i / 17)[::-1])) + 90 + 8,
              .30, .17) for i in range(18)) + '</g>')
    o.append(f'<g {SPINE}>' + "".join(spine(path, 30, 11, 4)) + '</g>')
    o.append(f'<path {BONE} d="{catmull([(-8, -56), (-24, -66), (-42, -66), (-52, -56), (-46, -46), (-26, -44), (-10, -46)], closed=True)}"/>')
    o.append('<ellipse cx="-36" cy="-58" rx="4.2" ry="4.6" fill="var(--socket)"/>')
    return "\n      ".join(o)


# ══ CHAMELEON ══════════════════════════════════════════════════════════════

def chameleon():
    o = []
    back = smooth([(28, -2), (2, -8), (-24, -6)], 3)
    # the curled tail — its whole signature, and unlike anything else bedded
    coil = []
    for i in range(46):
        a = i / 45 * math.pi * 2.25
        r = 30 - a * 8.6
        if r < 1.6:
            break
        coil.append((30 + 30 - r * math.cos(a), 6 + r * math.sin(a)))
    coil = smooth(coil, len(coil))

    o.append(f'<g {BONE}>' + "".join(
        ribs(back, 8, .06, .94, lambda u: 24 + 14 * math.sin(min(1, (u + .2) / 1.2) * math.pi), rake=12, stout=.48)) + '</g>')
    o.append(f'<g {BONE}>'
             + limb((16, 2), (26, 26), 5.6, 3.2) + limb((26, 26), (12, 44), 4.8, 2.6)
             + foot((12, 44), [(0, 54, 2), (18, 56, -2)], 3)
             + limb((-12, 0), (-4, 24), 5.6, 3.2) + limb((-4, 24), (-20, 42), 4.8, 2.6)
             + foot((-20, 42), [(-32, 52, 2), (-14, 54, -2)], 3) + '</g>')
    o.append(f'<g {SPINE}>' + "".join(spine(coil, 26, 10, 2.4) + spine(back, 9, 12, 11)) + '</g>')
    # blocky skull with the casque flaring off the back
    o.append(f'<path {BONE} d="{catmull([(-26, -8), (-34, -22), (-48, -26), (-64, -22), (-72, -12), (-66, -2), (-48, 2), (-30, 0)], closed=True)}"/>')
    o.append('<ellipse cx="-54" cy="-11" rx="5.4" ry="5.8" fill="var(--socket)"/>')
    return "\n      ".join(o)


# ══ BIRD ═══════════════════════════════════════════════════════════════════

def bird():
    o = []
    back = smooth([(16, 4), (-4, 0), (-24, 0)], 3)
    neck = smooth([(-24, 0), (-40, -12), (-50, -28), (-58, -40)], 4)
    tail = smooth([(16, 4), (42, 16), (64, 30)], 3)

    # both wings raised, the far one dropped to a hint behind the near one —
    # swept the other way it lands straight on top of the tail
    for s_, dep, dx, fill in ((1, .52, -20, "var(--bone-far)"), (1, 1.0, 0, "var(--bone)")):
        w = (54 + dx, -34 * dep)
        o.append(f'<g fill="{fill}">'
                 + limb((-14 + dx, 2), (16 + dx, -20 * dep), 5.6, 3.2)
                 + limb((16 + dx, -20 * dep), w, 4.6, 2.6)
                 + "".join(
                     f'<path d="{ribbon([(w[0] - j * 3, w[1] + j * 2 * dep), (w[0] + k * .45, w[1] + (k * .34 - 16) * dep), (w[0] + k * .95, w[1] + (k * .62 - 40) * dep)], [5.5, 4.6, 1.2])}"/>'
                     for j, k in enumerate((8, 26, 44, 60, 74)))
                 + '</g>')

    o.append(f'<g {BONE}>' + "".join(
        ribs(back, 7, .08, .92, lambda u: 26 + 16 * math.sin(min(1, (u + .2) / 1.2) * math.pi), rake=14, stout=.52)) + '</g>')
    o.append(f'<g {BONE}>' + limb((8, 6), (18, 36), 6.4, 3.6) + limb((18, 36), (6, 62), 5.4, 3)
             + foot((6, 62), [(-8, 74, 3), (6, 78, 0), (20, 74, -3)], 3.2) + '</g>')
    o.append(f'<g {SPINE}>' + "".join(spine(tail, 7, 10, 3.6) + spine(back, 7, 12, 11)
                                     + spine(neck, 8, 10, 7)) + '</g>')
    # skull + the long straight beak
    o.append(f'<path {BONE} d="{catmull([(-56, -38), (-64, -50), (-78, -54), (-90, -48), (-92, -38), (-84, -32), (-68, -30)], closed=True)}"/>')
    o.append(f'<path {BONE} d="{ribbon([(-90, -46), (-108, -50), (-126, -52)], [6.5, 3.6, .9])}"/>')
    o.append(f'<path {BONE} d="{ribbon([(-90, -40), (-108, -46), (-124, -50)], [4.5, 2.4, .7])}"/>')
    o.append('<ellipse cx="-76" cy="-44" rx="4.6" ry="5" fill="var(--socket)"/>')
    return "\n      ".join(o)


# ══ AMMONITE ═══════════════════════════════════════════════════════════════

def ammonite(turns=2.9, a=2.1, b=0.19):
    """Deliberately the plain one: a single-weight dark spiral with septa
    ticks, not the filled chambered shell. Not every specimen should be a
    showpiece — a layer where all thirteen are equally worked reads as
    wallpaper. This one, and the grit, are the quiet register the statement
    specimens are loud against. It is a real log spiral either way
    (r = a·e^(bθ)); only the rendering is simple."""
    n = 130
    th_max = turns * 2 * math.pi
    pts = [(a * math.exp(b * (th_max * i / (n - 1))) * math.cos(th_max * i / (n - 1)),
            -a * math.exp(b * (th_max * i / (n - 1))) * math.sin(th_max * i / (n - 1)))
           for i in range(n)]
    o = [f'<path d="{catmull(pts)}" fill="none" stroke="var(--bone-line)" '
         f'stroke-width="2.4" stroke-linecap="round"/>']
    sep = []
    for i in range(19):
        th = th_max * (0.30 + 0.70 * i / 18)
        r = a * math.exp(b * th)
        cx, cy = r * math.cos(th), -r * math.sin(th)
        rin = a * math.exp(b * (th - 2 * math.pi))
        sep.append(f'M{_f(cx)} {_f(cy)} L{_f(rin * math.cos(th))} {_f(-rin * math.sin(th))}')
    o.append(f'<path d="{" ".join(sep)}" fill="none" stroke="var(--bone-line)" '
             f'stroke-width="1.5" stroke-linecap="round"/>')
    return "\n      ".join(o)


# ══ LOOSE PIECES ═══════════════════════════════════════════════════════════

def jawbone():
    """A toothed mandible — the most legible 'this is a fossil' object at small
    size, which is why it carries most of the scatter the old pebbles did.
    Slim, with the coronoid rising at the back; a fat crescent reads as a saw
    blade rather than a bone."""
    d = path_of(("l", tooth_edge((-34, 1), (20, -4), 14, 4.8, up=True)),
                ("c", [(26, -6), (32, -16), (34, -4), (30, 3), (6, 8), (-16, 8), (-34, 5)]))
    return f'<path {BONE} d="{d}"/>'


def femur():
    p = arc_pts((-32, -6), (32, 6), 0.05, 9)
    return f'<path {BONE} d="{ribbon(p, [11, 6.8, 4.8, 4.1, 3.9, 4.1, 4.8, 7.2, 11.5])}"/>'


def claw():
    p = arc_pts((-17, -11), (15, 13), -0.28, 8)
    return f'<path {BONE} d="{ribbon(p, [8, 6.6, 5.3, 4.1, 3.0, 2.0, 1.2, .5])}"/>'


def pebble():
    """Grit, not bone — so it opts out of the cast's keyline. Inheriting a
    4.4-wide near-black outline turned each pebble into a dark blob that read
    as a stain on the soil rather than a stone in it."""
    return ('<g stroke="none">'
            '<ellipse cx="0" cy="0" rx="6.5" ry="4.6" fill="rgba(44,29,13,.26)"/>'
            '<ellipse cx="-1.8" cy="-1.4" rx="2.4" ry="1.5" fill="rgba(242,234,216,.16)"/>'
            '</g>')


PARTS = [("fx-v", bead_shape), ("fx-rib", rib_shape)]

DEFS = [
    ("fx-trex", trex, "tyrannosaur, lateral — boxy fenestrated skull, open toothed jaw, 11 ribs, three-bone pelvis, both legs, 26-bead tail"),
    ("fx-tri", triceratops, "ceratopsian — scalloped frill, brow and nose horns, beak"),
    ("fx-ptero", pterosaur, "pterosaur — crested skull, membranes on the elongated fourth finger"),
    ("fx-snake", snake, "serpent, coiled — 30-bead chain with paired ribs"),
    ("fx-cham", chameleon, "chameleon — casque skull, zygodactyl feet, spiral tail"),
    ("fx-bird", bird, "bird — spread wing with five primaries, long beak"),
    ("fx-ammonite", ammonite, "log spiral r=2.1e^0.19θ, plain single-weight line"),
    ("fx-jaw", jawbone, "toothed jaw fragment"),
    ("fx-femur", femur, "long bone with expanded epiphyses"),
    ("fx-claw", claw, "recurved claw"),
    ("fx-pebble", pebble, "grit"),
]

# ── placement ──────────────────────────────────────────────────────────────
# Hand-placed against the band's real content boxes, measured in the browser at
# 1440x900 rather than guessed. Re-derived when the band was compacted from
# 1625 to 1418 (see "the band comes in" in styles.css): the SIDE margins were
# untouched by that — the copy still runs x 154-1301 — but every vertical
# region moved, and the gap the mission used to leave above the coverage went
# from 120px to 56px, which is no longer a hole a femur fits in.
#
# Open regions now: the top strip above the statement (y 0-130, full width),
# the two side margins (x < 154 and x > 1301, clear top to bottom), two pockets
# either side of the centred coverage head — left x 158-340 and right
# x 1100-1282, both y 813-1098 — the thin gap at y 803-859, and the floor below
# the coverage footnote (y 1365+), where the next section's rounded sheet
# slides over whatever sits there.
#
# After changing anything here: regenerate, then `python3 _src/verify-beds.py`
# with a server on :8899. It measures the boxes live and will name any
# specimen that has landed on copy.
BAND_W, BAND_H = 1440, 1112

# specimens rendered in the simple register — see ammonite() for why
PLAIN = {"fx-ammonite"}

SCENE = [
    # BAND_H tracks the band. preserveAspectRatio is none, so a stale value
    # does not move these specimens, it SQUASHES them: at 1418 over a 716px
    # band every one rendered at half height. Retuned twice — 1418 -> 716
    # when the statement and the coverage grid came out, then 716 -> 1077
    # when the block was rebuilt centred, then 1077 -> 1112 when the figure
    # tiles took the panel's plate and gained their spacing. Scale every
    # y by the same ratio when you change it.
    # fx-tri is back, at medium scale, in the RIGHT margin. Its earlier
    # retirement note said no clear field fits it, and at full size that is
    # still true: the specimen is 326x185 native and each margin is ~150
    # wide. What makes it fit is the rotation — stood nose-up at 74 deg and
    # scaled .50 it sweeps 134x182, into x 1296-1430, y 831-1013. Worth the
    # room because it is the one specimen in the cast with a silhouette a
    # passer-by can name.
    #
    # It went in the LEFT margin first, under the jaw fragment it replaces,
    # and that margin turns out to be unusable below y 876: the cover-strip
    # ends at 927 and the trail-rail then runs from 917 to well past the
    # band floor, filling x 10-170 the whole way. A specimen there sits
    # under the pink ribbon with only a tail showing.
    #
    # Neither hazard is caught by verify-beds.py, so do not treat a clean
    # run there as proof. The rail belongs to the NEXT section, not to the
    # band, and the verifier only walks the band's own subtree; and it
    # allows a floor specimen to run 130px past the bottom (BURIED), which
    # suits the half-sunk specimens but would pass this one with its head,
    # frill and horns below the cut. Check the right margin by eye if the
    # mission copy ever reflows.
    # top strip, above the statement copy
    ("fx-ammonite", 236, 118, 0, .446),
    # left margin — nothing below y 876; the trail-rail owns it
    ("fx-ammonite", 78, 508, 0, .446),
    # right margin
    ("fx-claw", 1378, 440, 20, 1.0),
    ("fx-ammonite", 1376, 606, 0, .446),
    ("fx-tri", 1380, 940, 74, .50),
]
GRIT = [(300, 31, .9), (980, 36, .7), (196, 196, .8), (1300, 234, .7),
        (110, 409, 1.0), (1355, 548, .8), (700, 650, .9),
        (1352, 659, .7), (104, 730, .9), (120, 980, .8), (1350, 1019, .7)]


def scene():
    body = []
    for name, fn in PARTS:
        body.append(f'    <g id="{name}">{fn()}</g>')
    for name, fn, note in DEFS:
        # the plain specimens carry their own line weights — handing them the
        # cast's 4.4 keyline would bury the thing that makes them plain
        plain = name in PLAIN
        attrs = ('fill="none"' if plain else
                 'stroke="var(--bone-line)" stroke-width="4.4" '
                 'stroke-linejoin="round" paint-order="stroke"')
        body.append(f'    <!-- {note} -->\n    <g id="{name}" {attrs}>\n    {fn()}\n    </g>')
    defs = "\n".join(body)

    uses = "\n".join(
        f'    <use href="#{n}" transform="translate({x} {y})'
        + (f' rotate({r})' if r else "")
        + (f' scale({sc})' if abs(sc - 1) > .005 else "") + '"/>'
        for n, x, y, r, sc in SCENE)
    grit = "\n".join(f'    <use href="#fx-pebble" transform="translate({x} {y}) scale({sc})"/>'
                      for x, y, sc in GRIT)

    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {BAND_W} {BAND_H}"
     preserveAspectRatio="none" role="presentation">
  <!-- GENERATED by _src/fossils_gen.py — do not hand-edit; regenerate instead.
       The bedded half of the fossil layer. Loaded as a background image so the
       ~60KB of path data caches separately instead of riding along in the HTML
       on every page view, and so it never blocks first paint.
       preserveAspectRatio=none: the band's height moves with its content, and
       these are placed against real content boxes at 1440px, so they stretch
       with it rather than re-centring. -->
  <defs>
{defs}
    <filter id="fx-lift" x="-6%" y="-6%" width="112%" height="112%">
      <feDropShadow dx="0" dy="3" stdDeviation="3.4" flood-color="#120d06" flood-opacity=".62"/>
    </filter>
  </defs>
  <g filter="url(#fx-lift)">
{uses}
{grit}
  </g>
</svg>
'''
    for tok, hexv in PALETTE.items():
        svg = svg.replace(f"var({tok})", hexv)
    return svg


if __name__ == "__main__":
    import pathlib, sys
    out = pathlib.Path(__file__).resolve().parent.parent / "beds.svg"
    svg = scene()
    if "var(--" in svg:
        sys.exit("unsubstituted token left in output: " + svg[svg.index("var(--"):][:40])
    out.write_text(svg)
    print(f"wrote {out} ({len(svg):,} bytes) — {len(SCENE)} specimens, {len(GRIT)} grit")
