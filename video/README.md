# Hero video

The hero has a **full-bleed video slot that is already wired up**. If the files
are missing the hero falls back to an animated canvas field of real worksheet
pages, so the page is never broken.

| File | What | Target size |
|---|---|---|
| `hero.mp4` | H.264 MP4, 1920×1080, no audio track | under 5 MB |
| `hero.webm` | VP9 WebM, same clip | under 3 MB |
| `hero-poster.jpg` | First frame — also what mobile and reduced-motion see | under 200 KB |

Then:

```bash
cd ~/lantern-teach-landing && vercel deploy --prod --yes
```

## What is in there now — the sunrise clip

`_src/hero-raw.mp4` (a copy of
`~/personal/lantern-teach-ui/static/lantern-teach-hero.mp4`): an illustrated
teacher cycling to a schoolhouse at sunrise. 1280×720, 24 fps, 10.005 s,
2.1 Mbps, with an AAC track that is stripped on the way in.

It replaced a photographed classroom interior, and two things followed from
that which are **not** in the encode recipe below — see `styles.css` v15 and
`_src/contrast-hero.md`:

- The hero's daylight lift and copy plate are switched **off**. They existed to
  drag the dark classroom up into the cream page; over an already-pale
  illustration they bleached the subject out.
- `--seam` and the scroll cue's colour were re-measured against the new
  footage. The cue had to flip from cream to ink — it measured 2.0:1 over the
  sunrise field.

**Ship it ungraded.** No `eq`, no `vignette`, no `unsharp`. The source is a
finished illustration, not raw camera footage, and every filter that helped the
classroom clip hurts this one.

**And ship it unpainted (v22).** The same now goes for the CSS side, which used
to do in the browser what this section forbids in ffmpeg. The four-knob grade
(`--hero-con/-sat/-bri/-hue`) is neutral, the `filter` on the `<video>` is
`none`, and the scrim's top paper fade is gone — the hero renders the decoded
frame and nothing else. `styles.css` v22 has the reasoning and the way back.

The hero box is `aspect-ratio: 16 / 9` above 1181px for the same reason: it is
`object-fit: cover`, so a box that is not the clip's ratio is a crop, and the
crop was magnifying the frame ~1.35x on a wide window. Replacing this clip with
one of a different aspect means changing that ratio too.

### Two things to check on any replacement clip

1. **Black edge columns.** This source arrives with up to 8 near-black columns
   on its right edge and 1–2 on its left. They are invisible at 16:9 but the
   hero is `object-fit: cover`, so any viewport **wider** than 16:9 crops
   vertically and paints them as dark bars down the edges of the page. The crop
   below removes them. Measure before trusting it:

   ```bash
   python3 - <<'PY'
   import numpy as np, subprocess, io
   from PIL import Image
   raw = subprocess.run(["ffmpeg","-v","error","-i","_src/hero-raw.mp4",
       "-frames:v","1","-f","image2pipe","-vcodec","png","-"],capture_output=True).stdout
   a = np.asarray(Image.open(io.BytesIO(raw)).convert("L"), dtype=float)
   print("left cols ", [round(a[:,x].mean()) for x in range(6)])
   print("right cols", [round(a[:,-1-x].mean()) for x in range(12)])
   PY
   ```

2. **The loop seam.** This clip is a slow push-in and does not loop: the last
   frame against frame 0 measures a mean absolute difference of **15.4**,
   against 1.36 for an ordinary frame step — a visible pop every ten seconds.

   **The shipped file wears that pop on purpose.** An earlier build closed it
   with a 1s `xfade` self-dissolve, which cost the last second and shipped a
   9s clip; the call now is that the whole 10s of the source plays, seam and
   all. If you want the smooth loop back, put `split`/`trim`/`xfade` back into
   the chain below — it is one filter, and it costs you second ten:

   ```bash
   CHAIN="[0:v]crop=1260:708:10:6,scale=1920:1080:flags=lanczos,format=yuv420p,split=2[m][h];\
   [m]trim=0:9,setpts=PTS-STARTPTS[main];[h]trim=0:1,setpts=PTS-STARTPTS[head];\
   [main][head]xfade=transition=fade:duration=1:offset=8[out]"
   ```

### The recipe that produced the current files

Straight through: crop the black edges, upscale, encode. No trim, no fade —
240 frames at 24fps, the source's full 10s.

```bash
# lossless intermediate, so the two encodes below are measured against the same
# thing and the CRF ladder means something
ffmpeg -y -i _src/hero-raw.mp4 \
  -vf "crop=1260:708:10:6,scale=1920:1080:flags=lanczos,format=yuv420p" -r 24 \
  -c:v ffv1 -an /tmp/ref.mkv

ffmpeg -y -i /tmp/ref.mkv -c:v libx264 -crf 18 -preset veryslow \
  -x264-params "aq-mode=3" -pix_fmt yuv420p -movflags +faststart -an hero.mp4

ffmpeg -y -i /tmp/ref.mkv -c:v libvpx-vp9 -crf 20 -b:v 0 -row-mt 1 \
  -cpu-used 1 -pix_fmt yuv420p -an hero.webm

ffmpeg -y -i hero.mp4 -vframes 1 -q:v 2 hero-poster.jpg
```

`crop=1260:708:10:6` drops the black edges and holds 16:9 to within 0.1%.
`-an` strips the source's audio track.

**Why CRF 18/20 and not lower.** Measured as SSIM against `/tmp/ref.mkv`, x264
gives 0.9949 at CRF 16 (6.0 MB), 0.9940 at 18 (4.3 MB) and 0.9931 at 20
(3.1 MB) — the curve is flat because what the extra bits buy is a more faithful
copy of the *source's own* compression artefacts. VP9 at CRF 20 matches x264
CRF 20's 0.9931 in 2.2 MB, which is why the webm is the one most visitors get.

Banding was the real risk in a clip that is mostly a pale sky gradient, and it
is worth re-checking rather than assuming: the shipped file holds 26 distinct
luma levels in a 4× sky crop against 25 in the lossless reference, so the
encode adds none — the quantisation is the source's.

The `<video>` element already carries `autoplay muted loop playsinline preload="auto"`.
`muted` and `playsinline` are the two that are non-negotiable — without them iOS and
every modern browser refuse to autoplay.

## Generating a replacement (Runway Gen-4, Sora, Kling — any of them)

Generate 3–5 variations and pick one; budget about $2–4.

The clip in the hero today is an illustration, not photography, and the prompt
that produced it lives with the source in `~/personal/lantern-teach-ui`. What
follows is the brief that the *page* imposes, whichever way you go.

**A photographic alternative, if you ever go back that way:**

```
Slow push-in across a sunlit primary school classroom in the late afternoon,
empty desks with open exercise books and colourful paper, warm golden light
through a window, dust motes drifting, shallow depth of field, soft focus,
cream and terracotta colour palette, calm and unhurried, no people, no faces,
no text, no logos, photorealistic, seamless loop, 6 seconds
```

### Non-negotiable constraints

- **No children, and no faces.** This is a school-facing site: an AI-generated
  child in the hero of a page about children's data is an obvious own-goal.
  The current clip has an adult teacher in it, cycling away from camera — a
  figure from behind at that distance is fine, a face is not.
- **No legible text.** Video models garble letterforms; it reads as broken.
- **Slow motion only.** A headline sits on top of this. Fast movement makes it
  unreadable and cheap-looking.
- **Warm palette.** Every app screenshot on this page is warm and light. A cool
  blue-grey or dark navy clip makes the site look like two different companies.
- **Keep the right third quiet.** The planner card sits there from 1081px up
  and it is translucent, so anything with a dark subject under it shows through
  as a smudge. The current clip does not honour this — the cyclist rides
  straight under the card. That is a known, accepted compromise, not a pattern
  to copy.
- **Check what the copy will sit on.** With the wash knobs at zero the type is
  ink straight onto footage. Run `python3 _src/verify-hero.py` before shipping
  any replacement; the red `em` in the headline has the least headroom.

## Post-processing

Needs `brew install ffmpeg`. **Use the recipe further up this file** — it is
the one that produced the shipped files and it is measured.

The numbers that used to live here (`-crf 30` for x264, `38` for VP9) were
sized for a soft, dark, photographic clip where nobody would see the
difference. They are far too lossy for the illustration in the hero now: flat
areas and clean edges are exactly what a high CRF destroys, and the whole point
of this hero is that it looks hand-drawn rather than compressed. If you are
replacing the clip, re-run the CRF ladder against a lossless intermediate
rather than reusing a number from either era.

If the loop point is visible, either trim to the cleanest cycle:

```bash
ffmpeg -i raw.mp4 -ss 0.4 -t 5.2 -c copy trimmed.mp4
```

…or dissolve the tail into the head with the `xfade` chain above, which is what
the current clip needs — a push-in has no clean cycle to find.

## How the fallback works

`site.js` checks whether `hero.mp4` actually loads. Three outcomes:

1. **Video loads** → it plays, the canvas is removed.
2. **No video file (now)** → the canvas document field animates instead.
3. **`prefers-reduced-motion`** → the poster image is shown, the video never
   downloads, and the canvas never starts.

So the page is never broken and never wastes a 4 MB download on someone who has
asked their OS for less motion.

---

# The hero card's "See how it works" button

The glass card in the hero has a play-style button. It currently **scrolls to the
walkthrough** rather than playing anything, because there is no overview film yet — I
won't ship a button that claims a video exists when it doesn't.

The lightbox video player is already built. To turn the button into a real
"Watch a 2-min overview":

1. Drop your film in as `video/overview.mp4` (same ffmpeg compression as above).
2. In `index.html`, find the `.hf-btn` button and replace its `onclick` with:

```html
<button class="hf-btn" type="button" data-lb data-lb-video="video/overview.mp4">
  <i><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></i>
  Watch a 2-min overview
</button>
```

That's the whole change — `site.js` already handles `data-lb-video`, opening the
clip full-screen with controls, Esc to close, and scroll locked behind it.

The same applies to the tutor page's card in `tutor/index.html` (use `../video/…`).


## Fine-detail clips (dust, snow, sparks) — do NOT use the CRF above

`-crf 30/38` is fine for the hero's soft curtain motion. It **starves** anything
built from small bright specks: H.264 spends its bits on the big smooth
gradients and merges the specks into blobs. The sundowner band shipped at
494 kbps against a 2,139 kbps source and read as mush.

Two things decide how the dust looks on screen, and only one of them is the encode:

1. **How much the layout magnifies it.** `.dusk` is taller than 16:9, so
   `object-fit: cover` was scaling a 720p clip 1.70× (3.39 device px per source
   px on a retina panel) — specks 1.7× life size, crossing 1.7× more screen per
   second. Fixed in `styles.css` (`v11`) by making `.dusk-media` a sticky
   viewport-tall window. Measure it before blaming the file:
   `max(elementW / videoWidth, elementH / videoHeight) * devicePixelRatio`.
2. **Resolution and bitrate.** Ship 1080p even when the source is 720p — an
   offline lanczos upscale beats the browser's bilinear at these ratios.

The recipe that produced the current `dust.*` (source `_src/dust-raw.mp4`,
1280×720, 24 fps, 10.005 s):

```bash
GRADE="[0:v]delogo=x=1126:y=561:w=78:h=78,\
eq=brightness=-0.07:saturation=0.88,vignette=PI/6,\
scale=1920:1080:flags=lanczos,unsharp=5:5:0.42:5:5:0.0,\
format=yuv420p,split=2[m][h];\
[m]trim=0:9,setpts=PTS-STARTPTS[main];[h]trim=0:1,setpts=PTS-STARTPTS[head];\
[main][head]xfade=transition=fade:duration=1:offset=8[out]"

ffmpeg -i _src/dust-raw.mp4 -filter_complex "$GRADE" -map "[out]" -r 24 \
  -c:v libx264 -crf 26 -preset slow -tune film -x264-params "aq-mode=3" \
  -pix_fmt yuv420p -movflags +faststart -an video/dust.mp4      # 2.0 MB

ffmpeg -i _src/dust-raw.mp4 -filter_complex "$GRADE" -map "[out]" -r 24 \
  -c:v libvpx-vp9 -crf 33 -b:v 0 -row-mt 1 -cpu-used 2 \
  -pix_fmt yuv420p -an video/dust.webm                          # 0.9 MB

ffmpeg -ss 4 -i video/dust.mp4 -vframes 1 -q:v 2 video/dust-poster.jpg  # 65 KB
```

- `delogo` removes the generator's sparkle watermark — Gemini bakes one into the
  bottom-right. Check that corner on every new clip.
- `-tune film` keeps the deblocker off the specks; `aq-mode=3` spends bits where
  the eye looks. Both matter more here than the CRF number.
- The `xfade` self-loop dissolves the last second into the first, so the clip
  loops seamlessly (measured seam 1.73 vs 1.17 for an ordinary frame step).
- **Never slow one of these clips with `setpts` + a higher `-r`.** That
  duplicates frames (the old file held 473 frames but only 216 unique) and the
  drift stutters. Fix apparent speed in the layout, not the timeline.
- The poster is not a throwaway: on mobile and under reduced motion it is the
  *only* thing anyone sees. Match the video's resolution; the old one was
  1280×720 at 20 KB and looked like a smear.
