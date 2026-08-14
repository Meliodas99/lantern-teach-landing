/* ============================================================================
   LANTERN — motion layer
   GSAP + ScrollTrigger. Everything here is progressive enhancement: if GSAP
   fails to load, or the visitor asks for reduced motion, the page is still
   complete and readable — elements just sit at their final values.

   Load order matters: vendor/gsap.min.js, vendor/ScrollTrigger.min.js, then
   this file, then site.js (which keeps the non-scroll behaviour: forms, FAQ,
   nav, the typing loop).
   ========================================================================= */
(function () {
  "use strict";

  var REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var MOBILE = matchMedia("(max-width: 860px)").matches;
  var HAS_GSAP = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";

  /* If we can't or shouldn't animate, make sure nothing is left invisible.
     Every animated element starts at opacity 1 in CSS — GSAP sets the "from"
     state itself — so there is nothing to undo. We only kill the canvas and
     let the video/poster stand in. */
  if (!HAS_GSAP || REDUCED) {
    document.documentElement.classList.add("no-motion");
    initHeroMedia(true);
    /* Section videos sit at opacity 0 until their JS marks them ready, and
       that JS is below this return — so without this they'd leave an empty
       band rather than falling back to the poster still. */
    document.querySelectorAll("[data-secvid]").forEach(posterSwap);
    /* The trail never scrubs here, but the curve should still be drawn — as a
       finished line, since every step reads as already reached. drawTrail is a
       hoisted declaration, so this is safe before its body. The bead stays
       hidden: a finished stroke has no nib still resting on it, and there's no
       scrub here to fade it out with. */
    var doneTrail = drawTrail(true);
    if (doneTrail) {
      doneTrail.nodes.forEach(function (n) { n.el.classList.add("lit"); });
    }
    return;
  }

  /* Replace a video with its poster image, so a still stands in wherever the
     clip won't play (reduced motion, mobile). */
  function posterSwap(v) {
    var poster = v.getAttribute("poster");
    if (poster) {
      var img = document.createElement("img");
      img.src = poster;
      img.alt = "";
      v.parentNode.insertBefore(img, v);
    }
    v.remove();
  }

  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add("has-motion");

  /* --------------------------------------------------------------------- */
  /* 1 · Hero — video with canvas fallback                                  */
  /* --------------------------------------------------------------------- */
  initHeroMedia(false);

  function initHeroMedia(staticOnly) {
    var video = document.querySelector("[data-hero-video]");
    var canvas = document.querySelector("[data-hero-canvas]");

    /* The <source> elements carry data-src, not src, so the browser never
       starts the ~1.3 MB download during parse. We opt in below, which means
       phones and reduced-motion visitors pay nothing for a video they will
       never see — they get the poster still instead. */
    if (staticOnly || MOBILE) {
      if (video) {
        video.removeAttribute("autoplay");
        var poster = video.getAttribute("poster");
        if (poster) {
          var img = document.createElement("img");
          img.src = poster;
          img.alt = "";
          img.className = "hero-poster";
          video.parentNode.insertBefore(img, video);
        }
        video.remove();
      }
      if (canvas) canvas.remove();
      return;
    }

    if (!video) {
      if (canvas) startDocField(canvas);
      return;
    }

    /* Opt in to the download now that we know it will actually be used. */
    var srcs = video.querySelectorAll("source[data-src]");
    if (srcs.length) {
      Array.prototype.forEach.call(srcs, function (s) {
        s.setAttribute("src", s.getAttribute("data-src"));
      });
      video.load();
    }

    /* Does the video actually exist? Until the user drops a file in
       video/, the <source> 404s and we fall back to the canvas field. */
    var settled = false;
    var decide = function (ok) {
      if (settled) return;
      settled = true;
      if (ok) {
        video.classList.add("on");
        if (canvas) canvas.remove();
      } else {
        video.remove();
        if (canvas) startDocField(canvas);
      }
    };

    video.addEventListener("loadeddata", function () { decide(true); });
    video.addEventListener("error", function () { decide(false); }, true);
    /* <source> errors don't bubble to <video> in every browser. */
    Array.prototype.forEach.call(video.querySelectorAll("source"), function (s) {
      s.addEventListener("error", function () {
        if (video.networkState === 3 || !video.videoWidth) decide(false);
      });
    });
    setTimeout(function () { decide(!!video.videoWidth); }, 2600);
  }

  /* Canvas fallback: the real generated worksheet pages, drifting in depth.
     This is the product itself as the hero visual — not abstract noise. */
  function startDocField(canvas) {
    var ctx = canvas.getContext("2d");
    var srcs = (canvas.getAttribute("data-pages") || "").split(",").filter(Boolean);
    if (!srcs.length) { canvas.remove(); return; }

    var pages = [];
    var loaded = 0;
    srcs.forEach(function (src, i) {
      var img = new Image();
      img.onload = function () {
        loaded++;
        pages.push({
          img: img,
          x: (i / srcs.length) * 1.1 - 0.05 + (i % 2 ? 0.06 : -0.04),
          y: 0.12 + ((i * 0.37) % 0.7),
          z: 0.35 + ((i * 0.23) % 0.6),
          rot: (((i * 47) % 20) - 10) * (Math.PI / 180),
          vy: 0.000018 + ((i * 7) % 5) * 0.0000055,
          vr: ((((i * 13) % 7) - 3) * 0.0000045)
        });
      };
      img.onerror = function () { loaded++; };
      img.src = src;
    });

    var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    function size() {
      var r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    window.addEventListener("resize", size);

    /* Pointer parallax — the field leans toward the cursor, very gently. */
    var px = 0, py = 0, tx = 0, ty = 0;
    if (!MOBILE) {
      window.addEventListener("mousemove", function (e) {
        tx = (e.clientX / window.innerWidth - 0.5) * 2;
        ty = (e.clientY / window.innerHeight - 0.5) * 2;
      }, { passive: true });
    }

    var running = true;
    var io = new IntersectionObserver(function (es) {
      running = es[0].isIntersecting;
      if (running) requestAnimationFrame(frame);
    }, { threshold: 0 });
    io.observe(canvas);

    var t = 0;
    function frame() {
      if (!running) return;
      t++;
      px += (tx - px) * 0.045;
      py += (ty - py) * 0.045;
      ctx.clearRect(0, 0, w, h);

      pages.forEach(function (p) {
        p.y -= p.vy * 16;
        p.rot += p.vr * 16;
        if (p.y < -0.45) p.y = 1.25;

        var scale = 0.34 + p.z * 0.4;
        var pw = w * 0.30 * scale;
        var ph = pw * 1.414; /* A4 */
        var depth = 0.4 + p.z * 0.9;
        var cx = p.x * w + px * 34 * depth;
        var cy = p.y * h + py * 22 * depth + Math.sin((t * 0.004) + p.x * 6) * 7;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(p.rot + Math.sin(t * 0.0016 + p.x * 3) * 0.02);
        ctx.globalAlpha = 0.13 + p.z * 0.30;
        ctx.shadowColor = "rgba(40,30,20,0.20)";
        ctx.shadowBlur = 34 * p.z;
        ctx.shadowOffsetY = 14 * p.z;
        ctx.fillStyle = "#fff";
        rr(ctx, -pw / 2, -ph / 2, pw, ph, 5);
        ctx.fill();
        ctx.shadowColor = "transparent";
        try { ctx.drawImage(p.img, -pw / 2, -ph / 2, pw, ph); } catch (e) {}
        ctx.restore();
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  /* Section videos (e.g. the curriculum-map animation) follow the same rule
     as the hero: never downloaded on mobile or under reduced motion, and
     only started once they are actually near the viewport. */
  document.querySelectorAll("[data-secvid]").forEach(function (v) {
    if (MOBILE) { posterSwap(v); return; }
    var started = false;
    new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) { if (started) v.pause(); return; }
      if (!started) {
        started = true;
        v.querySelectorAll("source[data-src]").forEach(function (sc) {
          sc.setAttribute("src", sc.getAttribute("data-src"));
        });
        v.load();
        v.addEventListener("loadeddata", function () { v.classList.add("on"); });
      }
      var pr = v.play();
      if (pr && pr.catch) pr.catch(function () {});
    }, { rootMargin: "200px 0px" }).observe(v);
  });

  /* --------------------------------------------------------------------- */
  /* 2 · Hero entrance — one timeline, runs on load                         */
  /* --------------------------------------------------------------------- */
  var heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });
  heroTl
    .from("[data-hero] .hero-rail", { y: -14, opacity: 0, duration: 0.7 })
    .from("[data-hero] h1 .word", { yPercent: 118, duration: 1.0, stagger: 0.055 }, "-=0.45")
    .from("[data-hero] .hs-lede", { y: 22, opacity: 0, duration: 0.8 }, "-=0.62")
    .from("[data-hero] .hero-cta > *", { y: 18, opacity: 0, duration: 0.7, stagger: 0.09 }, "-=0.55")
    .from("[data-hero] .hero-tags span", { y: 12, opacity: 0, duration: 0.6, stagger: 0.08 }, "-=0.5")
    .from("[data-hero] .hero-scroll", { opacity: 0, duration: 0.6 }, "-=0.3");

  /* --------------------------------------------------------------------- */
  /* 3 · Generic scroll reveals — batched so staggers read as groups        */
  /* --------------------------------------------------------------------- */
  ScrollTrigger.batch("[data-fade]", {
    start: "top 86%",
    once: true,
    onEnter: function (batch) {
      gsap.from(batch, {
        y: 40, opacity: 0, duration: 0.85, stagger: 0.13, ease: "power2.out",
        overwrite: true
      });
    }
  });

  /* Headlines split into words, rising from behind a mask. */
  document.querySelectorAll("[data-lines]").forEach(function (el) {
    var words = el.querySelectorAll(".word");
    if (!words.length) return;
    gsap.from(words, {
      scrollTrigger: { trigger: el, start: "top 84%", once: true },
      yPercent: 115, duration: 0.95, stagger: 0.045, ease: "power3.out"
    });
  });

  /* Count-ups. */
  document.querySelectorAll("[data-count]").forEach(function (el) {
    var end = parseFloat(el.getAttribute("data-count"));
    var o = { v: 0 };
    gsap.to(o, {
      scrollTrigger: { trigger: el, start: "top 90%", once: true },
      v: end, duration: 1.5, ease: "power2.out",
      onUpdate: function () {
        el.textContent = end % 1 ? o.v.toFixed(1) : Math.round(o.v);
      }
    });
  });

  /* --------------------------------------------------------------------- */
  /* 4 · The marker trail — one curve, filling behind a travelling bead     */
  /* --------------------------------------------------------------------- */

  /* Draw the rail at pixel size and drop a checkpoint node on the curve
     beside every step. Hoisted: the reduced-motion branch above calls it too.
     The path is built here rather than in the markup because a viewBox
     stretched to the section's height would scale the dash lengths away from
     the lengths getPointAtLength reports — the fill would then lag the bead. */
  function drawTrail(filled) {
    var sec = document.querySelector("[data-trail]");
    if (!sec) return null;
    var rail = sec.querySelector(".trail-rail");
    var svg = sec.querySelector(".tr-svg");
    var pale = sec.querySelector(".tr-pale");
    var lit = sec.querySelector(".tr-lit");
    var steps = [].slice.call(sec.querySelectorAll(".tstep"));
    if (!rail || !svg || !lit || !steps.length) return null;

    var W = rail.clientWidth;
    var H = rail.clientHeight;
    if (!W || !H) return null;

    /* A serpentine: alternating bends of a fixed height, rather than one lazy S
       stretched over the whole section. The section is several viewports tall,
       so a two-bend curve reads as a straight line on screen — the bend has to
       repeat every screenful to be visible at all. Where it rides, how far it
       bends and how often are all CSS knobs (--trail-cx / --trail-swing /
       --trail-wave on .trail-in) — read them back so the curve is tunable from
       the stylesheet alongside the stroke and the bead. */
    var cs = getComputedStyle(rail);
    var knob = function (name, fallback) {
      var v = parseFloat(cs.getPropertyValue(name));
      return isNaN(v) ? fallback : v;
    };
    var cx = W * knob("--trail-cx", 0.5);
    var a = W * knob("--trail-swing", 0.2);
    var wave = Math.max(240, knob("--trail-wave", 900));
    var r = function (n) { return Math.round(n * 10) / 10; };

    /* Both control points of a segment sit on the same side, so the curve
       bulges out and returns to the centre line with a vertical tangent —
       which is what keeps the joins between bends smooth. */
    /* The rail box runs to the bottom of .trail-in, which includes its bottom
       padding — several hundred px of empty drift below the last step. Left
       alone the curve ran the whole way and stopped dead in that gap. End it
       just past the last step instead; stroke-linecap: round then closes it
       with a half-circle. Leave a half stroke of room below the end point so
       that cap isn't clipped by .trail's overflow: hidden. */
    var railTopY = rail.getBoundingClientRect().top;
    var lastStep = steps[steps.length - 1];
    var lastY = lastStep.getBoundingClientRect().bottom - railTopY;
    var stroke = knob("--trail-stroke", 60);
    var end = Math.min(H - stroke / 2 - 2, Math.max(lastY + stroke * 0.15, H * 0.25));

    var bends = Math.max(2, Math.round(end / wave));
    var top = 4, span = end - top;
    var d = "M " + r(cx) + " " + top;
    for (var b = 1; b <= bends; b++) {
      var y0 = top + span * ((b - 1) / bends);
      var y1 = top + span * (b / bends);
      var side = cx + a * (b % 2 ? 1 : -1);
      d += " C " + r(side) + " " + r(y0 + (y1 - y0) * 0.34) +
           ", " + r(side) + " " + r(y0 + (y1 - y0) * 0.66) +
           ", " + r(cx) + " " + r(y1);
    }

    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    pale.setAttribute("d", d);
    lit.setAttribute("d", d);

    var total = lit.getTotalLength();
    lit.style.strokeDasharray = total;
    lit.style.strokeDashoffset = filled ? 0 : total;

    /* Sample the curve once, then hang each checkpoint off the sample nearest
       that step's number line. */
    var samples = [];
    for (var i = 0; i <= 400; i++) {
      var at = (i / 400) * total;
      var pt = lit.getPointAtLength(at);
      samples.push({ at: at, x: pt.x, y: pt.y });
    }

    rail.querySelectorAll(".tr-node").forEach(function (n) { n.remove(); });
    var railTop = rail.getBoundingClientRect().top;
    var nodes = steps.map(function (s) {
      var y = s.getBoundingClientRect().top - railTop + 24;
      var best = samples[0];
      samples.forEach(function (sm) {
        if (Math.abs(sm.y - y) < Math.abs(best.y - y)) best = sm;
      });
      var node = document.createElement("span");
      node.className = "tr-node";
      node.style.left = best.x + "px";
      node.style.top = best.y + "px";
      rail.appendChild(node);
      return { el: node, at: best.at / total };
    });

    return { sec: sec, rail: rail, lit: lit, total: total, nodes: nodes, steps: steps };
  }

  (function markerTrail() {
    var t = drawTrail(false);
    if (!t) return;
    var bead = t.sec.querySelector(".tr-bead");
    var p = 0;

    /* The bead is the marker's nib — it should lift off the page as the stroke
       runs out, not park on the tip. Fade it across the last stretch of the
       scrub, finishing before the very end so it's fully gone by the time the
       stroke closes on its round cap rather than smudging inside it. */
    var FADE_FROM = 0.88, FADE_TO = 0.96;

    function place(at) {
      p = at;
      var len = t.total * at;
      t.lit.style.strokeDashoffset = t.total - len;
      var pt = t.lit.getPointAtLength(len);
      bead.style.left = pt.x + "px";
      bead.style.top = pt.y + "px";
      bead.classList.add("ready");
      var fade = at <= FADE_FROM ? 1 : 1 - (at - FADE_FROM) / (FADE_TO - FADE_FROM);
      bead.style.opacity = Math.max(0, Math.min(1, fade));
      t.nodes.forEach(function (n) { n.el.classList.toggle("lit", at >= n.at - 0.005); });
    }
    place(0);

    ScrollTrigger.create({
      trigger: t.rail,
      start: "top 62%",
      end: "bottom 58%",
      scrub: 0.45,
      onUpdate: function (self) { place(self.progress); }
    });

    /* Each step lights as it reaches the reading line and stays lit behind
       you — the stamped time and its screenshot come with it. */
    t.steps.forEach(function (s) {
      ScrollTrigger.create({
        trigger: s,
        start: "top 72%",
        end: "bottom 45%",
        onToggle: function (self) { s.classList.toggle("on", self.isActive); },
        onLeave: function () { s.classList.add("done"); },
        onEnterBack: function () { s.classList.remove("done"); }
      });
    });

    /* Resize, font swap, lazy image — anything that moves the steps redraws
       the curve before ScrollTrigger recalculates against it. */
    ScrollTrigger.addEventListener("refreshInit", function () {
      var next = drawTrail(false);
      if (next) t = next;
    });
    ScrollTrigger.addEventListener("refresh", function () { place(p); });
  })();

  /* --------------------------------------------------------------------- */
  /* 5 · Horizontal document gallery                                        */
  /* --------------------------------------------------------------------- */
  /* Horizontal document gallery removed — 3 cards now sit static and
     centred (see .hs-track in styles.css), no pin/scrub needed. */

  /* --------------------------------------------------------------------- */
  /* 6 · Parallax + section colour handoff                                  */
  /* --------------------------------------------------------------------- */
  document.querySelectorAll("[data-par]").forEach(function (el) {
    var k = parseFloat(el.getAttribute("data-par")) || 0.1;
    gsap.to(el, {
      yPercent: -k * 100,
      ease: "none",
      scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: 0.6 }
    });
  });

  /* --------------------------------------------------------------------- */
  /* 7 · Cursor-tracked 3D tilt with a specular highlight                   */
  /* --------------------------------------------------------------------- */
  if (!MOBILE) {
    document.querySelectorAll("[data-tilt3d]").forEach(function (el) {
      var max = parseFloat(el.getAttribute("data-tilt3d")) || 9;
      var rx = gsap.quickTo(el, "rotationX", { duration: 0.5, ease: "power3" });
      var ry = gsap.quickTo(el, "rotationY", { duration: 0.5, ease: "power3" });
      var sc = gsap.quickTo(el, "scale", { duration: 0.5, ease: "power3" });

      el.addEventListener("mousemove", function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        ry((px - 0.5) * max * 2);
        rx((0.5 - py) * max * 2);
        el.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
        el.style.setProperty("--my", (py * 100).toFixed(1) + "%");
        el.classList.add("lit");
      });
      el.addEventListener("mouseleave", function () {
        rx(0); ry(0); sc(1);
        el.classList.remove("lit");
      });
      el.addEventListener("mouseenter", function () { sc(1.014); });
    });
  }

  /* --------------------------------------------------------------------- */
  /* 8 · Magnetic buttons — removed                                         */
  /* --------------------------------------------------------------------- */
  /* The hero pills used to lean toward the pointer. Even pinned to their
     untransformed centre and capped inside their own padding, a button that
     drifts while you are aiming at it reads as broken rather than alive, so
     the whole effect is gone. Hover is carried by colour and shadow (.btn in
     styles.css) and the arrow nudge; nothing here moves a CTA any more. */

  /* --------------------------------------------------------------------- */
  /* 8b · Planner window — rows type themselves in real time, on a loop      */
  /* --------------------------------------------------------------------- */
  document.querySelectorAll("[data-uidemo]").forEach(function (ui) {
    var gen = ui.querySelector(".ud-gen");
    var rows = gsap.utils.toArray(ui.querySelectorAll(".ud-row"));
    var txts = rows.map(function (r) { return r.querySelector(".ud-txt"); });
    /* The badges live outside .uidemo (they hang in the figure's side gutters),
       so scope the lookup to the figure, not the window. */
    var badgeScope = ui.closest(".hf-photo") || ui;
    var badges = gsap.utils.toArray(badgeScope.querySelectorAll(".ud-badge"));
    var spin = ui.querySelector(".ud-row.alt svg");
    if (!rows.length || txts.indexOf(null) !== -1) return;

    /* The full strings live in the HTML so no-motion visitors read the
       finished plan; the animation clears and retypes them. */
    var fulls = txts.map(function (t) { return t.textContent; });

    if (spin) {
      gsap.to(spin, { rotation: 360, duration: 3.2, ease: "none",
                      repeat: -1, transformOrigin: "50% 50%" });
    }

    var cursor = document.createElement("span");
    cursor.className = "ud-cursor";

    /* Hidden up-front only when the animation will actually run. The metric
       badges stay visible through every phase of the loop. */
    gsap.set(rows, { opacity: 0 });

    var tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 0.45 });
    tl.call(function () {
      txts.forEach(function (t) { t.textContent = ""; });
    }, null, 0);
    tl.fromTo(gen, { scale: 1 }, { scale: 0.9, duration: 0.13, yoyo: true,
                                   repeat: 1, ease: "power1.inOut" }, 0);

    var t = 0.35;
    rows.forEach(function (row, i) {
      tl.fromTo(row, { opacity: 0, y: 12 },
                     { opacity: 1, y: 0, duration: 0.26, ease: "power2.out" }, t);
      var full = fulls[i];
      var proxy = { c: 0 };
      var dur = Math.max(0.5, full.length * 0.022);
      tl.fromTo(proxy, { c: 0 }, {
        c: full.length, duration: dur, ease: "none",
        onStart: function () { rows[i].appendChild(cursor); },
        onUpdate: function () { txts[i].textContent = full.slice(0, Math.round(proxy.c)); },
        onComplete: function () { txts[i].textContent = full; }
      }, t + 0.16);
      t += 0.16 + dur + 0.22;
      /* The badges drift on a CSS keyframe animation, so the beat-emphasis
         must not touch `transform` — it would cancel the float. Lift the
         shadow instead. */
      var lift = { boxShadow: "0 18px 44px rgba(20,15,5,0.42)",
                   duration: 0.24, yoyo: true, repeat: 1, ease: "power1.inOut" };
      if (i === 1 && badges[0]) tl.to(badges[0], lift, t - 0.1);
      if (i === 3 && badges[1]) tl.to(badges[1], lift, t - 0.1);
    });
    tl.call(function () {
      if (cursor.parentNode) cursor.parentNode.removeChild(cursor);
    }, null, t + 0.15);
    tl.to({}, { duration: 4.4 }, t + 0.15);
    tl.to(rows, { opacity: 0, duration: 0.4, ease: "power1.in" }, t + 4.55);

    ScrollTrigger.create({
      trigger: ui,
      start: "top 92%",
      end: "bottom top",
      onToggle: function (self) { self.isActive ? tl.play() : tl.pause(); }
    });
  });

  /* --------------------------------------------------------------------- */
  /* 9 · Nav state                                                          */
  /* --------------------------------------------------------------------- */
  /* The bar is not part of the first screen. The hero is one picture and one
     sentence, and a chrome strip across the top of it is the one thing that
     makes it read as a website rather than a view. So the nav starts hidden
     and drops in only once the reader has left the hero behind — by then they
     are travelling through the page and want the way out to be in reach.

     Two triggers, not one, because the two states are about different things:
     `.stuck` is the hairline that separates the bar from the content sliding
     under it, and `.revealed` is whether the bar exists at all. Hiding is done
     with a transform rather than display so the bar slides in and is pulled
     back up, rather than blinking in and out of existence. */
  var nav = document.querySelector(".nav");
  if (nav) {
    ScrollTrigger.create({
      start: "top -80",
      end: 99999,
      onToggle: function (self) { nav.classList.toggle("stuck", self.isActive); }
    });

    /* Past the hero, not past a round number: on a short laptop window and a
       tall desktop one, "when the hero is gone" is a different scroll distance,
       and only the hero's own bottom edge knows which. Falls back to one
       viewport if the page has no hero to measure. */
    var hero = document.querySelector("[data-hero]") || document.querySelector(".nav ~ section");

    /* Arms the CSS. Set here, immediately before the trigger that clears it,
       so the bar is only ever hidden when something exists to bring it back —
       and set on the same frame, so a reader who loads already scrolled down
       does not see the bar jump out and back. */
    document.documentElement.classList.add("nav-hides");

    /* `.parked` takes the hidden bar out of flow so the hero can reach the top
       of the window, and it is the reason scrolling back up needs handling in
       two steps rather than one. Going out, the bar has to STAY sticky for the
       length of the slide — parking it early re-anchors it to the top of the
       document and it disappears on the spot instead of being pulled up. So:
       park on transitionend, once the slide has actually finished.

       Coming back in, the order reverses — unpark FIRST, on the same frame the
       transform is released, or the bar would animate down while still anchored
       to the document and slide in from the wrong place.

       Parked at rest, because at load the reader is at the top and that is the
       hidden state; the transitionend below only ever confirms it. */
    nav.classList.add("parked");

    nav.addEventListener("transitionend", function (e) {
      /* Only the slide decides this — border-color and visibility finish on
         their own schedules and would park the bar mid-travel. */
      if (e.propertyName !== "transform" || e.target !== nav) return;
      if (!nav.classList.contains("revealed")) nav.classList.add("parked");
    });

    /* Waiting for transitionend is right in the middle of the page, and wrong
       near the top of it. A sticky bar mid-page is pinned to the window, so
       while it slides away its layout row sits far above the reader and costs
       nothing. Approaching the top, that row comes back into view: an un-parked
       bar lays its own height of empty bar-coloured paper above the hero and
       pushes the picture down by it, then snaps it back when transitionend
       finally parks it. Scroll up gently and the 0.34s slide finishes long
       before the row is reachable, so it never shows. Flick up fast — or land
       on a smooth-scrolled anchor — and the row arrives mid-slide. That band,
       and the jump when it goes, is the flicker.

       The threshold is measured off the bar's own height rather than a round
       number, because that height IS the band — it is exactly how far the hero
       gets pushed down while the row is still in flow. Measured live, since the
       row is 74px at desk width and shorter on a phone.

       Doubled, because parking has to happen before the band is drawn rather
       than as it appears. At one height the swap lands on the frame the row is
       already intruding and the correction is visible as a jump; at two there
       is a full bar of runway left, and the reader crosses into the top of the
       page with the bar long since out of flow.

       Parking here is safe precisely because it is unrevealed — the bar is
       already off-screen under its own transform, so there is no travel left to
       protect, and .cut drops the remainder rather than letting an absolute bar
       finish sliding back over the hero's top edge. */
    var atTop = function () {
      if (nav.classList.contains("revealed")) return;
      if (nav.classList.contains("parked")) return;
      var y = window.scrollY || window.pageYOffset || 0;
      if (y > nav.offsetHeight * 2) return;
      nav.classList.add("parked", "cut");
    };
    window.addEventListener("scroll", atTop, { passive: true });

    ScrollTrigger.create({
      trigger: hero || document.body,
      start: hero ? "bottom top+=10%" : "top top+=90%",
      end: 99999,
      onToggle: function (self) {
        /* `.cut` has to go before the transform is released, and on its own
           frame — dropping both together would apply the un-transformed state
           while the transition is still suppressed, and the bar would appear
           fully in place instead of sliding down. Reading a layout property in
           between forces the style flush that separates them. */
        if (self.isActive) {
          nav.classList.remove("parked", "cut");
          void nav.offsetHeight;
        }
        nav.classList.toggle("revealed", self.isActive);
      }
    });
  }

  /* Images that arrive late (lazy) shift layout — recalculate once settled. */
  window.addEventListener("load", function () { ScrollTrigger.refresh(); });
})();

/* ============================================================================
   Dusk handoff — the hero footage pushes in very slightly as it leaves, so the
   scroll into the dusk band gains a little depth. Deliberately transform-only:
   animating `filter` on the video promoted it to its own compositor layer and
   Chrome left it visibly desaturated after scrolling back to the top, so the
   day-to-evening shift is carried entirely by the band's own gradients.
   ========================================================================= */
(function () {
  if (document.documentElement.classList.contains("no-motion")) return;
  if (typeof window.gsap === "undefined" || typeof window.ScrollTrigger === "undefined") return;
  var dusk = document.querySelector("[data-dusk]");
  var heroMedia = document.querySelector("[data-hero] .hero-media");
  if (!dusk || !heroMedia) return;

  gsap.to(heroMedia, {
    scale: 1.045,
    ease: "none",
    scrollTrigger: {
      trigger: "[data-hero]",
      start: "top top",
      end: "bottom 35%",
      scrub: 0.5
    }
  });

  /* The band's copy used to drift slower than the footage for depth. That
     tween targeted .dusk-in, which held the display statement the band no
     longer opens on. It does NOT transfer to .mission-in: that element carries
     [data-fade], so a scrub on the same transform races its reveal and leaves
     it stranded ~53px off — precisely the failure --strand exists to catch.
     The band is painted rather than filmed now, so there is no footage left
     for the copy to have depth against. Removed rather than re-pointed. */
})();

/* ---------------------------------------------------------------------------
   Margin rule — the tutor page's walkthrough ([data-mrule]).
   A straight vertical scrub: the ribbon bookmark lies down the printed margin
   rule, and each step flips .on as the ribbon's tail passes its mark anchor
   (which cascades that step's CSS beats — ticks, pencil lines, pizza, ring).
   Deliberately simpler than the teach trail: no path maths, no bead easing —
   a child's margin is ruled, so the ribbon just descends. The tail is drawn
   by CSS at the ribbon's own bottom edge, so only ONE value is animated
   here; there is no separate head element to keep in sync. Self-contained IIFE
   with its own guards because the main module above returns early under
   no-motion (its html.no-motion class + CSS park this section finished). */
(function () {
  var mr = document.querySelector("[data-mrule]");
  if (!mr) return;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  var steps = Array.prototype.slice.call(mr.querySelectorAll(".mr-step"));

  if (reduced || !hasGsap) {
    /* html.no-motion is already set by the module above; .on completes the
       picture so every beat's final state applies */
    steps.forEach(function (s) { s.classList.add("on"); });
    return;
  }

  var box = mr.querySelector(".mr-steps");
  var fill = mr.querySelector(".mr-fill");
  var anchors = [], cap = 0;

  function measure() {
    /* Anchor on the mark's BOTTOM edge, not its centre. A step's tick is
       white and is struck into the ribbon, so it must not be allowed to
       draw until the solid band has covered the whole mark — anchoring at
       the centre (or letting .on fire early on a slop) leaves a white tick
       sitting on bare cream paper for the length of the fade. The tail is
       drawn BELOW .mr-fill's height and is not solid ribbon, so it does not
       count as coverage: height alone has to pass the mark. */
    anchors = steps.map(function (s) {
      var m = s.querySelector(".mr-mark");
      return s.offsetTop + (m ? m.offsetTop + m.offsetHeight : 24);
    });
    /* the ribbon runs the whole page: it is laid into the book from the top
       of the walkthrough to the foot of the last entry, so no stretch of
       printed rule is left bare below the final mark. The tail (drawn by CSS
       below the band) is allowed to hang past that edge, the way a bookmark
       sits proud of the page it marks. */
    cap = box.offsetHeight;
  }
  measure();

  /* Step state is read off the ribbon's ACTUAL painted height, not off the
     scrub's progress, and it is sampled on its own rAF rather than inside
     onUpdate. Both halves of that matter:

     · scrub:0.45 eases progress toward its target, and onUpdate fires only
       while that easing is still running. On a fast scroll (or a jump into
       the section) the ribbon paints far ahead of the value the toggle loop
       last saw, so a step the ribbon had visibly passed stayed dimmed with
       its ring still showing — the ribbon leading its own steps by up to a
       second. Reading fill.offsetHeight closes that gap by construction:
       whatever is on screen is what the steps are judged against.

     · onUpdate also stops firing once the scrub settles, which could leave
       the last step stale. A rAF that only touches the DOM when a step's
       state actually flips costs nothing when the section is parked. */
  ScrollTrigger.create({
    trigger: box,
    start: "top 62%",
    /* the ribbon now runs to the foot of the box, so the scrub has to be
       finished by the time that foot is on screen — otherwise the last
       stretch of ribbon would still be painting after the reader has passed
       the final entry. Ending on the box's own bottom edge lands the ribbon's
       cut tail exactly where the walkthrough stops. */
    end: "bottom 92%",
    scrub: 0.45,
    onRefreshInit: measure,
    onUpdate: function (self) {
      fill.style.height = Math.min(box.offsetHeight * self.progress, cap).toFixed(1) + "px";
    }
  });

  var state = steps.map(function () { return false; });
  (function sync() {
    var h = fill.offsetHeight;
    for (var i = 0; i < steps.length; i++) {
      var on = anchors[i] <= h;
      if (on !== state[i]) {
        state[i] = on;
        steps[i].classList.toggle("on", on);
      }
    }
    requestAnimationFrame(sync);
  })();
})();

/* The paper planes that cross the sundowner band live in planes.js — pure
   canvas with no GSAP dependency, so they are kept out of the scroll module. */
