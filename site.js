/* ============================================================================
   LANTERN — behaviour layer
   Everything here is non-scroll behaviour: word splitting (which motion.js
   then animates), the squiggle underline, the typing loop, the FAQ accordion,
   the contact form and the tutor page's constellation canvas.

   All scroll-linked motion lives in motion.js (GSAP + ScrollTrigger).
   This file must run BEFORE motion.js so the .word spans exist to animate.
   ========================================================================= */
(function () {
  "use strict";

  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* -------------------------------------------------- split headlines
     Wrap every word in a masked span so GSAP can raise them one by one.
     Recurses through child elements (e.g. <em class="kw squig">) so markup
     inside the headline keeps its styling. Each word becomes:
       <span class="word-m"><span class="word">…</span></span>
     …with the outer span clipping, so the inner one rises from nothing. */
  function splitWords(el) {
    var nodes = Array.prototype.slice.call(el.childNodes);
    nodes.forEach(function (n) {
      if (n.nodeType === 3) {
        if (!n.textContent.trim()) return;
        var frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(function (tok) {
          if (!tok) return;
          if (/^\s+$/.test(tok)) {
            frag.appendChild(document.createTextNode(" "));
            return;
          }
          var mask = document.createElement("span");
          mask.className = "word-m";
          var w = document.createElement("span");
          w.className = "word";
          w.textContent = tok;
          mask.appendChild(w);
          frag.appendChild(mask);
        });
        el.replaceChild(frag, n);
      } else if (n.nodeType === 1 && n.tagName.toLowerCase() !== "svg") {
        splitWords(n);
      }
    });
  }
  if (!reduced) {
    document.querySelectorAll("[data-lines]").forEach(function (el) {
      splitWords(el);
      el.classList.add("split-ready");
    });
  }

  /* -------------------------------------------------- squiggle underline */
  document.querySelectorAll(".squig").forEach(function (s) {
    s.insertAdjacentHTML(
      "beforeend",
      '<svg class="squig-svg" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">' +
        '<path pathLength="1" vector-effect="non-scaling-stroke" d="M2 8 Q 14 3 27 7 T 52 7 T 76 7 T 98 5" fill="none"/></svg>'
    );
  });

  /* -------------------------------------------------- ink choreography
     [data-ink] elements run a CSS-only "written onto the page" sequence
     keyed off a single .in class — every beat is a delayed transition in
     styles.css, so JS only decides WHEN: once, at 35% visible. Under
     reduced motion the CSS parks the finished state, but we still add .in
     so nothing is left waiting on a class that never comes. */
  (function () {
    var els = document.querySelectorAll("[data-ink]");
    if (!els.length) return;
    if (reduced || !("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        io.unobserve(en.target);
      });
    }, { threshold: 0.35 });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* -------------------------------------------------- typing loop */
  document.querySelectorAll("[data-type]").forEach(function (el) {
    var strings;
    try {
      strings = JSON.parse(el.getAttribute("data-strings") || "[]");
    } catch (e) {
      strings = [];
    }
    if (!strings.length) return;
    if (reduced) { el.textContent = strings[0]; return; }

    var si = 0, ci = 0, deleting = false, live = false;

    /* Don't burn timers on a section nobody is looking at. */
    if ("IntersectionObserver" in window) {
      var tio = new IntersectionObserver(function (es) {
        live = es[0].isIntersecting;
        if (live && !started) { started = true; setTimeout(tick, 500); }
      }, { threshold: 0 });
      tio.observe(el);
    } else { live = true; }
    var started = false;

    function tick() {
      if (!live) { setTimeout(tick, 600); return; }
      var s = strings[si];
      if (!deleting) {
        ci++;
        el.textContent = s.slice(0, ci);
        if (ci === s.length) { deleting = true; setTimeout(tick, 1700); return; }
        setTimeout(tick, 34 + Math.random() * 40);
      } else {
        ci--;
        el.textContent = s.slice(0, ci);
        if (ci === 0) {
          deleting = false;
          si = (si + 1) % strings.length;
          setTimeout(tick, 420);
          return;
        }
        setTimeout(tick, 14);
      }
    }
    if (!("IntersectionObserver" in window)) { started = true; setTimeout(tick, 900); }
  });

  /* ------------------------------------------------- FAQ accordion
     <details> works with no JS at all; this only adds "one open at a time". */
  document.querySelectorAll("[data-faq]").forEach(function (wrap) {
    var all = wrap.querySelectorAll("details");
    all.forEach(function (d) {
      d.addEventListener("toggle", function () {
        if (!d.open) return;
        all.forEach(function (o) { if (o !== d) o.open = false; });
      });
    });
  });

  /* ------------------------------------------------- contact form
     Posts to the configured endpoint; otherwise falls back to a pre-filled
     mail draft so the CTA is never a dead end. */
  document.querySelectorAll("[data-form]").forEach(function (form) {
    var endpoint = form.getAttribute("data-endpoint") || "";
    var mailto = form.getAttribute("data-mailto") || "";
    var msg = form.querySelector(".form-msg");
    var btn = form.querySelector("button[type=submit]");

    function show(kind, text) {
      if (!msg) return;
      msg.className = "form-msg " + kind;
      msg.textContent = text;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = new FormData(form);
      if ((data.get("company") || "").length) return; // honeypot: silently drop bots

      var name = (data.get("name") || "").toString().trim();
      var email = (data.get("email") || "").toString().trim();
      if (!name || !email) { show("err", "Please add your name and email so we can reply."); return; }

      if (!endpoint || endpoint.indexOf("YOUR_") === 0) {
        var body = [];
        data.forEach(function (v, k) {
          if (k === "company" || !String(v).trim()) return;
          body.push(k.charAt(0).toUpperCase() + k.slice(1) + ": " + v);
        });
        window.location.href =
          "mailto:" + (mailto || "hello@example.com") +
          "?subject=" + encodeURIComponent("Lantern — school demo request") +
          "&body=" + encodeURIComponent(body.join("\n"));
        show("ok", "Opening your email app — send the draft and we'll reply within two working days.");
        return;
      }

      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = "Sending…"; }
      fetch(endpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
        .then(function (r) {
          if (!r.ok) throw new Error("bad status");
          form.reset();
          show("ok", "Thank you — that's with us. We'll be in touch within two working days.");
        })
        .catch(function () {
          show("err", "Something went wrong sending that. Email us directly at " + (mailto || "hello@example.com") + " and we'll pick it up.");
        })
        .finally(function () {
          if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label || "Request a demo"; }
        });
    });
  });

  /* ------------------------------------------------- hero pill rotator
     Cycles Plan / Prepare / Mark on the hero card. Pure decoration, so it
     stops entirely under reduced motion with the first pill left active. */
  document.querySelectorAll("[data-rotate]").forEach(function (wrap) {
    var pills = wrap.querySelectorAll("span");
    if (pills.length < 2) return;
    pills[0].classList.add("on");

    var timer = null, i = 0;
    function setActive(n) {
      pills[i].classList.remove("on");
      i = n;
      pills[i].classList.add("on");
    }
    if (!reduced) {
      timer = setInterval(function () { setActive((i + 1) % pills.length); }, 2200);
    }

    /* Once these are navigation, an attract loop that keeps moving the
       highlight away from what the visitor just chose is wrong. Stop on
       first interaction and hold their selection. */
    pills.forEach(function (pill, n) {
      var claim = function () {
        if (timer) { clearInterval(timer); timer = null; }
        setActive(n);
      };
      pill.addEventListener("click", claim);
      pill.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") claim();
      });
      pill.addEventListener("mouseenter", function () {
        if (timer) { clearInterval(timer); timer = null; }
      });
    });
  });

  /* ------------------------------------------------- lightbox
     Reads a generated document full-screen the way you'd read the paper:
     every page stacked in one scrolling column, each page whole and in its
     own portrait shape rather than blown up to the width of the screen.
     Opened by [data-lb] elements; a trigger stands for a whole document,
     with data-lb-pages listing its page images. Documents sharing a
     data-lb-group are stacked end to end, so one scroll runs through the
     lot. Also plays a video when the trigger carries data-lb-video. */
  (function lightbox() {
    var triggers = [].slice.call(document.querySelectorAll("[data-lb]"));
    if (!triggers.length) return;

    var el = document.createElement("div");
    el.className = "lb";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Document preview");
    el.innerHTML =
      '<button class="lb-close" aria-label="Close preview">&times;</button>' +
      '<button class="lb-nav prev" aria-label="Previous page"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>' +
      '<button class="lb-nav next" aria-label="Next page"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button>' +
      '<div class="lb-stage"><div class="lb-doc"></div></div>' +
      '<div class="lb-bar"><b class="lb-title"></b><span class="lb-hint"></span>' +
      '<a class="lb-dl" download hidden>Download the PDF' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v13m-6-6 6 6 6-6M5 20h14"/></svg></a></div>';
    document.body.appendChild(el);

    var doc = el.querySelector(".lb-doc");
    var title = el.querySelector(".lb-title");
    var dl = el.querySelector(".lb-dl");
    var hint = el.querySelector(".lb-hint");
    var prev = el.querySelector(".lb-nav.prev");
    var next = el.querySelector(".lb-nav.next");
    var stage = el.querySelector(".lb-stage");
    var pages = [], nodes = [], idx = 0, lastFocus = null, video = null;
    /* the page we opened on, held until the reader scrolls for themselves */
    var pendingAnchor = null;

    /* One trigger → one entry per image in data-lb-pages (falling back to the
       single data-lb page), each carrying the caption the bar shows while it
       is the page in view. */
    function pagesOf(t) {
      var list = (t.getAttribute("data-lb-pages") || t.getAttribute("data-lb"))
        .split(",").map(function (s) { return s.trim(); })
        .filter(function (s) { return s; });
      var label = t.getAttribute("data-lb-label") || t.getAttribute("data-lb-title") || "";
      var alt = t.getAttribute("data-lb-alt") || "";
      var pdf = t.getAttribute("data-lb-pdf");
      return list.map(function (src, n) {
        return {
          src: src,
          pdf: pdf,
          alt: alt + (list.length > 1 ? " (page " + (n + 1) + ")" : ""),
          title: list.length > 1
            ? label + " — page " + (n + 1) + " of " + list.length
            : label
        };
      });
    }

    /* A secondary trigger (the "Preview" text button) is a second way into the
       same card, so the page list lives on the card's primary trigger. */
    function primaryFor(t) {
      if (!t.hasAttribute("data-lb-secondary")) return t;
      var g = t.getAttribute("data-lb-group"), src = t.getAttribute("data-lb");
      for (var n = 0; n < triggers.length; n++) {
        var x = triggers[n];
        if (!x.hasAttribute("data-lb-secondary") &&
            x.getAttribute("data-lb-group") === g &&
            x.getAttribute("data-lb") === src) return x;
      }
      return t;
    }

    /* Build the column once per open. The first two pages load eagerly so the
       reader is never staring at a blank sheet; the rest arrive as they near
       the viewport. Each page reserves A4 proportions up front — without a
       box to occupy, an unloaded column is zero-height and scrolling to a
       page lands nowhere — and swaps in its true ratio once it has loaded. */
    function build(list) {
      pages = list;
      doc.textContent = "";
      nodes = list.map(function (p, n) {
        var im = document.createElement("img");
        im.className = "lb-page";
        im.alt = p.alt;
        im.draggable = false;
        if (n > 1) im.loading = "lazy";
        im.addEventListener("load", function () {
          if (im.naturalWidth && im.naturalHeight) {
            im.style.aspectRatio = im.naturalWidth + " / " + im.naturalHeight;
          }
          /* Each page that lands re-flows the column, so the page we opened on
             has to be re-anchored until the reader takes over the scroll. */
          if (pendingAnchor !== null) anchor(pendingAnchor);
        });
        im.src = p.src;
        doc.appendChild(im);
        return im;
      });
    }

    function caption(i) {
      var p = pages[i];
      if (!p) return;
      idx = i;
      title.textContent = p.title;
      if (p.pdf) { dl.href = p.pdf; dl.hidden = false; } else { dl.hidden = true; }
    }

    /* While scrolling, the caption follows whichever page is nearest the
       middle of the stage, so the scroll and the arrows agree on where you
       are. Only geometry the reader can see drives this — on open the index
       is known outright, and measuring a column of not-yet-loaded images
       would just report the wrong page. */
    function sync() {
      if (!nodes.length) return;
      var mid = stage.getBoundingClientRect().top + stage.clientHeight / 2;
      var best = 0, bestD = Infinity;
      for (var n = 0; n < nodes.length; n++) {
        var r = nodes[n].getBoundingClientRect();
        var d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bestD) { bestD = d; best = n; }
      }
      if (best !== idx) caption(best);
    }

    function goTo(i) {
      i = Math.max(0, Math.min(nodes.length - 1, i));
      var n = nodes[i];
      if (!n) return;
      /* scrollIntoView would also scroll the page behind the dialog, so move
         the stage's own scrollTop instead. */
      stage.scrollTop += n.getBoundingClientRect().top - stage.getBoundingClientRect().top
        - (stage.clientHeight - n.offsetHeight) / 2;
      caption(i);
    }

    /* Jump rather than glide, and keep the caption honest. */
    function anchor(i) {
      var was = stage.style.scrollBehavior;
      stage.style.scrollBehavior = "auto";
      goTo(i);
      stage.style.scrollBehavior = was;
    }

    function showVideo(src) {
      stage.classList.add("is-video");
      doc.hidden = true;
      hint.hidden = true;
      dl.hidden = true;
      title.textContent = "";
      prev.hidden = next.hidden = true;
      video = document.createElement("video");
      video.className = "lb-video";
      video.src = src;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      stage.appendChild(video);
    }

    function open(t) {
      lastFocus = document.activeElement;
      var g = t.getAttribute("data-lb-group");
      var vsrc = t.getAttribute("data-lb-video");
      el.classList.add("on");
      document.body.style.overflow = "hidden";

      if (vsrc) {
        pages = []; nodes = [];
        showVideo(vsrc);
      } else {
        /* One card, one document: the column holds that document's pages and
           nothing else, so "all 8 pages" means what the card promised. */
        build(pagesOf(primaryFor(t)));
        stage.classList.remove("zoom", "is-video");
        doc.hidden = false;
        hint.textContent = pages.length > 1
          ? "Scroll through all " + pages.length + " pages · click a page to zoom"
          : "Click the page to zoom";
        hint.hidden = false;
        prev.hidden = next.hidden = pages.length < 2;

        var src = t.getAttribute("data-lb");
        var i = 0;
        for (var n = 0; n < pages.length; n++) {
          if (pages[n].src === src) { i = n; break; }
        }
        pendingAnchor = i;
        anchor(i);
      }
      el.querySelector(".lb-close").focus();
    }

    function close() {
      el.classList.remove("on");
      document.body.style.overflow = "";
      pendingAnchor = null;
      if (video) { video.pause(); video.remove(); video = null; }
      stage.classList.remove("is-video");
      doc.hidden = false;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    triggers.forEach(function (t) {
      t.addEventListener("click", function (e) { e.preventDefault(); open(t); });
      if (t.tagName !== "BUTTON" && t.tagName !== "A") {
        t.setAttribute("tabindex", "0");
        t.setAttribute("role", "button");
        t.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(t); }
        });
      }
    });

    el.querySelector(".lb-close").addEventListener("click", close);
    el.addEventListener("click", function (e) { if (e.target === el) close(); });
    stage.addEventListener("click", function (e) {
      if (e.target === stage || e.target === doc) close();
    });
    /* A whole page on screen reads as paper but shrinks the small print, so
       the page itself is the zoom control: zoomed, the column widens past the
       viewport and the stage pans. */
    doc.addEventListener("click", function (e) {
      if (e.target.classList.contains("lb-page")) {
        var keep = nodes.indexOf(e.target);
        pendingAnchor = null;
        stage.classList.toggle("zoom");
        anchor(keep);
      }
    });

    /* Any deliberate scroll hands control to the reader — from then on the
       caption is whatever they've scrolled to, not where we opened. */
    ["wheel", "touchstart", "pointerdown"].forEach(function (ev) {
      stage.addEventListener(ev, function () { pendingAnchor = null; }, { passive: true });
    });

    var ticking = false;
    stage.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; sync(); });
    }, { passive: true });

    function step(d) { pendingAnchor = null; goTo(idx + d); }
    prev.addEventListener("click", function () { step(-1); });
    next.addEventListener("click", function () { step(1); });
    document.addEventListener("keydown", function (e) {
      if (!el.classList.contains("on")) return;
      if (e.key === "Escape") { close(); return; }
      if (!nodes.length) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault(); step(-1);
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault(); step(1);
      } else if (e.key === "Home") {
        e.preventDefault(); pendingAnchor = null; goTo(0);
      } else if (e.key === "End") {
        e.preventDefault(); pendingAnchor = null; goTo(nodes.length - 1);
      }
    });
  })();

  /* ------------------------------------------------- constellation
     The tutor page's curriculum-map moment: drifting subject-coloured nodes
     joined into a prerequisite graph; pointer proximity lights the local
     neighbourhood. Pure canvas, pauses when off-screen. */
  var cvs = document.getElementById("constellation");
  if (cvs && !reduced) {
    var ctx = cvs.getContext("2d");
    var COLS = ["#cf8517", "#3f7d54", "#4f7fb8", "#b5673a"];
    var nodes = [], W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var mx = -999, my = -999, running = false;

    function size() {
      var r = cvs.getBoundingClientRect();
      W = r.width; H = r.height;
      cvs.width = Math.round(W * dpr);
      cvs.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    }
    function build() {
      var n = W < 700 ? 26 : 46;
      nodes = [];
      for (var i = 0; i < n; i++) {
        nodes.push({
          x: Math.random() * W, y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.16, vy: (Math.random() - 0.5) * 0.16,
          r: 1.6 + Math.random() * 2.4,
          c: COLS[i % COLS.length]
        });
      }
    }
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < nodes.length; i++) {
        var a = nodes[i];
        a.x += a.vx; a.y += a.vy;
        if (a.x < 0 || a.x > W) a.vx *= -1;
        if (a.y < 0 || a.y > H) a.vy *= -1;
        for (var j = i + 1; j < nodes.length; j++) {
          var b = nodes[j];
          var dx = a.x - b.x, dy = a.y - b.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < 132) {
            var near = Math.min(
              dist(a.x, a.y, mx, my), dist(b.x, b.y, mx, my)
            ) < 130;
            ctx.globalAlpha = (1 - d / 132) * (near ? 0.5 : 0.16);
            ctx.strokeStyle = near ? a.c : "#6f7a6d";
            ctx.lineWidth = near ? 1.1 : 0.7;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }
      nodes.forEach(function (p) {
        var near = dist(p.x, p.y, mx, my) < 130;
        ctx.globalAlpha = near ? 0.95 : 0.55;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (near ? 1.7 : 1), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    }
    function dist(x1, y1, x2, y2) {
      var a = x1 - x2, b = y1 - y2;
      return Math.sqrt(a * a + b * b);
    }
    cvs.addEventListener("pointermove", function (e) {
      var r = cvs.getBoundingClientRect();
      mx = e.clientX - r.left; my = e.clientY - r.top;
    });
    cvs.addEventListener("pointerleave", function () { mx = my = -999; });
    window.addEventListener("resize", size);
    size();
    new IntersectionObserver(function (es) {
      running = es[0].isIntersecting;
      if (running) requestAnimationFrame(frame);
    }, { threshold: 0 }).observe(cvs);
  }

  /* ------------------------------------------------- the link band's sky
     Deliberately NOT the constellation above it. That canvas draws a graph —
     nodes, edges, pointer proximity — because the tutor page is about how
     objectives connect. This band has one thing to say and one lit object to
     say it with, so the sky only supplies depth: no links, no pointer, no
     hue. Anything more competes with the report card for the eye.

     The field drifts. Position is a pure function of the RAF clock rather
     than an integrated velocity, so the observer below can stop and restart
     the loop for free — no accumulated state to drift out of step, and a
     backgrounded tab resumes where the clock says it should be rather than
     lurching. Every mote wraps a few px outside the canvas, so one leaving
     the top edge re-enters at the bottom and the sky never thins out.

     Speed rides on radius: the bigger motes were already sown brighter, and
     moving them faster is the one cue that makes a flat field read as depth.
     They share a drift direction — up and to the right, against the scroll —
     with enough per-mote scatter that it doesn't read as one sliding sheet.

     Under reduced motion the field is still sown and painted once; a starless
     black rectangle is a worse result than a still one. */
  var sky = document.getElementById("link-sky");
  if (sky) {
    var sctx = sky.getContext("2d");
    var sdpr = Math.min(window.devicePixelRatio || 1, 2);
    var stars = [], sw = 0, sh = 0, sraf = 0, srt = 0;

    function sowSky() {
      var r = sky.getBoundingClientRect();
      sw = r.width; sh = r.height;
      if (!sw || !sh) return false;
      sky.width = Math.round(sw * sdpr);
      sky.height = Math.round(sh * sdpr);
      sctx.setTransform(sdpr, 0, 0, sdpr, 0, 0);
      stars = [];
      var n = Math.round((sw * sh) / 5200);
      for (var i = 0; i < n; i++) {
        var r = 0.25 + Math.random() * 1.05;
        /* -26° ± 25° — up and to the right; canvas y grows downward, so a
           negative angle rises */
        var ang = (-26 + (Math.random() * 50 - 25)) * Math.PI / 180;
        var sp = 2.1 + (r / 1.3) * 5.4;              /* px per second */
        stars.push({
          x: Math.random() * sw,
          y: Math.random() * sh,
          r: r,
          a: 0.12 + Math.random() * 0.42,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          /* each star breathes on its own period and phase — shared values
             make the whole field pulse together and read as a flicker */
          sp: 0.0002 + Math.random() * 0.0006,
          ph: Math.random() * Math.PI * 2
        });
      }
      sowShips();
      return true;
    }

    /* wrap margin: two radii of the largest mote, so nothing pops mid-fade */
    var SKY_PAD = 3;

    function paintSky(t) {
      sctx.clearRect(0, 0, sw, sh);
      var secs = reduced ? 0 : t / 1000;
      var ww = sw + SKY_PAD * 2, wh = sh + SKY_PAD * 2;
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var a = reduced ? s.a : s.a * (0.62 + 0.38 * Math.sin(t * s.sp + s.ph));
        /* double modulo: JS % keeps the sign of the dividend, and drift goes
           negative on both axes */
        var x = (((s.x + s.vx * secs + SKY_PAD) % ww) + ww) % ww - SKY_PAD;
        var y = (((s.y + s.vy * secs + SKY_PAD) % wh) + wh) % wh - SKY_PAD;
        sctx.beginPath();
        sctx.arc(x, y, s.r, 0, Math.PI * 2);
        sctx.fillStyle = "rgba(232,238,228," + a.toFixed(3) + ")";
        sctx.fill();
      }
      if (ships.length) paintShips(secs);
    }

    /* ------------------------------------------------- the little ships
       Flown only where the canvas asks for them ([data-ships], which today
       is the tutor page's promise band). The teach page shares this sky and
       must not get them: that band sits under a lit report card, and a moving
       object beside it would be a second thing to look at.

       Same clock discipline as the motes — position is a pure function of the
       RAF clock, so the observer can park and resume the loop without a lurch
       — but a ship is a drawn object, not a dot, so it also carries a heading.
       It travels flat and bobs on a long sine; the tilt is that bob's own
       slope, which is what keeps a nose pointing where the ship is actually
       going rather than skating sideways through its own drift.

       Sparse and dim on purpose. This is the band that says "a tutor that
       would rather your child understood" — the sentence has to win, so a
       ship is never brighter than a bright mote's neighbourhood, and the
       whole field is at most six of them behind the copy. Under reduced
       motion they park where they were sown, lights held mid-cycle. */
    var SHIPS = sky.hasAttribute("data-ships");
    var ships = [];
    var TAU = Math.PI * 2;

    /* Lanes are the band's own empty rows. A mote can pass under a word and
       nobody minds; a ship is a drawn object, and one crossing the headline
       reads as a smudge over the sentence — the one thing this band can't
       afford. So measure the blocks that actually hold copy and fly the ships
       through the gaps BETWEEN them: the strip above the statement, the room
       the statement leaves before the grid, and whatever is left below it.
       Self-adjusting at every width, and if the gaps collapse (stacked
       layouts, short bands) it gives up and uses the whole band, dimmer. */
    var SHIP_LANE_MIN = 64;   /* a lane thinner than this can't hold a hull */
    var SHIP_LANE_TWO = 260;  /* ‥ or this deep, and it can hold two, stacked */

    /* Two tiers come back. CLEAR lanes are the gaps between the blocks — a
       ship there is in open sky at full strength. GHOST lanes are the blocks
       themselves, minus the statement: this band's gaps are only 72–94px
       tall, so at these hull sizes the clear lanes alone would leave a
       900px-tall band with three ships and a stacked one with a single ship.
       A ghost drifts behind the copy at half strength, which is roughly what
       a bright star already does there. The statement is never either: the
       one sentence this band exists to deliver keeps its own air. */
    function shipRows(sel, pad) {
      var host = sky.getBoundingClientRect();
      var els = sky.parentNode.querySelectorAll(sel), out = [];
      for (var i = 0; i < els.length; i++) {
        var b = els[i].getBoundingClientRect();
        out.push([b.top - host.top - pad, b.bottom - host.top + pad]);
      }
      out.sort(function (p, q) { return p[0] - q[0]; });
      return out;
    }

    function shipLanes() {
      var used = shipRows(".nh-state, .nh-grid, .marquee", 10);
      var clear = [], y = 0, i;
      for (i = 0; i < used.length; i++) {
        if (used[i][0] - y >= SHIP_LANE_MIN) clear.push([y, used[i][0]]);
        y = Math.max(y, used[i][1]);
      }
      if (sh - y >= SHIP_LANE_MIN) clear.push([y, sh]);
      var rows = shipRows(".nh-grid, .marquee", -14), ghost = [];
      for (i = 0; i < rows.length; i++) {
        if (rows[i][1] - rows[i][0] >= SHIP_LANE_MIN) ghost.push(rows[i]);
      }
      return { clear: clear, ghost: ghost };
    }

    function sowShips() {
      ships = [];
      if (!SHIPS || !sw || !sh) return;
      var L = shipLanes(), dim = 1, i, j;
      var lanes = [];
      for (i = 0; i < L.clear.length; i++) lanes.push({ y: L.clear[i], ghost: 0 });
      for (i = 0; i < L.ghost.length; i++) lanes.push({ y: L.ghost[i], ghost: 1 });
      if (!lanes.length) { lanes = [{ y: [0, sh], ghost: 0 }]; dim = 0.62; }
      /* Seats, not a round robin: a lane only takes a second ship if it is
         deep enough to hold both clear of each other, and seat 0 of every
         lane — clear ones first — is claimed before any lane gets a seat 1.
         A thin lane silently doubled up is two ships in the same place. */
      var slots = [];
      for (j = 0; j < 2; j++) {
        for (i = 0; i < lanes.length; i++) {
          var h = lanes[i].y[1] - lanes[i].y[0];
          if (j === 0 || h >= SHIP_LANE_TWO) slots.push(i);
        }
      }
      /* one per ~300px of band width */
      var n = Math.min(Math.max(2, Math.round(sw / 300)), slots.length, 6);
      var taken = [];
      for (i = 0; i < n; i++) taken[slots[i]] = (taken[slots[i]] || 0) + 1;
      /* the hulls take turns from a random start, so no two loads of the page
         read as the same convoy */
      var k0 = Math.floor(Math.random() * 3);
      var seats = [];
      for (i = 0; i < n; i++) {
        var li = slots[i], lane = lanes[li].y;
        var d = 0.1 + Math.random() * 0.9;          /* 0 far ‥ 1 near */
        /* a ghost is always one of the far ones. Small, slow and faint is
           what lets it cross a line of type without smearing it — and read
           as distance rather than as a big ship someone turned down */
        if (lanes[li].ghost) d *= 0.34;
        var ba = 3 + d * 4.5;                       /* bob height */
        var seat = seats[li] || 0; seats[li] = seat + 1;
        var pair = taken[li] > 1;
        /* Two to a lane split it in half and take a half each, heading
           opposite ways — they pass, rather than grinding through one
           another. The half a ship gets is the ship's whole world: its size
           is capped to what that half can hold once the fins and the full
           bob are counted, so the lane decides how big the ship may be
           rather than the other way round. */
        var lo = lane[0], hi = lane[1];
        if (pair) { if (seat) lo = (lo + hi) / 2 + 4; else hi = (lo + hi) / 2 - 4; }
        var len = Math.min(32 + d * 28, Math.max(0, ((hi - lo) / 2 - ba) / 0.32));
        var room = Math.max(0, (hi - lo) / 2 - len * 0.32 - ba);
        ships.push({
          kind: (i + k0) % 3,
          len: len,
          /* start them spaced along the track, so nothing is stacked at the
             moment the band first comes up */
          x: ((i + 0.5) / n) * sw + (Math.random() - 0.5) * (sw / n) * 0.4,
          y: (lo + hi) / 2 + (Math.random() - 0.5) * room * 1.2,
          dir: pair ? (seat ? -1 : 1) : (i % 2 ? -1 : 1),
          sp: 9 + d * 19,                            /* px per second */
          a: (0.26 + d * 0.28) * dim * (lanes[li].ghost ? 0.62 : 1),
          ba: ba,
          bw: 0.34 + Math.random() * 0.26,           /* bob rate, rad/s */
          bp: Math.random() * TAU,
          lp: Math.random() * 12                     /* nav-light phase */
        });
      }
    }

    /* Hulls are drawn in a 44×26 box centred on the origin, nose to +x, and
       scaled by len/44. Four inks, and which one a part gets is a rule, not a
       choice: cream is the lit hull, slate is what's turned away from the
       light, RED is paintwork, and gold is anything actually lit — a window,
       a plume, a nav light. Keeping paint and light on separate colours is
       what stops a 40px shape turning into confetti.

       The red is the page's own --rule-red, the margin rule down the child's
       exercise book. A brighter vermilion would read as a fifth brand colour;
       this one is already in the room. */
    function shipCream(a) { return "rgba(232,238,228," + a.toFixed(3) + ")"; }
    function shipShade(a) { return "rgba(139,164,169," + a.toFixed(3) + ")"; }
    function shipGold(a) { return "rgba(224,167,60," + a.toFixed(3) + ")"; }
    function shipRed(a) { return "rgba(207,115,97," + a.toFixed(3) + ")"; }
    function shipRedDeep(a) { return "rgba(178,85,69," + a.toFixed(3) + ")"; }

    /* the halo every ship carries — what makes a 30px shape read as lit
       rather than as a hole punched in the sky */
    function shipHalo(c, a) {
      var g = c.createRadialGradient(0, 0, 2, 0, 0, 30);
      g.addColorStop(0, "rgba(214,226,216," + (a * 0.20).toFixed(3) + ")");
      g.addColorStop(0.5, "rgba(214,226,216," + (a * 0.06).toFixed(3) + ")");
      g.addColorStop(1, "rgba(214,226,216,0)");
      c.fillStyle = g;
      c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill();
    }

    /* a nav light is a spike, not a sine: held dark, brief flash */
    function blip(t, rate, off) {
      return Math.pow(Math.max(0, Math.sin(t * rate - off)), 9);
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

    function drawRocket(c, a, t) {
      shipHalo(c, a);
      /* plume first, so the hull sits on top of its own exhaust */
      var f = 1 + 0.16 * Math.sin(t * 9.3);
      var g = c.createLinearGradient(-19, 0, -42 * f, 0);
      g.addColorStop(0, shipGold(a * 0.6));
      g.addColorStop(0.45, shipGold(a * 0.22));
      g.addColorStop(1, shipGold(0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-19, -3.6);
      c.quadraticCurveTo(-30 * f, -2.2, -42 * f, 0);
      c.quadraticCurveTo(-30 * f, 2.2, -19, 3.6);
      c.closePath(); c.fill();
      /* fins tuck behind the fuselage, and they are the red: the one painted
         part, the way the fish is white with a red tail */
      c.fillStyle = shipRed(a * 0.95);
      c.beginPath();
      c.moveTo(-6, -5.2); c.lineTo(-12, -12.4); c.lineTo(-18.6, -10.2); c.lineTo(-17.4, -4);
      c.closePath(); c.fill();
      c.fillStyle = shipRedDeep(a * 0.95);
      c.beginPath();
      c.moveTo(-6, 5.2); c.lineTo(-12, 12.4); c.lineTo(-18.6, 10.2); c.lineTo(-17.4, 4);
      c.closePath(); c.fill();
      /* fuselage: a long teardrop, nose at +22, blunt tail cap at -19 */
      c.fillStyle = shipCream(a);
      c.beginPath();
      c.moveTo(22, 0);
      c.bezierCurveTo(12, -6.2, -2, -7, -12, -6.2);
      c.lineTo(-18, -4.6);
      c.quadraticCurveTo(-19.6, 0, -18, 4.6);
      c.lineTo(-12, 6.2);
      c.bezierCurveTo(-2, 7, 12, 6.2, 22, 0);
      c.closePath(); c.fill();
      /* belly in shade — a sliver hugging the underside, not a second tone
         across half the hull, which reads as a decal rather than a solid */
      c.fillStyle = shipShade(a * 0.42);
      c.beginPath();
      c.moveTo(18, 1.4);
      c.bezierCurveTo(10, 6.2, -2, 7, -12, 6.2);
      c.lineTo(-18, 4.6);
      c.quadraticCurveTo(-15, 3.5, -9, 3.6);
      c.bezierCurveTo(1, 3.7, 11, 3, 18, 1.4);
      c.closePath(); c.fill();
      /* the nose cone takes the same red — two red ends, a cream body between */
      c.fillStyle = shipRed(a * 0.9);
      c.beginPath();
      c.moveTo(22, 0);
      c.bezierCurveTo(19.2, -2.6, 16.6, -3.9, 14.4, -4.3);
      c.quadraticCurveTo(16.1, 0, 14.4, 4.3);
      c.bezierCurveTo(16.6, 3.9, 19.2, 2.6, 22, 0);
      c.closePath(); c.fill();
      c.fillStyle = shipGold(a * 0.95);
      c.beginPath(); c.arc(4.4, -0.3, 3.3, 0, TAU); c.fill();
      c.fillStyle = shipCream(a * 0.45);
      c.beginPath(); c.arc(3.4, -1.4, 1.2, 0, TAU); c.fill();
      /* fin-tip nav light */
      c.fillStyle = shipGold(a * (0.2 + 0.8 * blip(t, 2.1, 0)));
      c.beginPath(); c.arc(-12.4, -11.9, 1.2, 0, TAU); c.fill();
    }

    function drawSaucer(c, a, t) {
      shipHalo(c, a);
      /* the light it sits on — kept tight under the hull; wider than this and
         it stops being a glow and becomes a stain hanging off the ship */
      var g = c.createRadialGradient(0, 3.5, 1, 0, 3.5, 11);
      g.addColorStop(0, shipGold(a * 0.3));
      g.addColorStop(1, shipGold(0));
      c.fillStyle = g;
      c.beginPath(); c.ellipse(0, 4.5, 11, 6, 0, 0, TAU); c.fill();
      /* dome, then its window, then the disc across the dome's foot */
      c.fillStyle = shipCream(a * 0.9);
      c.beginPath(); c.ellipse(0, -0.8, 9.4, 8.2, 0, Math.PI, 0); c.fill();
      c.fillStyle = shipGold(a * 0.85);
      c.beginPath(); c.ellipse(1.4, -4.2, 4.3, 3.1, -0.2, 0, TAU); c.fill();
      c.fillStyle = shipCream(a);
      c.beginPath(); c.ellipse(0, -0.4, 21.5, 4.4, 0, 0, TAU); c.fill();
      /* the red rides the disc's underside — the widest, most legible band on
         the ship, and the only painted part of it */
      c.fillStyle = shipRed(a * 0.9);
      c.beginPath(); c.ellipse(0, 1.5, 20.4, 3.4, 0, 0, TAU); c.fill();
      c.fillStyle = shipRedDeep(a * 0.8);
      c.beginPath(); c.ellipse(0, 2.2, 17.6, 2.4, 0, 0, TAU); c.fill();
      /* three rim lights chasing each other along the underside */
      for (var i = 0; i < 3; i++) {
        c.fillStyle = shipGold(a * (0.2 + 0.8 * blip(t, 2.4, i * 0.9)));
        c.beginPath(); c.arc(-11 + i * 11, 2.7, 1.6, 0, TAU); c.fill();
      }
    }

    function drawProbe(c, a, t) {
      shipHalo(c, a);
      /* panels, boom, body, dish — the silhouette does the work at this size,
         so the panel grid is two lines rather than a mesh that turns to mud */
      c.fillStyle = shipShade(a * 0.85);
      c.fillRect(-21, -5.2, 12.4, 10.4);
      c.fillRect(8.6, -5.2, 12.4, 10.4);
      c.fillStyle = shipCream(a * 0.22);
      c.fillRect(-15.4, -5.2, 0.9, 10.4);
      c.fillRect(14.2, -5.2, 0.9, 10.4);
      c.fillRect(-21, -0.45, 12.4, 0.9);
      c.fillRect(8.6, -0.45, 12.4, 0.9);
      c.fillStyle = shipCream(a * 0.65);
      c.fillRect(-9.6, -1.1, 19.2, 2.2);
      c.fillStyle = shipCream(a * 0.6);
      c.fillRect(-0.7, -12.4, 1.4, 7);
      c.fillStyle = shipCream(a);
      rr(c, -6.2, -5.8, 12.4, 11.6, 2.4); c.fill();
      c.fillStyle = shipGold(a * 0.8);
      rr(c, -3.6, -2.6, 4.4, 5.2, 1.2); c.fill();
      /* dish on the leading edge, aimed the way it's travelling — clear of the
         body, or the two ellipses merge into one lens at 30px */
      c.fillStyle = shipCream(a * 0.9);
      c.beginPath(); c.ellipse(9.6, 0, 2.6, 6.2, 0, 0, TAU); c.fill();
      /* the bowl is the red — a satellite's one painted face, and the part
         that leads, so the colour arrives before the rest of the ship does */
      c.fillStyle = shipRed(a * 0.92);
      c.beginPath(); c.ellipse(9.4, 0, 1.9, 4.9, 0, 0, TAU); c.fill();
      c.fillStyle = shipRedDeep(a * 0.85);
      c.beginPath(); c.ellipse(9.1, 0, 1.2, 3.2, 0, 0, TAU); c.fill();
      c.fillStyle = shipGold(a * (0.25 + 0.75 * blip(t, 1.7, 0)));
      c.beginPath(); c.arc(12.2, 0, 1.2, 0, TAU); c.fill();
      /* mast light */
      c.fillStyle = shipCream(a * (0.18 + 0.82 * blip(t, 1.7, 1.4)));
      c.beginPath(); c.arc(0, -12.8, 1.5, 0, TAU); c.fill();
    }

    var SHIP_ART = [drawRocket, drawSaucer, drawProbe];

    function paintShips(secs) {
      for (var i = 0; i < ships.length; i++) {
        var s = ships[i];
        /* a whole hull-length of margin either side, so a ship is fully off
           the canvas before it wraps — no half a rocket blinking at an edge */
        var pad = s.len, ww = sw + pad * 2;
        var x = (((s.x + s.dir * s.sp * secs + pad) % ww) + ww) % ww - pad;
        var ph = secs * s.bw + s.bp;
        /* tilt IS the bob's slope (dy/dt over dx/dt), lifted 1.6× so it reads
           at this size and capped so nothing ever points at the ground */
        var tilt = Math.max(-0.2, Math.min(0.2,
          Math.atan2(Math.cos(ph) * s.ba * s.bw, s.sp) * 1.6));
        var k = s.len / 44;
        sctx.save();
        sctx.translate(x, s.y + Math.sin(ph) * s.ba);
        /* mirror the world for the westbound ships, then tilt inside it: the
           heading stays in travel space and the bank comes out right both ways */
        sctx.scale(s.dir, 1);
        sctx.rotate(tilt);
        sctx.scale(k, k);
        SHIP_ART[s.kind](sctx, s.a, secs + s.lp);
        sctx.restore();
      }
    }

    function skyFrame(t) { paintSky(t); sraf = requestAnimationFrame(skyFrame); }

    function skyStart() {
      if (!sowSky()) return;
      cancelAnimationFrame(sraf);
      if (reduced) paintSky(0);
      else sraf = requestAnimationFrame(skyFrame);
    }

    /* Re-sow WITHOUT touching the loop: a running loop picks the new field up
       on its next frame, and a parked one keeps its still frame. */
    function resow() {
      if (sowSky() && (reduced || !sraf)) paintSky(0);
    }

    function resowSoon() {
      clearTimeout(srt);
      srt = setTimeout(resow, 180);
    }

    window.addEventListener("resize", resowSoon);

    /* The ships' lanes are measured off the band's live layout, so they are
       only as good as the layout at the moment they were measured — and the
       observer below fires 200px early, which on a cold load can be BEFORE
       the webfont swaps in. Fraunces is narrower than the fallback: the
       statement was wrapping to three lines, the band measured 991px instead
       of 915, and every lane came out ~76px stale — which is how a ship ends
       up sitting on "OUR PROMISE". Anything that changes the band's height
       re-sows: the font swap, the counters filling in, a reflow, a rotate.
       (Stars don't care where they land; this is entirely for the ships.) */
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(resowSoon).observe(sky);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(resowSoon);

    new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) skyStart();
      else { cancelAnimationFrame(sraf); sraf = 0; }
    }, { rootMargin: "200px" }).observe(sky);
  }
})();

/* ============================================================================
   Walkthrough wizard mocks. Each `[data-wiz]` figure steps through one of the
   app's real create flows as coded DOM rather than a screenshot, so every
   string stays legible at any width and nothing needs re-shooting when the
   app's chrome changes.

   A wizard is a strip of `.wz-pane`s plus a `.wz-pip` rail. The per-flow
   choreography lives in BEATS below, keyed by the figure's `data-wiz` value;
   everything else — pane switching, rail state, pausing off screen — is shared.

   Runs only while on screen, and never under reduced motion: the CSS parks
   those visitors on the final pane, which is each step's actual payload.
   ========================================================================= */
(function () {
  var figures = [].slice.call(document.querySelectorAll("[data-wiz]"));
  if (!figures.length) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  /* ---- small reusable beats ------------------------------------------- */
  function typeInto(el, add) {                 /* type a string one char at a time */
    if (!el) return;
    var full = el.getAttribute("data-type") || "";
    var n = 0;
    (function tick() {
      if (n > full.length) return;
      el.textContent = full.slice(0, n++);
      add(26, tick);
    })();
  }
  function countTo(el, add) {                  /* tick a number up to its target */
    if (!el) return;
    var target = +el.getAttribute("data-count") || 0;
    /* big targets step in bigger jumps, so 171 lands in about the same second
       and a half as 6 does — and both finish exactly on the number */
    var step = Math.max(1, Math.ceil(target / 18)), n = 0;
    (function tick() {
      el.textContent = String(Math.min(n, target));
      if (n >= target) return;
      n += step;
      add(85, tick);
    })();
  }
  /* The parent comment, written the way lib/reports/draft.ts composes it:
     clauses it can trace to a marked objective are underlined and drop their
     receipt; the observation only a teacher can make is never typed at all —
     it arrives whole and empty, because that separation IS the feature. */
  var DRAFT = [
    { t: "Alice " },
    { t: "is working confidently when asked to choose equipment from a provided selection and use it appropriately",
      ev: true, chip: "4TWSc.03 · 7 of 8" },
    { t: ", and " },
    { t: "is still finding it hard to know that an electrical device will not work if there is a break in the circuit",
      ev: true, chip: "4Pe.01 · 2 of 6" },
    { t: ". " },
    { t: "[your note on how Alice works with others]", ph: true }
  ];

  function typeDraft(el, add) {
    if (!el) return;
    el.innerHTML = "";
    var para = document.createElement("p");
    el.appendChild(para);
    var caret = document.createElement("i");
    caret.className = "wz-caret";
    para.appendChild(caret);
    var si = 0;

    (function nextSeg() {
      if (si >= DRAFT.length) { caret.remove(); return; }
      var seg = DRAFT[si++];

      if (seg.ph) {
        caret.remove();
        var ph = document.createElement("span");
        ph.className = "wz-ph";
        ph.textContent = seg.t;
        para.appendChild(ph);
        add(420, function () { ph.classList.add("in"); });
        return;
      }

      var span = document.createElement(seg.ev ? "u" : "span");
      para.insertBefore(span, caret);
      var n = 0;
      (function tick() {
        if (n <= seg.t.length) {
          span.textContent = seg.t.slice(0, n++);
          add(13, tick);
          return;
        }
        if (!seg.ev) { nextSeg(); return; }
        span.classList.add("drawn");
        var chip = document.createElement("i");
        chip.className = "wz-evchip";
        chip.textContent = seg.chip;
        para.insertBefore(chip, caret);
        add(320, function () { chip.classList.add("in"); });
        add(700, nextSeg);
      })();
    })();
  }

  function swap(el) {                          /* text that turns over mid-pane */
    if (el && el.getAttribute("data-swap-to")) el.textContent = el.getAttribute("data-swap-to");
  }

  /* ---- per-flow choreography ------------------------------------------ */
  var BEATS = {
    plan: [
      { hold: 2600, run: function (q, add) { add(700, function () { q('[data-pick="stage"]').classList.add("pick"); }); } },
      { hold: 5200, run: function (q, add) {
          add(500,  function () { q('[data-pick="unit"]').classList.add("open"); });
          add(1700, function () { q('[data-pick="unit"]').classList.remove("open"); });
          add(2500, function () { typeInto(q("[data-type]"), add); });
          /* same beat the sheet flow uses: the pointer drifts in and taps
             Generate, so the drafting pane reads as the result of that click
             rather than a timer. The hold grew from 4600 to fit it after the
             steer finishes typing. */
          add(3400, function () { q("[data-press]").classList.add("aim"); });
          add(4400, function () { q("[data-press]").classList.add("press"); });
          add(4750, function () { q("[data-press]").classList.remove("press"); });
        } },
      { hold: 2100, run: function () {} },
      /* the payoff for the steer typed back in pane 2: one row of the finished
         plan can be told to change, on its own, without the rest of the
         document moving */
      { hold: 5200, run: function (q, add, all) {
          add(900,  function () { q("[data-rf]").classList.add("aim"); });
          add(2000, function () { q("[data-rf]").classList.add("press"); });
          add(2350, function () {
            q("[data-rf]").classList.remove("press");
            q("[data-rf]").classList.add("done");
            q("[data-rfrow]").classList.add("done");
            all("[data-swap]").forEach(swap);
          });
        } }
    ],
    sheet: [
      { hold: 5400, run: function (q, add) {
          add(300,  function () { typeInto(q("[data-type]"), add); });
          add(2400, function () { q('[data-pick="unit"]').classList.add("open"); });
          add(3800, function () { q('[data-pick="unit"]').classList.remove("open"); });
        } },
      { hold: 5200, run: function (q, add, all) {
          all("[data-count]").forEach(function (el, k) {
            add(300 + k * 260, function () { countTo(el, add); });
          });
          add(1900, function () { q('[data-pick="key"]').classList.add("on"); });
          /* the pointer drifts in, taps Generate, and the flow moves on — so the
             next pane reads as a consequence of the click, not a timer */
          add(3000, function () { q("[data-press]").classList.add("aim"); });
          add(4300, function () { q("[data-press]").classList.add("press"); });
          add(4650, function () { q("[data-press]").classList.remove("press"); });
        } },
      { hold: 2100, run: function () {} },
      { hold: 9000, run: function (q, add) {
          var doc = q("[data-scroll]"), qs = doc.querySelector(".wz-qs");
          if (!qs) return;
          /* roll by exactly the overflow, so the last line lands at the bottom
             edge rather than scrolling past into empty space */
          var over = Math.max(0, qs.scrollHeight - doc.clientHeight + 26);
          add(1600, function () {
            doc.style.setProperty("--roll", (-over) + "px");
            doc.classList.add("roll");
          });
          add(6600, function () { doc.classList.remove("roll"); });
        } }
    ],
    /* Mark — the pile splits, the pen moves. Every beat is the machine doing
       its actual job, not a state switching on. */
    mark: [
      { hold: 5600, run: function (q, add) {
          add(500,  function () { q("[data-drop]").classList.add("drop"); });
          add(1550, function () { q("[data-fan]").classList.add("out"); });
          add(2450, function () { q("[data-fan]").classList.add("named"); });
          add(3900, function () { q("[data-fix]").classList.add("fixed"); });
          add(4500, function () { q("[data-land]").classList.add("in"); });
        } },
      { hold: 5200, run: function (q, add, all) {
          /* the reading beam sweeps the handwriting; marks stamp behind it */
          add(400, function () { q("[data-beam]").classList.add("sweep"); });
          [900, 1600, 2350, 3150, 3750].forEach(function (t, i) {
            add(t, function () { q('[data-stamp="' + i + '"]').classList.add("in"); });
          });
          add(2650, function () { q("[data-conf]").classList.add("in"); });
          add(4350, function () { q('[data-stamp="t"]').classList.add("in"); });
        } },
      { hold: 5400, run: function (q, add, all) {
          add(400, function () { countTo(q("[data-count]"), add); });
          all(".wz-qc").forEach(function (c, i) {
            add(1300 + i * 190, function () { c.classList.add("deal"); });
          });
        } },
      { hold: 8600, run: function (q, add, all) {
          /* her whole script lands, then the one question that wants her */
          all("[data-qrow]").forEach(function (r, i) {
            add(300 + i * 130, function () { r.classList.add("in"); });
          });
          add(2200, function () { q("[data-give]").classList.add("aim"); });
          add(3400, function () { q("[data-give]").classList.add("press"); });
          add(3750, function () {
            q("[data-give]").classList.remove("press");
            q("[data-flag]").classList.add("kept");
            q("[data-qfoot]").classList.add("done");
            q("[data-pen]").classList.add("done");
            all("[data-swap]").forEach(swap);
          });
          add(4150, function () { q("[data-pennew]").classList.add("in"); });
        } }
    ],
    /* Report — a dashboard that draws itself, then the comment that writes
       its own receipts. No controls in either pane; the motion is the content. */
    report: [
      { hold: 7600, run: function (q, add, all) {
          all("[data-count]").forEach(function (n, i) {
            add(400 + i * 180, function () { countTo(n, add); });
          });
          all("[data-panel]").forEach(function (pnl, i) {
            add(500 + i * 170, function () { pnl.classList.add("up"); });
          });
          add(1100, function () { q("[data-donut]").classList.add("draw"); });
          add(1500, function () { q(".wz-p-line").classList.add("drawn"); });
          add(2600, function () { q("[data-bars]").classList.add("grow"); });
          add(3000, function () { q("[data-endlab]").classList.add("in"); });
          add(3700, function () { q("[data-barnote]").classList.add("in"); });
        } },
      { hold: 11800, run: function (q, add) {
          add(1400, function () { typeDraft(q("[data-prose]"), add); });
        } }
    ]
  };

  figures.forEach(function (wiz) {
    var beats = BEATS[wiz.getAttribute("data-wiz")];
    if (!beats) return;

    var panes = [].slice.call(wiz.querySelectorAll(".wz-pane"));
    var pips  = [].slice.call(wiz.querySelectorAll(".wz-pip"));
    var q     = function (s) { return wiz.querySelector(s) || document.createElement("i"); };
    var all   = function (s) { return [].slice.call(wiz.querySelectorAll(s)); };

    var timers = [], running = false;
    function add(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function clearAll() { timers.forEach(clearTimeout); timers = []; }

    /* last pane is the finished artefact, so every pip reads as done there */
    function rail(n) {
      var last = panes.length - 1;
      pips.forEach(function (p, k) {
        p.classList.toggle("on", n < last && k === n);
        p.classList.toggle("ok", n === last || n > k);
      });
    }

    function reset() {
      all(".pick").forEach(function (e) { e.classList.remove("pick"); });
      all('[data-pick="key"]').forEach(function (e) { e.classList.remove("on"); });
      all("[data-on]").forEach(function (e) { e.classList.remove("on"); });
      all("[data-type]").forEach(function (e) { e.textContent = ""; });
      all("[data-count]").forEach(function (e) { e.textContent = "0"; });
      all("[data-press]").forEach(function (e) { e.classList.remove("aim", "press"); });
      all("[data-give]").forEach(function (e) { e.classList.remove("aim", "press"); });
      all("[data-scroll]").forEach(function (e) { e.classList.remove("roll"); });
      all("[data-drop]").forEach(function (e) { e.classList.remove("drop"); });
      all("[data-land]").forEach(function (e) { e.classList.remove("in"); });
      all("[data-fix]").forEach(function (e) { e.classList.remove("fixed"); });
      all("[data-fall]").forEach(function (e) { e.classList.remove("fall"); });
      all("[data-fan]").forEach(function (e) { e.classList.remove("out", "named"); });
      all("[data-matched]").forEach(function (e) { e.classList.remove("in"); });
      all("[data-flag]").forEach(function (e) { e.classList.remove("kept"); });
      all("[data-pen]").forEach(function (e) { e.classList.remove("done"); });
      all("[data-pennew]").forEach(function (e) { e.classList.remove("in"); });
      all("[data-qrow]").forEach(function (e) { e.classList.remove("in"); });
      all("[data-qfoot]").forEach(function (e) { e.classList.remove("done"); });
      all("[data-give]").forEach(function (e) { e.classList.remove("aim", "press"); });
      all("[data-fan]").forEach(function (e) { e.classList.remove("out", "named"); });
      all("[data-beam]").forEach(function (e) { e.classList.remove("sweep"); });
      all("[data-conf]").forEach(function (e) { e.classList.remove("in"); });
      all(".wz-mark").forEach(function (e) { e.classList.remove("in"); });
      all(".wz-qc").forEach(function (e) { e.classList.remove("deal"); });
      all("[data-panel]").forEach(function (e) { e.classList.remove("up", "drawn"); });
      all("[data-donut]").forEach(function (e) { e.classList.remove("draw"); });
      all("[data-bars]").forEach(function (e) { e.classList.remove("grow"); });
      all("[data-barnote], [data-endlab]").forEach(function (e) { e.classList.remove("in"); });
      all("[data-prose]").forEach(function (e) { e.innerHTML = ""; });
      all("[data-ev]").forEach(function (e) { e.classList.remove("show"); });
      all("[data-swap]").forEach(function (e) { e.textContent = e.getAttribute("data-swap"); });
      all("[data-rf]").forEach(function (e) { e.classList.remove("aim", "press", "done"); });
      all("[data-rfrow]").forEach(function (e) { e.classList.remove("done"); });
    }

    function play(n) {
      if (!running) return;
      var i = n % panes.length;
      if (i === 0) reset();
      panes.forEach(function (p, k) { p.classList.toggle("on", k === i); });
      rail(i);
      beats[i].run(q, add, all);
      add(beats[i].hold, function () { play(i + 1); });
    }

    new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !running) { running = true; play(0); }
      else if (!vis && running) { running = false; clearAll(); }
    }, { threshold: 0.2 }).observe(wiz);
  });
})();


/* =========================================================================
   The app scenes — one coded pass of a real lantern-teach-ui flow.

   Each scene is a {reset, run, park} triple: reset() returns its DOM to the
   opening state, run() queues one pass of beats and reports back, park()
   jumps straight to the payload for reduced-motion visitors — who also get
   no auto-advance and no typing.

   The four job scenes (plans, worksheets, marking, reports) now live INSIDE
   their trail step, behind the Walkthrough / In the app toggle: the same
   object at a second depth rather than a second tour of the same four jobs.
   #features keeps what the walkthrough can't show — AI refine and Ask
   Lantern — and the two mounts below drive them.

   fpEngine() is a factory, not a singleton, and that is the whole point of
   the shape: every mount gets its OWN timer list. Two trail steps can be on
   screen with both toggled to "In the app", and cancelling one must not
   cancel the other. With JS off the HTML shows each scene's resting state.
   ========================================================================= */
function fpEngine() {
  var timers = [];
  function add(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  /* ---- shared beats ---------------------------------------------------- */
  function typeInto(el, speed, cb) {
    var full = el.getAttribute("data-type") || "", n = 0;
    (function tick() {
      if (n > full.length) { if (cb) cb(); return; }
      el.textContent = full.slice(0, n++);
      add(speed, tick);
    })();
  }
  function countUp(el, target, suffix, stepMs) {
    var step = Math.max(1, Math.ceil(target / 14)), n = 0;
    (function tick() {
      el.textContent = String(Math.min(n, target)) + (suffix || "");
      if (n >= target) return;
      n += step;
      add(stepMs || 70, tick);
    })();
  }
  /* prep an element to animate in: hidden now, .in reveals it */
  function hide(el) { el.classList.add("rise"); el.classList.remove("in"); }
  function show(el) { el.classList.add("in"); }
  /* park = resting state with no animation classes at all */
  function calm(el) { el.classList.remove("rise", "in"); }
  function press(btn, at, then) {
    add(at, function () { btn.classList.add("aim"); });
    add(at + 850, function () { btn.classList.add("press"); });
    add(at + 1150, function () {
      btn.classList.remove("press", "aim");
      if (then) then();
    });
  }
  function toast(el, at, holdMs) {
    add(at, function () { el.classList.add("show"); });
    add(at + (holdMs || 1900), function () { el.classList.remove("show"); });
  }
  /* A segmented control: light the nth option. */
  function segSet(seg, i) {
    [].slice.call(seg.children).forEach(function (c, j) { c.classList.toggle("on", j === i); });
  }
  /**
   * Scroll a clipped column to a fraction of its own overflow, measured rather
   * than hardcoded — the reports panes hold four cards whose height depends on
   * the viewport, so a fixed -196px reads as "stuck" on one screen and
   * "overshot" on the next. `el` is the rolling child; its parent is the frame.
   */
  function rollTo(el, frac) {
    var max = Math.max(0, el.scrollHeight - el.parentNode.clientHeight);
    el.style.transform = max ? "translateY(" + -Math.round(max * frac) + "px)" : "";
  }
  /** Pin a growing thread to its newest message. */
  function rollEnd(el) { rollTo(el, 1); }

  /* ---- per-feature choreography ---------------------------------------- */
  var FP_SCENES = {

    plans: {
      reset: function (s) {
        [].slice.call(s.querySelectorAll(".fp-doc-head, .fp-viewbar, .fp-grouplab, .fp-sect")).forEach(hide);
        var b = s.querySelector("[data-plan-press]");
        b.classList.remove("aim", "press");
        s.querySelector("[data-plan-toast]").classList.remove("show");
      },
      run: function (s, done) {
        show(s.querySelector(".fp-doc-head"));
        add(500, function () { show(s.querySelector(".fp-viewbar")); });
        add(950, function () {
          show(s.querySelector(".fp-grouplab"));
          show(s.querySelector('[data-sect="1"]'));
        });
        add(1900, function () { show(s.querySelector('[data-sect="2"]')); });
        press(s.querySelector("[data-plan-press]"), 3100);
        toast(s.querySelector("[data-plan-toast]"), 4300);
        add(6700, done);
      },
      park: function (s) {
        [].slice.call(s.querySelectorAll(".fp-doc-head, .fp-viewbar, .fp-grouplab, .fp-sect")).forEach(calm);
        [].slice.call(s.querySelectorAll(".fp-sect")).forEach(show); /* card footers visible */
      }
    },

    /**
     * Worksheets — the authoring view, not the finished page.
     *
     * The four beats after the paper lands are the ones that matter: a
     * question is ADDED after another (and the mix, the marks, the question
     * count and the contents count all move with it), the cards are
     * RE-ORDERED (client-side, until Save order — one write, not one per
     * drop), the rail switches to CONTENTS, and the Questions / Full paper
     * switch shows the printed page scrolling. Question numbers are assigned
     * here rather than written into the HTML, because two of those beats
     * renumber the paper.
     */
    worksheets: {
      ORDER: ["a", "new", "b", "c"],
      /** Number the visible cards 1..n, exactly as the app numbers positions. */
      renumber: function (s) {
        var n = 0;
        [].slice.call(s.querySelectorAll("[data-ws-list] .fp-qc")).forEach(function (c) {
          if (c.getAttribute("data-q") === "new" && !c.classList.contains("in-list")) return;
          c.querySelector(".fp-qn").textContent = String(++n);
        });
      },
      tab: function (s, name) {
        [].slice.call(s.querySelectorAll("[data-ws-tab]")).forEach(function (t) {
          t.classList.toggle("on", t.getAttribute("data-ws-tab") === name);
        });
        [].slice.call(s.querySelectorAll("[data-ws-pane]")).forEach(function (p) {
          p.classList.toggle("on", p.getAttribute("data-ws-pane") === name);
        });
      },
      /**
       * Drag the diagram card up one slot. The two cards translate past each
       * other, then the DOM order is swapped and the transforms dropped in the
       * same frame — so the cards never visibly jump, and what the list holds
       * afterwards is the order the teacher is looking at.
       */
      reorder: function (s) {
        var list = s.querySelector("[data-ws-list]");
        var moving = s.querySelector('[data-q="c"]');
        var above = s.querySelector('[data-q="b"]');
        var gap = 9;
        var up = above.offsetHeight + gap, down = moving.offsetHeight + gap;
        moving.classList.add("lift");
        add(200, function () {
          moving.classList.add("moving");
          above.classList.add("moving");
          moving.style.transform = "translateY(" + -up + "px)";
          above.style.transform = "translateY(" + down + "px)";
        });
        add(900, function () {
          moving.classList.remove("moving", "lift");
          above.classList.remove("moving");
          moving.style.transform = above.style.transform = "";
          list.insertBefore(moving, above);
          this.renumber(s);
        }.bind(this));
      },
      reset: function (s) {
        var list = s.querySelector("[data-ws-list]");
        this.ORDER.forEach(function (k) {
          list.appendChild(s.querySelector('[data-q="' + k + '"]'));
        });
        [].slice.call(s.querySelectorAll(".fp-qc")).forEach(function (c) {
          c.style.transform = "";
          c.classList.remove("lift", "moving", "in-list");
        });
        [].slice.call(s.querySelectorAll(".fp-viewbar, .fp-qc, .fp-rail")).forEach(hide);
        s.querySelector(".fp-mix").classList.remove("fill", "plus");
        s.querySelector("[data-ws-acts]").classList.remove("show");
        [].slice.call(s.querySelectorAll("[data-mix-n]")).forEach(function (b) { b.textContent = "0"; });
        s.querySelector("[data-ws-count]").textContent = "0";
        s.querySelector("[data-ws-qn]").textContent = "6";
        s.querySelector("[data-ws-tocn]").textContent = "6";
        segSet(s.querySelector("[data-ws-seg]"), 0);
        s.querySelector("[data-ws-list]").classList.remove("off");
        var paper = s.querySelector("[data-ws-paper]");
        paper.classList.remove("on", "roll");
        s.querySelector("[data-ws-roll]").style.transform = "";
        this.tab(s, "refine");
        s.querySelector("[data-ws-order]").classList.remove("show");
        [].slice.call(s.querySelectorAll("[data-ws-add], [data-ws-saveorder], [data-ws-tab], [data-ws-seg] span"))
          .forEach(function (b) { b.classList.remove("aim", "press"); });
        var t = s.querySelector("[data-ws-toast]");
        t.textContent = "Added a question after Q1";
        t.classList.remove("show");
        this.renumber(s);
      },
      run: function (s, done) {
        var self = this;
        show(s.querySelector(".fp-viewbar"));
        ["a", "b", "c"].forEach(function (k, i) {
          add(220 + i * 300, function () { show(s.querySelector('[data-q="' + k + '"]')); });
        });
        add(1200, function () { show(s.querySelector(".fp-rail")); });
        add(1500, function () {
          s.querySelector(".fp-mix").classList.add("fill");
          [].slice.call(s.querySelectorAll("[data-mix-n]")).forEach(function (b) {
            countUp(b, +b.getAttribute("data-mix-n"), "", 150);
          });
          var t = s.querySelector("[data-ws-count]");
          countUp(t, +t.getAttribute("data-ws-count"), "", 85);
        });
        add(2500, function () { s.querySelector("[data-ws-acts]").classList.add("show"); });

        /* + Add after — one new sibling question, and every count moves with it */
        press(s.querySelector("[data-ws-add]"), 3300, function () {
          var neu = s.querySelector('[data-q="new"]');
          neu.classList.add("in-list");
          self.renumber(s);
          add(40, function () { show(neu); });
          s.querySelector(".fp-mix").classList.add("plus");
          s.querySelector("[data-mix-plus]").textContent = s.querySelector("[data-mix-plus]").getAttribute("data-mix-plus");
          var c = s.querySelector("[data-ws-count]");
          c.textContent = c.getAttribute("data-ws-plus");
          s.querySelector("[data-ws-qn]").textContent = "7";
          s.querySelector("[data-ws-tocn]").textContent = "7";
        });
        toast(s.querySelector("[data-ws-toast]"), 4700, 1600);

        /* re-order: local until saved, so a burst of drags costs one write */
        add(6700, function () { self.reorder(s); });
        add(7800, function () { s.querySelector("[data-ws-order]").classList.add("show"); });
        press(s.querySelector("[data-ws-saveorder]"), 8500, function () {
          s.querySelector("[data-ws-order]").classList.remove("show");
          s.querySelector("[data-ws-toast]").textContent = "Order saved";
        });
        toast(s.querySelector("[data-ws-toast]"), 9900, 1500);

        /* the contents list, then the page as it prints */
        press(s.querySelector('[data-ws-tab="contents"]'), 11600, function () { self.tab(s, "contents"); });
        press(s.querySelector("[data-ws-seg] span:last-child"), 13500, function () {
          segSet(s.querySelector("[data-ws-seg]"), 1);
          s.querySelector("[data-ws-list]").classList.add("off");
          s.querySelector("[data-ws-paper]").classList.add("on");
        });
        add(15200, function () { s.querySelector("[data-ws-paper]").classList.add("roll"); });
        add(19400, done);
      },
      park: function (s) {
        var list = s.querySelector("[data-ws-list]");
        ["a", "new", "c", "b"].forEach(function (k) {
          list.appendChild(s.querySelector('[data-q="' + k + '"]'));
        });
        s.querySelector('[data-q="new"]').classList.add("in-list");
        [].slice.call(s.querySelectorAll(".fp-viewbar, .fp-qc, .fp-rail")).forEach(calm);
        s.querySelector(".fp-mix").classList.add("fill", "plus");
        s.querySelector("[data-ws-acts]").classList.add("show");
        [].slice.call(s.querySelectorAll("[data-mix-n]")).forEach(function (b) {
          b.textContent = b.getAttribute("data-mix-plus") || b.getAttribute("data-mix-n");
        });
        var t = s.querySelector("[data-ws-count]");
        t.textContent = t.getAttribute("data-ws-plus");
        s.querySelector("[data-ws-qn]").textContent = "7";
        s.querySelector("[data-ws-tocn]").textContent = "7";
        this.renumber(s);
      }
    },

    /**
     * AI refine — two passes, because the feature has two.
     *
     * Pass one refines the WORDS of question 3. Pass two aims at question 4
     * and asks for a PICTURE: the backend routes an image instruction to the
     * generator, and what comes back is a redrawn figure, reviewed in the same
     * Current | Revised overlay and carrying the app's own warning that a
     * redrawn picture is worth checking against its question before saving.
     * Nothing is written to the document until Save changes.
     */
    refine: {
      ORIGINAL: "Write two sentences about what happens when the switch opens.",
      REVISED: "Build the circuit, open the switch — write down what you saw, and why it happened.",
      /* the rail's placeholder narrows once a question is aimed — the app's
         exact behaviour (see DocDetail's placeholder ladder) */
      PH_DOC: "Ask AI to regenerate or edit… (e.g. 'Make this more hands-on')",
      PH_Q: "Refine question 3… (e.g. 'make this more hands-on')",
      PH_Q4: "Refine question 4… (e.g. 'redraw the picture')",
      ASK_1: "Make this more hands-on",
      ASK_2: "Redraw it with the switch closed and the bulb lit",
      /** aim the rail at one question: ring, scope chip, narrower placeholder */
      aim: function (s, sel, n, ph) {
        s.querySelector(sel).classList.add("sel");
        s.querySelector("[data-rf-chipn]").textContent = String(n);
        s.querySelector("[data-rf-chip]").classList.add("show");
        s.querySelector("[data-rf-ph]").textContent = ph;
      },
      /** load the prompt box with the next instruction, caret blinking again */
      ask: function (s, text) {
        var box = s.querySelector("[data-rf-box]");
        box.classList.remove("typing");
        var typed = box.querySelector("[data-type]");
        typed.setAttribute("data-type", text);
        typed.textContent = "";
        s.querySelector("[data-rf-caret]").classList.remove("off");
      },
      /** the rail gives way to the working card, counting real seconds */
      work: function (s, label) {
        s.querySelector("[data-rf-busylab]").textContent = label;
        s.querySelector("[data-rf-caret]").classList.add("off");
        s.querySelector("[data-rf-rail]").classList.add("busy");
        s.querySelector("[data-rf-busy]").classList.add("show");
        var el = s.querySelector("[data-rf-el]"), n = 0;
        (function tick() {
          el.textContent = ++n + "s elapsed";
          if (n < 3) add(1000, tick);
        })();
      },
      rest: function (s) {
        s.querySelector("[data-rf-rail]").classList.remove("busy");
        s.querySelector("[data-rf-busy]").classList.remove("show");
      },
      reset: function (s) {
        s.querySelector("[data-rf-q]").classList.remove("sel");
        s.querySelector("[data-rf-q2]").classList.remove("sel");
        s.querySelector("[data-rf-text]").textContent = this.ORIGINAL;
        s.querySelector("[data-rf-fig]").classList.remove("lit");
        s.querySelector("[data-rf-ph]").textContent = this.PH_DOC;
        s.querySelector("[data-rf-chip]").classList.remove("show");
        s.querySelector("[data-rf-chipn]").textContent = "3";
        s.querySelector("[data-rf-busylab]").textContent = "Refining question 3";
        this.ask(s, this.ASK_1);
        this.rest(s);
        s.querySelector("[data-rf-review]").classList.remove("show");
        s.querySelector("[data-rf-review2]").classList.remove("show");
        var t = s.querySelector("[data-rf-toast]");
        t.textContent = "Saved — Draft 2 · restore any time";
        t.classList.remove("show");
        [].slice.call(s.querySelectorAll(".wz-btn, .fp-send")).forEach(function (b) {
          b.classList.remove("aim", "press");
        });
      },
      run: function (s, done) {
        var self = this;

        /* ---- pass one · the words ---------------------------------------- */
        add(450, function () { self.aim(s, "[data-rf-q]", 3, self.PH_Q); });
        add(1400, function () {
          s.querySelector("[data-rf-box]").classList.add("typing");
          typeInto(s.querySelector("[data-rf-box] [data-type]"), 24);
        });
        press(s.querySelector("[data-rf-go]"), 2500, function () {
          self.work(s, "Refining question 3");
        });
        add(5500, function () {
          self.rest(s);
          s.querySelector("[data-rf-review]").classList.add("show");
        });
        press(s.querySelector("[data-rf-save]"), 7200, function () {
          s.querySelector("[data-rf-review]").classList.remove("show");
          s.querySelector("[data-rf-q]").classList.remove("sel");
          s.querySelector("[data-rf-text]").textContent = self.REVISED;
        });
        toast(s.querySelector("[data-rf-toast]"), 8600, 1700);

        /* ---- pass two · the picture -------------------------------------- */
        add(10500, function () {
          s.querySelector("[data-rf-chip]").classList.remove("show");
          self.ask(s, self.ASK_2);
        });
        add(10900, function () { self.aim(s, "[data-rf-q2]", 4, self.PH_Q4); });
        add(11800, function () {
          s.querySelector("[data-rf-box]").classList.add("typing");
          typeInto(s.querySelector("[data-rf-box] [data-type]"), 21);
        });
        press(s.querySelector("[data-rf-go]"), 13700, function () {
          self.work(s, "Redrawing question 4");
        });
        add(17100, function () {
          self.rest(s);
          s.querySelector("[data-rf-review2]").classList.add("show");
        });
        press(s.querySelector("[data-rf-save2]"), 19000, function () {
          s.querySelector("[data-rf-review2]").classList.remove("show");
          s.querySelector("[data-rf-q2]").classList.remove("sel");
          s.querySelector("[data-rf-fig]").classList.add("lit");
          s.querySelector("[data-rf-toast]").textContent = "Saved — Draft 3 · picture redrawn";
        });
        toast(s.querySelector("[data-rf-toast]"), 20400, 1800);
        add(23000, done);
      },
      park: function (s) {
        s.querySelector("[data-rf-text]").textContent = this.REVISED;
        this.aim(s, "[data-rf-q2]", 4, this.PH_Q4);
        var box = s.querySelector("[data-rf-box]");
        var typed = box.querySelector("[data-type]");
        typed.setAttribute("data-type", this.ASK_2);
        typed.textContent = this.ASK_2;
        box.classList.add("typing");
        s.querySelector("[data-rf-caret]").classList.add("off");
        s.querySelector("[data-rf-review2]").classList.add("show");
      }
    },

    /**
     * Marking — the four states the app's Grading route actually resolves to,
     * in order: reading a class PDF and matching pages to the roster; triaging
     * the batch by certainty; opening ONE flagged answer against its own mark
     * scheme; and returning the set.
     *
     * The last beat is the point of the whole feature and is deliberately the
     * one that lingers: published marks are the teacher's, not the AI's draft.
     */
    marking: {
      TALLY: "6 marked · 4 agree · 1 partial · 1 disagree · ",
      pane: function (s, n) {
        [].slice.call(s.querySelectorAll("[data-mk-pane]")).forEach(function (p) {
          p.classList.toggle("on", p.getAttribute("data-mk-pane") === String(n));
        });
      },
      reset: function (s) {
        this.pane(s, 1);
        var bar = s.querySelector("[data-mk-bar]");
        bar.style.transition = "none";
        bar.classList.remove("done");
        void bar.offsetWidth; /* snap back before the next pass re-fills it */
        bar.style.transition = "";
        s.querySelector("[data-mk-done]").textContent = "0 done";
        [].slice.call(s.querySelectorAll("[data-mk-row], [data-mk-card]")).forEach(hide);
        hide(s.querySelector("[data-mk-insight]"));
        s.querySelector(".fp-agree").classList.remove("fill");
        s.querySelector("[data-mk-acts]").classList.remove("gone");
        s.querySelector("[data-mk-after]").classList.remove("show");
        s.querySelector("[data-mk-give]").classList.remove("on");
        s.querySelector("[data-mk-score]").textContent = "2";
        s.querySelector("[data-mk-fb]").classList.remove("show");
        s.querySelector("[data-mk-tally]").textContent = this.TALLY + "12/16";
        var c1 = s.querySelector('[data-mk-card="1"]');
        c1.classList.remove("marked");
        c1.querySelector("em").textContent = "Q4 · Partial · 2/3";
        c1.querySelector("i:not(.wz-ptr)").textContent = "61%";
        c1.querySelector(".fp-mk-meter i").style.width = "61%";
        [].slice.call(s.querySelectorAll(".wz-btn, .fp-markbtns span")).forEach(function (b) {
          b.classList.remove("aim", "press");
        });
        s.querySelector("[data-mk-toast]").classList.remove("show");
      },
      run: function (s, done) {
        var self = this;

        /* 1 · reading the class PDF, matching each page to a name */
        add(250, function () {
          s.querySelector("[data-mk-bar]").classList.add("done");
          countUp(s.querySelector("[data-mk-done]"), 24, " done", 140);
        });
        [].slice.call(s.querySelectorAll("[data-mk-row]")).forEach(function (r, i) {
          add(500 + i * 330, function () { show(r); });
        });
        press(s.querySelector("[data-mk-start]"), 2700, function () { self.pane(s, 2); });

        /* 2 · triage: what agrees, what she is unsure of, and the pattern in it */
        add(4300, function () { s.querySelector(".fp-agree").classList.add("fill"); });
        add(4800, function () { show(s.querySelector("[data-mk-insight]")); });
        [].slice.call(s.querySelectorAll("[data-mk-card]")).forEach(function (c, i) {
          add(5200 + i * 240, function () { show(c); });
        });
        press(s.querySelector("[data-mk-review]"), 6800, function () { self.pane(s, 3); });

        /* 3 · one answer, against its own scheme — the mark is the teacher's */
        press(s.querySelector("[data-mk-give]"), 8800, function () {
          s.querySelector("[data-mk-give]").classList.add("on");
          s.querySelector("[data-mk-score]").textContent = "3";
          s.querySelector("[data-mk-tally]").textContent = self.TALLY + "13/16";
          s.querySelector("[data-mk-fb]").classList.add("show");
          /* the queue behind this screen has to agree with the mark just set */
          var card = s.querySelector('[data-mk-card="1"]');
          card.classList.add("marked");
          card.querySelector("em").textContent = "Q4 · Marked by you · 3/3";
          card.querySelector("i:not(.wz-ptr)").textContent = "done";
          card.querySelector(".fp-mk-meter i").style.width = "100%";
        });

        /* 4 · returned */
        press(s.querySelector("[data-mk-pub]"), 10600, function () {
          self.pane(s, 2);
          s.querySelector("[data-mk-acts]").classList.add("gone");
          s.querySelector("[data-mk-after]").classList.add("show");
        });
        toast(s.querySelector("[data-mk-toast]"), 12200, 2100);
        add(15600, done);
      },
      park: function (s) {
        this.pane(s, 2);
        s.querySelector(".fp-agree").classList.add("fill");
        [].slice.call(s.querySelectorAll("[data-mk-row], [data-mk-card]")).forEach(calm);
        calm(s.querySelector("[data-mk-insight]"));
        s.querySelector("[data-mk-acts]").classList.add("gone");
        s.querySelector("[data-mk-after]").classList.add("show");
        s.querySelector("[data-mk-give]").classList.add("on");
        s.querySelector("[data-mk-score]").textContent = "3";
        s.querySelector("[data-mk-fb]").classList.add("show");
        s.querySelector("[data-mk-tally]").textContent = this.TALLY + "13/16";
        var pc = s.querySelector('[data-mk-card="1"]');
        pc.classList.add("marked");
        pc.querySelector("em").textContent = "Q4 · Marked by you · 3/3";
        pc.querySelector("i:not(.wz-ptr)").textContent = "done";
        pc.querySelector(".fp-mk-meter i").style.width = "100%";
      }
    },

    /**
     * Reports — class → learner → parent, the way a teacher walks it.
     *
     * Pane 1 is the class dashboard and it is READ, not just shown: the rings
     * fill, the roster lands, the page scrolls down to the objectives, they
     * tag themselves and sort weakest-first, and the insight names what to
     * reteach. Pane 2 is one learner — subject rings, a progress line with a
     * scale on it, objectives weakest-first, and the tutor's home practice
     * kept in its own card. Pane 3 drafts the parent report from that same
     * evidence: every claim underlined in its band, the hover showing the
     * marks behind it, and the observation left blank for the teacher.
     */
    reports: {
      pane: function (s, n) {
        [].slice.call(s.querySelectorAll("[data-rp-pane]")).forEach(function (p) {
          p.classList.toggle("on", p.getAttribute("data-rp-pane") === String(n));
        });
      },
      /** the progress lines draw themselves; length comes from the path itself */
      armLines: function (s) {
        [].slice.call(s.querySelectorAll("[data-rp-line]")).forEach(function (p) {
          var len = p.getTotalLength() || 560;
          p.style.transition = "none";
          p.style.transitionDelay = "";
          p.style.strokeDasharray = len + " " + len;
          p.style.strokeDashoffset = len;
          void p.getBoundingClientRect();
          p.style.transition = "";
        });
      },
      reset: function (s) {
        this.pane(s, 1);
        s.querySelector("[data-rp-roll]").style.transform = "";
        s.querySelector("[data-rp-roll2]").style.transform = "";
        s.querySelector("[data-rp-rings]").classList.remove("fill");
        s.querySelector("[data-rp-rings2]").classList.remove("fill");
        [].slice.call(s.querySelectorAll(".fp-roster li")).forEach(hide);
        [].slice.call(s.querySelectorAll("[data-rp-row]")).forEach(function (r) {
          hide(r); r.classList.remove("tagged");
        });
        s.querySelector("[data-rp-list]").classList.remove("sorted");
        hide(s.querySelector("[data-rp-insight]"));
        this.armLines(s);
        s.querySelector("[data-rp-evi]").classList.remove("show");
        var dot = s.querySelector("[data-rp-dot]");
        dot.classList.add("drafted");
        dot.classList.remove("approved");
        s.querySelector("[data-rp-appn]").textContent = "11 of 28 approved";
        s.querySelector("[data-rp-appbar]").style.width = "39%";
        [].slice.call(s.querySelectorAll(".wz-btn, [data-rp-pick]")).forEach(function (b) {
          b.classList.remove("aim", "press");
        });
        s.querySelector("[data-rp-toast]").classList.remove("show");
      },
      run: function (s, done) {
        var self = this;
        var roll = s.querySelector("[data-rp-roll]");

        /* 1 · the class, read top to bottom */
        add(350, function () { s.querySelector("[data-rp-rings]").classList.add("fill"); });
        [].slice.call(s.querySelectorAll(".fp-roster li")).forEach(function (r, i) {
          add(1500 + i * 190, function () { show(r); });
        });
        add(3000, function () { rollTo(roll, 0.62); });
        var rows = [].slice.call(s.querySelectorAll("[data-rp-row]"));
        rows.forEach(function (r, i) { add(3700 + i * 200, function () { show(r); }); });
        rows.forEach(function (r, i) { add(4600 + i * 180, function () { r.classList.add("tagged"); }); });
        add(5600, function () { s.querySelector("[data-rp-list]").classList.add("sorted"); });
        add(6400, function () {
          show(s.querySelector("[data-rp-insight]"));
          rollTo(roll, 1);
        });
        /* back up to the roster and into one learner */
        add(8100, function () { rollTo(roll, 0.3); });
        press(s.querySelector("[data-rp-pick]"), 9000, function () { self.pane(s, 2); });

        /* 2 · one learner */
        add(10800, function () {
          s.querySelector("[data-rp-rings2]").classList.add("fill");
          [].slice.call(s.querySelectorAll("[data-rp-line]")).forEach(function (p, i) {
            p.style.transitionDelay = i * 0.22 + "s";
            p.style.strokeDashoffset = "0";
          });
        });
        add(12900, function () { rollTo(s.querySelector("[data-rp-roll2]"), 1); });
        press(s.querySelector("[data-rp-parent]"), 13900, function () { self.pane(s, 3); });

        /* 3 · the parent draft, and the evidence under one of its claims */
        add(16400, function () { s.querySelector("[data-rp-evi]").classList.add("show"); });
        add(18600, function () { s.querySelector("[data-rp-evi]").classList.remove("show"); });
        press(s.querySelector("[data-rp-approve]"), 19000, function () {
          var dot = s.querySelector("[data-rp-dot]");
          dot.classList.remove("drafted");
          dot.classList.add("approved");
          s.querySelector("[data-rp-appn]").textContent = "12 of 28 approved";
          s.querySelector("[data-rp-appbar]").style.width = "43%";
        });
        toast(s.querySelector("[data-rp-toast]"), 20400, 1900);
        add(23400, done);
      },
      park: function (s) {
        this.pane(s, 1);
        s.querySelector("[data-rp-rings]").classList.add("fill");
        [].slice.call(s.querySelectorAll(".fp-roster li")).forEach(calm);
        [].slice.call(s.querySelectorAll("[data-rp-row]")).forEach(function (r) {
          calm(r); r.classList.add("tagged");
        });
        s.querySelector("[data-rp-list]").classList.add("sorted");
        calm(s.querySelector("[data-rp-insight]"));
        s.querySelector("[data-rp-rings2]").classList.add("fill");
      }
    },

    /**
     * Ask Lantern — a conversation, not a demo of one exchange.
     *
     * Four turns, each grounded in the teacher's own classes and each ending
     * in a screen she can open; the "Seeing" line follows her the way it does
     * in the app. Turn three is the honest one and is not there by accident:
     * this stage reads and navigates, it does not write, so when she is asked
     * to draft a report she says what she can't do and opens the writer
     * instead. The thread scrolls itself as it grows.
     */
    ask: {
      TURNS: 4,
      /** the context line the panel carries, one per answered turn */
      SEEING: ["Home", "Grading · 4B", "Reports · 4B", "Parent reports"],
      q: function (s, kind, n) { return s.querySelector("[data-ak-" + kind + '="' + n + '"]'); },
      scroll: function (s) { rollEnd(s.querySelector("[data-ak-roll]")); },
      /** put one message in the thread and keep the newest one in view */
      say: function (s, kind, n) {
        var self = this, el = this.q(s, kind, n);
        el.classList.add("live");
        this.scroll(s);
        add(30, function () { el.classList.add("in"); self.scroll(s); });
      },
      reset: function (s) {
        var fab = s.querySelector("[data-ak-fab]");
        fab.classList.remove("gone", "press", "aim");
        s.querySelector("[data-ak-panel]").classList.remove("show");
        s.querySelector("[data-ak-starters]").classList.remove("gone");
        s.querySelector("[data-ak-s1]").classList.remove("aim", "press");
        s.querySelector("[data-ak-seeing]").textContent = this.SEEING[0];
        s.querySelector("[data-ak-roll]").style.transform = "";
        for (var i = 1; i <= this.TURNS; i++) {
          this.q(s, "u", i).classList.remove("live", "in");
          this.q(s, "d", i).classList.remove("show");
          this.q(s, "b", i).classList.remove("live", "in");
          this.q(s, "t", i).textContent = "";
          this.q(s, "c", i).classList.remove("off");
          this.q(s, "n", i).classList.remove("show");
        }
      },
      run: function (s, done) {
        var self = this;
        add(700, function () { s.querySelector("[data-ak-fab]").classList.add("press"); });
        add(1000, function () {
          s.querySelector("[data-ak-fab]").classList.add("gone");
          s.querySelector("[data-ak-panel]").classList.add("show");
        });
        press(s.querySelector("[data-ak-s1]"), 1800, function () {
          s.querySelector("[data-ak-starters]").classList.add("gone");
        });

        var at = 3200;
        for (var i = 1; i <= this.TURNS; i++) {
          (function (n, t0) {
            add(t0, function () { self.say(s, "u", n); });
            add(t0 + 650, function () {
              self.q(s, "d", n).classList.add("show");
              self.scroll(s);
            });
            add(t0 + 1900, function () {
              self.q(s, "d", n).classList.remove("show");
              self.say(s, "b", n);
              typeInto(self.q(s, "t", n), 13, function () {
                self.q(s, "c", n).classList.add("off");
                self.q(s, "n", n).classList.add("show");
                self.scroll(s);
              });
              /* she keeps the newest line in view while the answer is still arriving */
              add(400, function () { self.scroll(s); });
              add(1000, function () { self.scroll(s); });
              s.querySelector("[data-ak-seeing]").textContent = self.SEEING[n - 1];
            });
          })(i, at);
          at += 4200;
        }
        add(at + 1200, done);
      },
      park: function (s) {
        s.querySelector("[data-ak-fab]").classList.add("gone");
        s.querySelector("[data-ak-panel]").classList.add("show");
        s.querySelector("[data-ak-starters]").classList.add("gone");
        s.querySelector("[data-ak-seeing]").textContent = this.SEEING[this.TURNS - 1];
        for (var i = 1; i <= this.TURNS; i++) {
          this.q(s, "u", i).classList.add("live", "in");
          this.q(s, "b", i).classList.add("live", "in");
          var t = this.q(s, "t", i);
          t.textContent = t.getAttribute("data-type");
          this.q(s, "c", i).classList.add("off");
          this.q(s, "n", i).classList.add("show");
        }
      }
    }
  };

  return { scenes: FP_SCENES, add: add, clear: clearTimers };
}

/* ── mount 1 · the #features switcher ──────────────────────────────────────
   What's left after the four jobs moved into the trail: AI refine and Ask
   Lantern. Same behaviour as before — the tour advances itself until the
   visitor picks a pill, then loops the one they picked.
   ────────────────────────────────────────────────────────────────────────── */
(function () {
  var root = document.querySelector("[data-features]");
  if (!root) return;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var engine = fpEngine(), FP_SCENES = engine.scenes;
  var stage = root.querySelector("[data-fp-stage]");
  var pills = [].slice.call(root.querySelectorAll(".fp-pill"));
  var order = pills.map(function (p) { return p.getAttribute("data-f"); });
  var scenes = {}, infos = {};
  [].slice.call(root.querySelectorAll("[data-scene]")).forEach(function (el) {
    scenes[el.getAttribute("data-scene")] = el;
  });
  [].slice.call(root.querySelectorAll("[data-info]")).forEach(function (el) {
    infos[el.getAttribute("data-info")] = el;
  });

  var idx = 0, engaged = false, visible = false;

  function play() {
    engine.clear();
    var f = order[idx], sc = FP_SCENES[f], el = scenes[f];
    if (!sc || !el) return;
    sc.reset(el);
    engine.add(80, function () {
      sc.run(el, function () {
        engine.add(900, function () {
          if (engaged) play();                       /* loop the chosen one */
          else select((idx + 1) % order.length);     /* keep touring */
        });
      });
    });
  }

  function select(i) {
    idx = i;
    var f = order[i];
    pills.forEach(function (p, j) { p.setAttribute("aria-pressed", j === i ? "true" : "false"); });
    Object.keys(infos).forEach(function (k) { infos[k].classList.toggle("on", k === f); });
    Object.keys(scenes).forEach(function (k) { scenes[k].classList.toggle("on", k === f); });
    if (reduced) return;               /* parked scenes just swap */
    if (visible) play();
    else engine.clear();
  }

  pills.forEach(function (p, i) {
    p.addEventListener("click", function () { engaged = true; select(i); });
    p.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      engaged = true;
      var n = (idx + d + order.length) % order.length;
      select(n);
      pills[n].focus();
    });
  });

  if (reduced) {
    /* no motion: every scene rests on its payload; pills still switch */
    Object.keys(scenes).forEach(function (k) {
      if (FP_SCENES[k]) FP_SCENES[k].park(scenes[k]);
    });
    return;
  }

  new IntersectionObserver(function (es) {
    var vis = es[0].isIntersecting;
    if (vis && !visible) { visible = true; play(); }
    else if (!vis && visible) { visible = false; engine.clear(); }
  }, { threshold: 0.25 }).observe(stage);
})();

/* ── the depth toggle · Walkthrough | In the app ───────────────────────────
   Swaps which pane of a trail step is shown. Nothing here starts or stops a
   scene: the hidden pane is display:none, so its observer reports it off
   screen and the engine parks itself. Showing it fires the observer again.
   ────────────────────────────────────────────────────────────────────────── */
(function () {
  var groups = [].slice.call(document.querySelectorAll("[data-depth]"));
  if (!groups.length) return;

  groups.forEach(function (g) {
    var btns  = [].slice.call(g.querySelectorAll("[data-depth-to]"));
    var panes = [].slice.call(g.querySelectorAll("[data-depth-pane]"));

    function show(to) {
      btns.forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-depth-to") === to ? "true" : "false");
      });
      panes.forEach(function (p) {
        p.classList.toggle("on", p.getAttribute("data-depth-pane") === to);
      });
    }

    btns.forEach(function (b, i) {
      b.addEventListener("click", function () { show(b.getAttribute("data-depth-to")); });
      b.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = (i + d + btns.length) % btns.length;
        show(btns[n].getAttribute("data-depth-to"));
        btns[n].focus();
      });
    });
  });
})();

/* ── mount 2 · the app scenes inside the trail ─────────────────────────────
   One engine per [data-fp-solo] stage, so each trail step's scene owns its
   own timers. A scene runs only while its pane is BOTH on screen and the
   toggle is set to "In the app" — the observer never fires on a display:none
   pane, so the toggle alone is enough to stop and start it. Reduced motion
   parks the scene on its payload and nothing ever runs.
   ────────────────────────────────────────────────────────────────────────── */
(function () {
  var mounts = [].slice.call(document.querySelectorAll("[data-fp-solo]"));
  if (!mounts.length) return;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  mounts.forEach(function (stage) {
    var el = stage.querySelector("[data-scene]");
    if (!el) return;
    var engine = fpEngine(), sc = engine.scenes[el.getAttribute("data-scene")];
    if (!sc) return;

    if (reduced) { sc.park(el); return; }

    var running = false;
    function play() {
      if (!running) return;
      engine.clear();
      sc.reset(el);
      engine.add(80, function () {
        sc.run(el, function () { engine.add(900, play); });   /* one step, on a loop */
      });
    }

    new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !running) { running = true; play(); }
      else if (!vis && running) { running = false; engine.clear(); }
    }, { threshold: 0.25 }).observe(stage);
  });
})();

/* ═══════════════════ the tutor walkthrough · scene engine ══════════════════
   Four scrolls in #learn, each holding a working piece of the app. The
   margin-rule scrub in motion.js still owns the nib, the ticks and the step
   opacity; this owns what happens INSIDE the paper, and deliberately does
   not key off .on — a scrub-triggered cascade finishes before the step is
   halfway up the screen, which is what made the old scenes read as a single
   pop. Each scroll instead runs its own loop while it is in view.

   Every scene is a {reset, run, park} triple with its own timer list, so two
   scrolls on screen at once never stomp each other's schedules. park() is
   the reduced-motion state: the finished picture, no motion at all.
   ────────────────────────────────────────────────────────────────────────── */
(function () {
  var scrolls = [].slice.call(document.querySelectorAll("[data-tscene]"));
  if (!scrolls.length) return;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- helpers ---------------------------------------------------------- */
  function all(root, sel) { return [].slice.call(root.querySelectorAll(sel)); }
  function show(el) { if (el) el.classList.add("rise", "in"); }
  function hide(el) { if (el) { el.classList.add("rise"); el.classList.remove("in"); } }
  function segSet(seg, i) {
    all(seg, ":scope > i").forEach(function (c, j) { c.classList.toggle("on", j === i); });
  }
  /** Pin a growing thread to its newest message — measured, never hardcoded. */
  function rollEnd(el) {
    var max = Math.max(0, el.scrollHeight - el.parentNode.clientHeight);
    el.style.transform = max ? "translateY(" + -Math.round(max) + "px)" : "";
  }

  function makeRunner(el, sc) {
    var timers = [];
    var r = {
      el: el,
      note: el.querySelector(".scr-note"),
      q: function (sel) { return el.querySelector(sel); },
      all: function (sel) { return all(el, sel); },
      add: function (ms, fn) { timers.push(setTimeout(fn, ms)); },
      clear: function () { timers.forEach(clearTimeout); timers = []; },
      /* type a string into a node one character at a time */
      type: function (node, text, speed, cb) {
        var n = 0;
        (function tick() {
          if (n > text.length) { if (cb) cb(); return; }
          node.textContent = text.slice(0, n++);
          r.add(speed, tick);
        })();
      },
      /* aim at a control, press it, act on the release */
      press: function (node, at, then) {
        r.add(at, function () { node.classList.add("aim"); });
        r.add(at + 700, function () { node.classList.add("press"); });
        r.add(at + 980, function () {
          node.classList.remove("aim", "press");
          if (then) then();
        });
      },
      start: function () {
        r.clear();
        sc.reset(r);
        r.add(140, function () {
          sc.run(r, function () { r.add(2200, r.start); });
        });
      },
      stop: function () { r.clear(); }
    };
    return r;
  }

  /* ---- per-scene choreography ------------------------------------------- */
  var TS = {

    /* 01 · ask — the night-skin chat: picture first, then the set work */
    ask: {
      PICK: 2,                          /* what the child ticks — the plausible wrong one */
      RIGHT: 1,
      CAP: "A plant growing in three stages: a seed under the soil, then a seedling " +
           "rooting downward and shooting up, and finally a grown plant with green " +
           "leaves and flowers",
      ASKED: "How do plants grow?",
      reset: function (r) {
        r.all("[data-ak]").forEach(hide);
        r.all("[data-ak-p]").forEach(hide);
        r.q("[data-ak-type]").textContent = "";
        r.q(".cp-txt").classList.remove("typed");
        r.q(".cp-cur").classList.remove("on");
        r.q("[data-ak-spk]").classList.remove("in", "talk");
        r.q("[data-ak-gen]").classList.remove("in");
        r.q(".ak-genart").classList.remove("draw");
        r.q("[data-ak-cap]").textContent = "";
        r.q("[data-ak-more]").classList.remove("in");
        r.q("[data-ak-act]").classList.remove("in");
        r.q("[data-ak-mark]").classList.remove("in");
        r.q("[data-ak-check]").classList.remove("done");
        r.all("[data-ak-opt]").forEach(function (o) { o.classList.remove("pick", "yes", "no"); });
        r.q("[data-ak-roll]").style.transform = "";
        if (r.note) r.note.classList.remove("in");
      },
      run: function (r, done) {
        var roll = r.q("[data-ak-roll]"), cur = r.q(".cp-cur"), txt = r.q(".cp-txt");
        show(r.q('[data-ak="hi"]'));

        r.add(700, function () {
          cur.classList.add("on");
          txt.classList.add("typed");
          r.type(r.q("[data-ak-type]"), TS.ask.ASKED, 44, function () {
            r.press(r.q("[data-ak-send]"), 420, function () {
              r.q("[data-ak-type]").textContent = "";
              txt.classList.remove("typed");
              cur.classList.remove("on");
              show(r.q('[data-ak="u1"]'));
              r.add(30, function () { rollEnd(roll); });

              r.add(520, function () {
                show(r.q('[data-ak="think"]'));
                r.add(30, function () { rollEnd(roll); });
              });

              /* the answer arrives a paragraph at a time, the way it streams */
              r.add(1500, function () {
                hide(r.q('[data-ak="think"]'));
                show(r.q('[data-ak="a1"]'));
                [1, 2, 3].forEach(function (n, i) {
                  r.add(i * 700, function () {
                    show(r.q('[data-ak-p="' + n + '"]'));
                    rollEnd(roll);
                  });
                });
                r.add(2700, function () {
                  var spk = r.q("[data-ak-spk]");
                  spk.classList.add("in");
                  r.add(500, function () { spk.classList.add("talk"); });
                  r.add(3600, function () { spk.classList.remove("talk"); });
                  /* the follow-up row rides the answer, and stays last in the
                     bubble so the cards it opens stack above it */
                  r.q("[data-ak-more]").classList.add("in");
                  rollEnd(roll);
                });

                /* "Draw me a picture" → the labelled generated card */
                r.press(r.q("[data-ak-draw]"), 2900, function () {
                  var gen = r.q("[data-ak-gen]");
                  gen.classList.add("in");
                  r.add(60, function () { rollEnd(roll); });
                  r.add(420, function () { r.q(".ak-genart").classList.add("draw"); });
                  r.add(1500, function () {
                    r.type(r.q("[data-ak-cap]"), TS.ask.CAP, 12, function () {
                      rollEnd(roll);

                      /* it doesn't stop at the picture: "Try a hands-on
                         activity" sets a real experiment, and the marking
                         answers the reasoning rather than scoring the tick */
                      r.press(r.q("[data-ak-try]"), 600, function () {
                        var opts = r.all("[data-ak-opt]");
                        r.q("[data-ak-act]").classList.add("in");
                        r.add(60, function () { rollEnd(roll); });
                        r.add(800, function () { opts[TS.ask.PICK].classList.add("pick"); });

                        r.press(r.q("[data-ak-check]"), 1100, function () {
                          opts[TS.ask.PICK].classList.add("no");
                          opts[TS.ask.RIGHT].classList.add("yes");
                          r.q("[data-ak-check]").classList.add("done");
                          r.add(380, function () {
                            r.q("[data-ak-mark]").classList.add("in");
                            r.add(60, function () { rollEnd(roll); });
                            /* the margin note lands on the last thing standing */
                            if (r.note) r.add(300, function () { r.note.classList.add("in"); });
                          });
                          r.add(2000, done);
                        });
                      });
                    });
                  });
                });
              });
            });
          });
        });
      },
      park: function (r) {
        r.all("[data-ak]").forEach(show);
        r.all("[data-ak-p]").forEach(show);
        hide(r.q('[data-ak="think"]'));
        r.q("[data-ak-type]").textContent = "";
        r.q("[data-ak-spk]").classList.add("in");
        r.q("[data-ak-gen]").classList.add("in");
        r.q(".ak-genart").classList.add("draw");
        r.q("[data-ak-cap]").textContent = TS.ask.CAP;
        r.q("[data-ak-more]").classList.add("in");
        r.q("[data-ak-act]").classList.add("in");
        r.q("[data-ak-mark]").classList.add("in");
        r.q("[data-ak-check]").classList.add("done");
        var opts = r.all("[data-ak-opt]");
        opts[TS.ask.PICK].classList.add("pick", "no");
        opts[TS.ask.RIGHT].classList.add("yes");
        if (r.note) r.note.classList.add("in");
        rollEnd(r.q("[data-ak-roll]"));
      }
    },

    /* 02 · read — shelf → the book's own page → highlight → Ask Lantern */
    read: {
      FIND: "volcanoes",
      FOLLOW: "why does ash feed the soil?",
      pane: function (r, n) {
        r.all("[data-li-pane]").forEach(function (p) {
          p.classList.toggle("on", p.getAttribute("data-li-pane") === String(n));
        });
      },
      reset: function (r) {
        TS.read.pane(r, 0);
        r.q("[data-li-type]").textContent = "";
        r.q("[data-li-search]").classList.remove("typed", "aim");
        r.q(".li-search .cp-cur").classList.remove("on");
        r.q("[data-li-open]").classList.remove("lift");
        r.q("[data-rd-sheet]").style.transform = "";
        r.q("[data-rd-mark]").classList.remove("lit");
        r.q("[data-rd-ask]").classList.remove("in");
        r.q("[data-rd-panel]").classList.remove("in");
        r.all("[data-rd-a]").forEach(hide);
        hide(r.q("[data-rd-u]"));
        r.q("[data-rd-type]").textContent = "";
        r.q("[data-rd-comp] .cp-cur").classList.remove("on");
        r.q("[data-rd-roll]").style.transform = "";
        if (r.note) r.note.classList.remove("in");
      },
      run: function (r, done) {
        var search = r.q("[data-li-search]"), cur = r.q(".li-search .cp-cur");

        r.add(700, function () {
          search.classList.add("aim", "typed");
          cur.classList.add("on");
          r.type(r.q("[data-li-type]"), TS.read.FIND, 62, function () {
            r.add(500, function () { search.classList.remove("aim"); cur.classList.remove("on"); });
          });
        });

        /* open the book the search was pointing at */
        r.add(2400, function () { r.q("[data-li-open]").classList.add("lift"); });
        r.press(r.q("[data-li-open]"), 2600, function () {
          TS.read.pane(r, 1);

          /* the page lands at the top of the sheet, then scrolls down to the
             question — measured, so a narrower frame that already shows the
             whole page simply doesn't move */
          r.add(700, function () { rollEnd(r.q("[data-rd-sheet]")); });

          /* drag over the question — a line at a time — then the app's pill */
          r.add(2000, function () { r.q("[data-rd-mark]").classList.add("lit"); });
          r.add(3000, function () { r.q("[data-rd-ask]").classList.add("in"); });

          r.press(r.q("[data-rd-ask]"), 3700, function () {
            r.q("[data-rd-panel]").classList.add("in");
            r.add(700, function () { show(r.q('[data-rd-a="1"]')); });

            /* and a follow-up, asked from inside the book */
            r.add(2200, function () {
              var c = r.q("[data-rd-comp] .cp-cur");
              c.classList.add("on");
              r.type(r.q("[data-rd-type]"), TS.read.FOLLOW, 52, function () {
                r.press(r.q("[data-rd-send]"), 380, function () {
                  r.q("[data-rd-type]").textContent = "";
                  c.classList.remove("on");
                  show(r.q("[data-rd-u]"));
                  r.add(700, function () {
                    show(r.q('[data-rd-a="2"]'));
                    r.add(60, function () { rollEnd(r.q("[data-rd-roll]")); });
                    if (r.note) r.note.classList.add("in");
                    r.add(1700, done);
                  });
                });
              });
            });
          });
        });
      },
      park: function (r) {
        TS.read.pane(r, 1);
        r.q("[data-li-type]").textContent = TS.read.FIND;
        r.q("[data-rd-mark]").classList.add("lit");
        r.q("[data-rd-ask]").classList.add("in");
        r.q("[data-rd-panel]").classList.add("in");
        r.all("[data-rd-a]").forEach(show);
        show(r.q("[data-rd-u]"));
        /* next frame: park() runs before the panel has laid out, and a
           measurement taken now lands half a line short */
        requestAnimationFrame(function () {
          rollEnd(r.q("[data-rd-roll]"));
          rollEnd(r.q("[data-rd-sheet]"));
        });
        if (r.note) r.note.classList.add("in");
      }
    },

    /* 03 · practise — set up, answer, say how sure, see the result */
    prac: {
      TOPIC: "living things and their habitats",
      QS: [
        { q: "Which of these is a habitat?",
          o: ["A forest with trees, soil, and water", "A single animal", "A type of food", "A science worksheet"] },
        { q: "Why do gills help a fish live underwater?",
          o: ["They take in oxygen from the water", "They help the fish float", "They keep the fish warm", "They help it find food"] }
      ],
      pane: function (r, n) {
        r.all("[data-pr-pane]").forEach(function (p) {
          p.classList.toggle("on", p.getAttribute("data-pr-pane") === String(n));
        });
      },
      ask: function (r, i) {
        var Q = TS.prac.QS[i], opts = r.all("[data-pr-opts] > i");
        r.q("[data-pr-qtext]").textContent = Q.q;
        opts.forEach(function (o, j) {
          o.classList.remove("hov", "pick");
          o.lastChild.textContent = Q.o[j];
        });
        r.q("[data-pr-qn]").textContent = String(i + 1);
        r.all("[data-pr-dots] i").forEach(function (d, j) { d.classList.toggle("on", j <= i); });
        r.q("[data-pr-nextlab]").textContent = i < TS.prac.QS.length - 1
          ? "Next: question " + (i + 2) : "Next: how sure were you?";
      },
      reset: function (r) {
        TS.prac.pane(r, 0);
        r.q("[data-pr-title]").textContent = "any topic";
        segSet(r.q("[data-pr-subj]"), 0);
        segSet(r.q("[data-pr-kind]"), 0);
        r.q("[data-pr-type]").textContent = "";
        r.q(".pr-in").classList.remove("typed");
        r.q(".pr-in .cp-cur").classList.remove("on");
        r.all("[data-pr-hard] > i").forEach(function (h) { h.classList.remove("on"); });
        r.q("[data-pr-go]").classList.remove("live");
        r.all("[data-pr-conf] > i").forEach(function (c) { c.classList.remove("on", "hov"); });
        r.q("[data-pr-ring]").classList.remove("fill");
        r.q("[data-pr-an]").textContent = "0";
        TS.prac.ask(r, 0);
        r.all("[data-pr-dots] i").forEach(function (d) { d.classList.remove("on"); });
        if (r.note) r.note.classList.remove("in");
      },
      run: function (r, done) {
        var P = TS.prac;

        /* ── the setup panel ── */
        r.add(600, function () { segSet(r.q("[data-pr-subj]"), 2); });
        r.add(1200, function () {
          var box = r.q(".pr-in"), cur = r.q(".pr-in .cp-cur");
          box.classList.add("typed");
          cur.classList.add("on");
          r.type(r.q("[data-pr-type]"), P.TOPIC, 42, function () {
            cur.classList.remove("on");
            r.add(500, function () { r.all("[data-pr-hard] > i")[1].classList.add("on"); });
            r.add(1200, function () { segSet(r.q("[data-pr-kind]"), 0); });
            r.add(1500, function () { r.q("[data-pr-go]").classList.add("live"); });

            r.press(r.q("[data-pr-go]"), 2100, function () {
              r.q("[data-pr-title]").textContent = P.TOPIC;
              P.pane(r, 1);
              P.ask(r, 0);

              /* ── question 1, then question 2 ── */
              [0, 1].forEach(function (i) {
                var t = i * 3000;
                r.add(t + 300, function () { P.ask(r, i); });
                r.add(t + 900, function () { r.all("[data-pr-opts] > i")[0].classList.add("hov"); });
                r.add(t + 1500, function () {
                  var o = r.all("[data-pr-opts] > i")[0];
                  o.classList.remove("hov");
                  o.classList.add("pick");
                  r.q("[data-pr-an]").textContent = String(i + 1);
                });
                r.press(r.q("[data-pr-next]"), t + 2000);
              });

              /* ── how sure were you? ── */
              r.add(6300, function () {
                P.pane(r, 2);
                r.add(800, function () { r.all("[data-pr-conf] > i")[1].classList.add("hov"); });
                r.add(1500, function () {
                  var c = r.all("[data-pr-conf] > i")[1];
                  c.classList.remove("hov");
                  c.classList.add("on");
                });
                r.press(r.q("[data-pr-see]"), 2200, function () {
                  /* ── the result ── */
                  P.pane(r, 3);
                  r.add(450, function () { r.q("[data-pr-ring]").classList.add("fill"); });
                  r.add(1900, function () {
                    if (r.note) r.note.classList.add("in");
                    r.add(1800, done);
                  });
                });
              });
            });
          });
        });
      },
      park: function (r) {
        var P = TS.prac;
        P.pane(r, 3);
        r.q("[data-pr-title]").textContent = P.TOPIC;
        r.q("[data-pr-type]").textContent = P.TOPIC;
        r.q("[data-pr-ring]").classList.add("fill");
        r.all("[data-pr-conf] > i")[1].classList.add("on");
        if (r.note) r.note.classList.add("in");
      }
    },

    /* 04 · progress — the fortnight a grown-up reads after bedtime. Two moves
       carry the beat: the revisit drawer (the half of the sentence that isn't
       good news is the part you can act on) and the one scroll to the numbers
       underneath. The scroll is measured after the drawer opens, never before. */
    prog: {
      /* tick a counter up to its number over ms — 49 landing on 49 reads as
         a total being tallied, where 49 printed at once reads as a stat */
      count: function (r, node, to, ms) {
        var steps = 20, i = 0;
        (function tick() {
          i++;
          node.textContent = Math.round(to * (i / steps));
          if (i < steps) r.add(ms / steps, tick);
        })();
      },
      reset: function (r) {
        hide(r.q("[data-gv-card]"));
        r.q("[data-gv-para]").classList.remove("in");
        r.all("[data-gv-para] b").forEach(function (b) { b.classList.remove("lit"); });
        hide(r.q("[data-gv-band]"));
        r.q("[data-gv-n]").textContent = "0";
        hide(r.q("[data-gv-glance]"));
        r.q("[data-gv-drop]").classList.remove("open");
        r.all("[data-gv-m]").forEach(hide);
        hide(r.q("[data-gv-ready]"));
        r.q("[data-gv-roll]").style.transform = "";
        r.all("[data-gv-ring]").forEach(function (n) { n.classList.remove("fill"); });
        r.q("[data-gv-spark]").classList.remove("draw");
        if (r.note) r.note.classList.remove("in");
      },
      run: function (r, done) {
        var P = TS.prog;
        var band = r.q("[data-gv-band]");

        show(r.q("[data-gv-card]"));
        r.add(320, function () { r.q("[data-gv-para]").classList.add("in"); });
        /* the highlighter is a second pass — after the line has landed */
        r.all("[data-gv-para] b").forEach(function (b, i) {
          r.add(1420 + i * 280, function () { b.classList.add("lit"); });
        });
        r.add(1600, function () {
          show(band);
          P.count(r, r.q("[data-gv-n]"), 49, 800);
        });
        r.add(2500, function () { show(r.q("[data-gv-glance]")); });

        /* a grown-up taps the half of the sentence that isn't good news */
        r.press(r.q("[data-gv-open]"), 3100, function () {
          r.q("[data-gv-drop]").classList.add("open");
          r.all("[data-gv-m]").forEach(function (m, i) {
            r.add(140 + i * 190, function () { show(m); });
          });
          r.add(950, function () { show(r.q("[data-gv-ready]")); });

          /* second screen: the numbers under the sentence. Measured here, with
             the drawer already open, or the roll stops short by its height. */
          r.add(1900, function () { rollEnd(r.q("[data-gv-roll]")); });
          r.add(2600, function () {
            r.all("[data-gv-ring]").forEach(function (n, i) {
              r.add(i * 170, function () { n.classList.add("fill"); });
            });
            r.q("[data-gv-spark]").classList.add("draw");
          });

          /* the numbers are the last beat — hold them, then hand back */
          r.add(4200, function () {
            if (r.note) r.note.classList.add("in");
            r.add(1900, done);
          });
        });
      },
      park: function (r) {
        /* the informative still is the grown-up's, at the top of the pane:
           the sentence is the payload, the charts are the footnote */
        show(r.q("[data-gv-card]"));
        r.q("[data-gv-para]").classList.add("in");
        r.all("[data-gv-para] b").forEach(function (b) { b.classList.add("lit"); });
        show(r.q("[data-gv-band]"));
        r.q("[data-gv-n]").textContent = "49";
        show(r.q("[data-gv-glance]"));
        r.q("[data-gv-drop]").classList.add("open");
        r.all("[data-gv-m]").forEach(show);
        show(r.q("[data-gv-ready]"));
        r.all("[data-gv-ring]").forEach(function (n) { n.classList.add("fill"); });
        r.q("[data-gv-spark]").classList.add("draw");
        if (r.note) r.note.classList.add("in");
      }
    },

    /* 05 · map — Oli's curriculum map, browsed and opened.
       Three beats, in the order a child actually uses it: the grade draws
       itself in, the view pans (the right-hand lane starts off-canvas, so
       the pan uncovers map rather than sliding pixels), an idea opens into
       the panel, and one of ITS unlocks is opened in turn — proving the two
       halves are wired together — before Let's learn! hands over to Lantern. */
    map: {
      IDEAS: {
        c: {
          tags: "Science · Grade 1 · Ready", ico: "🔬",
          name: "Asking scientific questions",
          desc: "Formulating questions that begin with words like what, which, why, " +
                "how, or when to investigate scientific phenomena.",
          goal: "“Write a science question you could ask about magnets using the " +
                "word 'why' or 'which'.”",
          lvl: "Developing", att: "1 attempt · still learning about this", pct: 38,
          builds: [["🔬", "Scientific questioning about natural phenomena", "helps"],
                   ["💬", "Material properties vocabulary", "helps"]],
          opens: [["📖", "Asking and answering questions", "need it"],
                  ["🧩", "Enquiry through observation", "helps"]]
        },
        d: {
          tags: "English · Grade 1 · Ready", ico: "📖",
          name: "Asking and answering questions",
          desc: "Asking and answering questions about key details in a text — and " +
                "about what the person in front of you just said.",
          goal: "“Ask your partner two questions about what they like to do with " +
                "their family, and answer their questions in turn.”",
          lvl: "Emerging", att: "not tried yet · this one is new", pct: 19,
          builds: [["🔬", "Asking scientific questions", "need it"],
                   ["💬", "Topic vocabulary in context", "helps"]],
          opens: [["📖", "Social conventions in greetings", "helps"],
                  ["📖", "Understanding the meaning of 'memory'", "need it"],
                  ["📖", "Understanding cause and effect in stories", "helps"]]
        }
      },
      SAY: "Asking and answering questions — good pick. Let's start with the " +
           "question words: who, what, where…",
      rows: function (r) { return r.all(".mp-roll > *"); },
      /* Clamped against the RENDERED width, not the 1020px world: a narrow
         canvas scales the world down through --mp-z, and a clamp computed
         from the unscaled width lets the map pan off its own right edge. */
      pan: function (r, x) {
        var net = r.q("[data-mp-net]");
        var w = net.getBoundingClientRect().width || 1020;
        var min = Math.min(0, r.q(".mp-canvas").clientWidth - w);
        net.style.transform = "translateX(" + Math.max(min, Math.min(0, x)) +
                              "px) scale(var(--mp-z, 1))";
      },
      put: function (x, y) {
        return "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
      },
      /* Targets are MEASURED (the world pans under the pointer), and the move
         is two-phase: a fast ballistic throw covering ~93% of the distance,
         then a short correction onto the target. Duration scales with the
         distance — one flat 740ms for every hop is the thing that made this
         read as a diagram animating rather than someone using the app.
         `wait` is a floor on the callback, not the duration. */
      to: function (r, target, cb, wait) {
        var M = TS.map, cur = r.q("[data-mp-cur]");
        if (!target) { if (cb) r.add(wait || 60, cb); return; }
        var f = r.el.getBoundingClientRect(), t = target.getBoundingClientRect();
        var x = t.left - f.left + t.width * 0.5;
        var y = t.top - f.top + t.height * 0.56;
        var px = r.cx == null ? x : r.cx, py = r.cy == null ? y : r.cy;
        var d = Math.sqrt((x - px) * (x - px) + (y - py) * (y - py));
        var ms = Math.max(220, Math.min(680, 130 + d * 0.78));
        r.cx = x; r.cy = y;

        /* bow the ballistic phase off-axis and let the correction pull it
           back — a straight line between two points is the other thing that
           gives a scripted pointer away. Sign alternates so it doesn't
           always curve the same way. */
        r.bow = -(r.bow || -1);
        var bow = Math.min(26, d * 0.075) * r.bow;
        var ux = d ? -(y - py) / d : 0, uy = d ? (x - px) / d : 0;

        cur.classList.add("on");
        cur.style.transition = "transform " + ms + "ms cubic-bezier(.16,.62,.24,1), " +
                               "opacity .3s var(--write)";
        cur.style.transform = M.put(px + (x - px) * 0.93 + ux * bow,
                                    py + (y - py) * 0.93 + uy * bow);
        r.add(ms, function () {
          cur.style.transition = "transform 180ms cubic-bezier(.33,0,.2,1), " +
                                 "opacity .3s var(--write)";
          cur.style.transform = M.put(x, y);
        });
        if (cb) r.add(Math.max(ms + 250, wait || 0), cb);
      },
      tap: function (r, cb) {
        var cur = r.q("[data-mp-cur]");
        cur.classList.add("tap");
        r.add(210, function () { cur.classList.remove("tap"); if (cb) cb(); });
      },
      list: function (r, sel, data) {
        r.all(sel + " > i").forEach(function (row, i) {
          var d = data[i];
          row.classList.toggle("off", !d);
          row.classList.remove("hot");
          if (!d) return;
          row.children[0].textContent = d[0];
          row.children[1].textContent = d[1];
          row.children[2].textContent = d[2];
          row.children[2].classList.toggle("need", d[2] === "need it");
        });
      },
      /* write an idea into the panel; `lit` names the edges that belong to it */
      open: function (r, key, lit) {
        var M = TS.map, d = M.IDEAS[key];
        r.q("[data-mp-tags]").textContent = d.tags;
        r.q("[data-mp-ico]").textContent = d.ico;
        r.q("[data-mp-name]").textContent = d.name;
        r.q("[data-mp-desc]").textContent = d.desc;
        r.q("[data-mp-goal]").textContent = d.goal;
        r.q("[data-mp-lvl]").textContent = d.lvl;
        r.q("[data-mp-att]").textContent = d.att;
        r.q("[data-mp-bn]").textContent = String(d.builds.length);
        r.q("[data-mp-un]").textContent = String(d.opens.length);
        M.list(r, "[data-mp-builds]", d.builds);
        M.list(r, "[data-mp-opens]", d.opens);
        r.q("[data-mp-empty]").classList.add("off");

        r.all("[data-mp-n]").forEach(function (n) {
          n.classList.toggle("sel", n.getAttribute("data-mp-n") === key);
        });
        r.all("[data-mp-e]").forEach(function (e) {
          e.classList.toggle("lit", lit.indexOf(e.getAttribute("data-mp-e")) > -1);
        });

        r.q("[data-mp-roll]").style.transform = "";
        M.rows(r).forEach(hide);
        M.rows(r).forEach(function (el, i) { r.add(90 + i * 70, function () { show(el); }); });
        r.add(360, function () {
          r.q("[data-mp-fill]").style.width = d.pct + "%";
          r.q("[data-mp-tick]").style.left = "calc(" + d.pct + "% - 1px)";
        });
      },

      reset: function (r) {
        var M = TS.map;
        r.q("[data-mp-net]").style.transform = "scale(var(--mp-z, 1))";
        r.all(".mp-n").forEach(function (n) { n.classList.remove("in", "hov", "sel", "ping"); });
        r.all(".mp-e").forEach(function (e) { e.classList.remove("in", "lit"); });
        r.all(".mp-row").forEach(function (w) { w.classList.remove("hot"); });
        r.q("[data-mp-empty]").classList.remove("off");
        r.q("[data-mp-roll]").style.transform = "";
        r.q("[data-mp-fill]").style.width = "0%";
        r.q("[data-mp-tick]").style.left = "0";
        r.q("[data-mp-go]").classList.remove("go", "aim", "press");
        r.q("[data-mp-over]").classList.remove("in");
        r.q("[data-mp-say]").textContent = "";
        r.q("[data-mp-cue]").classList.remove("on");
        r.all("[data-mp-mochips] > i").forEach(hide);
        /* parked somewhere plausible, not at 0,0 — the first move fades the
           pointer in AND travels, so an unset transform streaks it in from
           the top-left corner of the frame. r.cx/cy remember where it is so
           to() can scale the next move's duration to the real distance. */
        var cur = r.q("[data-mp-cur]");
        cur.classList.remove("on", "tap");
        cur.style.transition = "";
        r.cx = Math.round(r.el.clientWidth * 0.34);
        r.cy = Math.round(r.el.clientHeight * 0.74);
        cur.style.transform = M.put(r.cx, r.cy);
        M.rows(r).forEach(hide);
      },

      run: function (r, done) {
        var M = TS.map;
        var n = function (k) { return r.q('[data-mp-n="' + k + '"]'); };

        /* ── the grade draws itself in, middle lane first ── */
        r.add(120, function () { n("c").classList.add("in"); });
        ["a", "b"].forEach(function (k, i) {
          r.add(300 + i * 90, function () { n(k).classList.add("in"); });
        });
        ["d", "e"].forEach(function (k, i) {
          r.add(500 + i * 90, function () { n(k).classList.add("in"); });
        });
        r.add(760, function () {
          r.all(".mp-n.lock").forEach(function (l, i) {
            r.add(i * 55, function () { l.classList.add("in"); });
          });
          r.all(".mp-e").forEach(function (e, i) {
            r.add(i * 60, function () { e.classList.add("in"); });
          });
        });

        /* ── browsing: pan across the grade, brush a couple of dots ── */
        r.add(1450, function () { M.pan(r, -150); });
        r.add(1650, function () {
          M.to(r, n("e"), function () {
            n("e").classList.add("hov");
            r.add(520, function () { n("e").classList.remove("hov"); });
          });
        });

        /* ── open the idea you're on ── */
        r.add(2700, function () {
          M.pan(r, -88);
          r.add(320, function () {
            M.to(r, n("c"), function () {
              n("c").classList.add("hov");
              M.tap(r, function () {
                n("c").classList.remove("hov");
                M.open(r, "c", ["a", "b", "d", "e"]);
              });
            });
          });
        });

        /* ── read down the panel, then follow an unlock back to the map ── */
        r.add(5100, function () { rollEnd(r.q("[data-mp-roll]")); });
        r.add(5750, function () {
          var row = r.all("[data-mp-opens] > i")[0];
          M.to(r, row, function () {
            row.classList.add("hot");
            n("d").classList.add("ping");          /* the same idea, on the map */
          });
        });

        /* ── open it: the panel swaps, the map re-centres on the new idea ── */
        r.add(7500, function () {
          r.all("[data-mp-opens] > i")[0].classList.remove("hot");
          n("d").classList.remove("ping");
          M.pan(r, -180);
          r.add(340, function () {
            M.to(r, n("d"), function () {
              n("d").classList.add("hov");
              M.tap(r, function () {
                n("d").classList.remove("hov");
                M.open(r, "d", ["d"]);
              });
            });
          });
        });

        /* ── and out of the map: Oli hands the idea to Lantern, which opens
              already knowing what was picked ── */
        r.add(9400, function () {
          var go = r.q("[data-mp-go]");
          M.to(r, go, function () {
            r.add(690, function () { M.tap(r); });     /* the click, on the button */
            r.press(go, 0, function () {
              go.classList.add("go");
              r.add(380, function () {
                r.q("[data-mp-cur]").classList.remove("on");
                r.q("[data-mp-over]").classList.add("in");
                var cue = r.q("[data-mp-cue]");
                r.add(430, function () {
                  cue.classList.add("on");
                  r.type(r.q("[data-mp-say]"), M.SAY, 16, function () {
                    cue.classList.remove("on");
                    r.all("[data-mp-mochips] > i").forEach(function (c, i) {
                      r.add(i * 110, function () { show(c); });
                    });
                    r.add(1600, done);
                  });
                });
              });
            });
          });
        });
      },

      park: function (r) {
        var M = TS.map;
        r.all(".mp-n").forEach(function (nd) { nd.classList.add("in"); });
        r.all(".mp-e").forEach(function (e) { e.classList.add("in"); });
        M.pan(r, -88);
        M.open(r, "c", ["a", "b", "d", "e"]);
        M.rows(r).forEach(show);
        r.q("[data-mp-fill]").style.width = M.IDEAS.c.pct + "%";
        r.q("[data-mp-tick]").style.left = "calc(" + M.IDEAS.c.pct + "% - 1px)";
        r.q("[data-mp-cur]").classList.remove("on");
      }
    }
  };

  /* ---- wire each scroll to its own visibility ---------------------------- */
  scrolls.forEach(function (el) {
    var sc = TS[el.getAttribute("data-tscene")];
    if (!sc) return;
    var r = makeRunner(el, sc);

    /* park() pins the thread to its last message by measuring it, and the
       measurement is only right once the display face has loaded — otherwise
       a caption that reflows from two lines to three parks a line short and
       the picture it labels is clipped. Park again when the fonts land. */
    if (reduced) {
      sc.park(r);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { sc.park(r); });
      }
      return;
    }

    sc.reset(r);
    var live = false;
    new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !live) { live = true; r.start(); }
      else if (!vis && live) { live = false; r.stop(); }
    }, { threshold: 0.3 }).observe(el);
  });
})();

/* ═════════════ inside the app · the index of doors (#doors) ════════════════
   Nine coded screens behind one index. Same {reset, run, park} contract as the
   walkthrough scenes above, but switched rather than scrolled: until someone
   picks a tab the index tours itself, one door per finished pass; after a click
   it loops the chosen one. Every timer hangs off one list, so leaving the
   section or changing tab cancels the whole schedule at once.

   The tab's pencil rule is the clock — each scene declares `dur`, and the rule
   is a plain CSS transition over that, not a rAF loop.
   ────────────────────────────────────────────────────────────────────────── */
(function () {
  var root = document.querySelector("[data-doors]");
  if (!root) return;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var stage = root.querySelector("[data-dk-stage]");
  var tabs = [].slice.call(root.querySelectorAll(".dk-tab"));
  var order = tabs.map(function (t) { return t.getAttribute("data-d"); });
  var scenes = {}, notes = {};
  [].slice.call(root.querySelectorAll("[data-dscene]")).forEach(function (el) {
    scenes[el.getAttribute("data-dscene")] = el;
  });
  [].slice.call(root.querySelectorAll("[data-dnote]")).forEach(function (el) {
    notes[el.getAttribute("data-dnote")] = el;
  });

  var timers = [], idx = 0, engaged = false, visible = false;
  function add(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  /* ---- shared verbs ----------------------------------------------------- */
  function all(el, sel) { return [].slice.call(el.querySelectorAll(sel)); }
  function show(el) { if (el) el.classList.add("rise", "in"); }
  function hide(el) { if (el) { el.classList.add("rise"); el.classList.remove("in"); } }
  function calm(el) { if (el) el.classList.remove("rise", "in"); }
  function deal(list, at, gap, fn) {
    list.forEach(function (el, i) { add(at + i * gap, function () { (fn || show)(el); }); });
  }
  function press(node, at, then) {
    if (!node) { if (then) add(at, then); return; }
    add(at, function () { node.classList.add("aim"); });
    add(at + 620, function () { node.classList.add("press"); });
    add(at + 880, function () {
      node.classList.remove("aim", "press");
      if (then) then();
    });
  }
  function type(node, text, speed, cb) {
    var n = 0;
    (function tick() {
      if (n > text.length) { if (cb) cb(); return; }
      node.textContent = text.slice(0, n++);
      add(speed, tick);
    })();
  }
  function countUp(node, target, suffix, stepMs) {
    var step = Math.max(1, Math.ceil(target / 13)), n = 0;
    (function tick() {
      node.textContent = String(Math.min(n, target)) + (suffix || "");
      if (n >= target) return;
      n += step;
      add(stepMs || 62, tick);
    })();
  }
  /** Pin a growing thread to its newest turn — measured, never hardcoded. */
  function rollEnd(el) {
    if (!el) return;
    var max = Math.max(0, el.scrollHeight - el.parentNode.clientHeight);
    el.style.transform = max ? "translateY(" + -Math.round(max) + "px)" : "";
  }
  /** A segmented control: light the nth option. */
  function segSet(seg, i) {
    if (!seg) return;
    [].slice.call(seg.children).forEach(function (c, j) { c.classList.toggle("on", j === i); });
  }
  /** Swap the visible pane of a scene: one `[<attr>]` child wears .on. */
  function pane(s, attr, name) {
    all(s, "[" + attr + "]").forEach(function (p) {
      p.classList.toggle("on", p.getAttribute(attr) === name);
    });
  }

  /* ---- per-door choreography -------------------------------------------- */
  var DK = {

    /* ── 01 · home — the evening desk assembles itself ─────────────────── */
    home: {
      dur: 5640,
      DOTS: 26, LIT: 11, TOTAL: 18,
      keys: ["band", "ask", "comp", "rlbl", "r1", "r2", "r3", "map"],
      dots: function (s) {
        var box = s.querySelector("[data-h-dots]");
        if (box.children.length !== this.DOTS) {
          var html = "";
          for (var i = 0; i < this.DOTS; i++) html += "<u></u>";
          box.innerHTML = html;
        }
        return [].slice.call(box.children);
      },
      reset: function (s) {
        var D = DK.home;
        D.keys.forEach(function (k) { hide(s.querySelector('[data-h="' + k + '"]')); });
        s.querySelector("[data-h-n]").textContent = "0";
        D.dots(s).forEach(function (u) { u.classList.remove("lit"); });
      },
      run: function (s, done) {
        var D = DK.home;
        add(160, function () { show(s.querySelector('[data-h="band"]')); });
        add(760, function () {
          show(s.querySelector('[data-h="ask"]'));
          show(s.querySelector('[data-h="comp"]'));
        });
        add(1320, function () { show(s.querySelector('[data-h="rlbl"]')); });
        deal(["r1", "r2", "r3"].map(function (k) { return s.querySelector('[data-h="' + k + '"]'); }), 1480, 150);
        add(2340, function () { show(s.querySelector('[data-h="map"]')); });
        add(2700, function () {
          countUp(s.querySelector("[data-h-n]"), D.TOTAL, "", 58);
          deal(D.dots(s).slice(0, D.LIT), 0, 62, function (u) { u.classList.add("lit"); });
        });
        add(4600, done);
      },
      park: function (s) {
        var D = DK.home;
        D.keys.forEach(function (k) { calm(s.querySelector('[data-h="' + k + '"]')); });
        s.querySelector("[data-h-n]").textContent = String(D.TOTAL);
        D.dots(s).forEach(function (u, i) { u.classList.toggle("lit", i < D.LIT); });
      }
    },

    /* ── 02 · ask — one thread, four doors off it ────────────────────────
       Beat 1  she photographs the page and asks
       Beat 2  the homework guard fires; hints arrive, read aloud
       Beat 3  "Go deeper" adds ONE layer and hands the question back
       Beat 4  "draw me a closed circuit" — the picture is made here, live
       Beat 5  the answer ends by sending her off the screen: an activity
       Every beat pins the thread to its newest turn, so the frame reads as a
       conversation scrolling rather than a stack of cards. --------------- */
    ask: {
      dur: 22120,
      TYPED: "i'm stuck on question 3",
      TYPED2: "draw me a closed circuit",
      /* everything the run reveals, in one list, so reset/park can't drift */
      TURNS: ["u1", "think", "a1", "think2", "a2", "u2", "a3", "act"],
      BITS: ["[data-a-guard]", '[data-a-p="1"]', '[data-a-p="2"]', "[data-a-acts]",
             "[data-a-badge]", '[data-a-p="3"]', '[data-a-p="4"]', '[data-a-p="5"]',
             "[data-a-fig]", "[data-a-tag]", "[data-a-cap]", "[data-a-offer]", "[data-a-ah]",
             "[data-a-ad]", "[data-a-aq]", '[data-a-opt="1"]', '[data-a-opt="2"]',
             '[data-a-opt="3"]', "[data-a-af]"],
      reset: function (s) {
        var D = DK.ask;
        hide(s.querySelector("[data-a-att]"));
        s.querySelector("[data-a-type]").textContent = "";
        s.querySelector("[data-a-cur]").classList.remove("on");
        D.TURNS.forEach(function (k) { hide(s.querySelector('[data-a="' + k + '"]')); });
        D.BITS.forEach(function (sel) { hide(s.querySelector(sel)); });
        show(s.querySelector("[data-a-gen]"));            /* the plate covers first */
        s.querySelector("[data-a-dia]").classList.remove("drawn", "lit");
        s.querySelector("[data-a-deep]").classList.remove("on");
        s.querySelector("[data-a-key]").classList.remove("play");
        all(s, ".ac-opt").forEach(function (o) { o.classList.remove("pick"); });
        s.querySelector("[data-a-roll]").style.transform = "";
      },
      run: function (s, done) {
        var roll = s.querySelector("[data-a-roll]");
        var cur = s.querySelector("[data-a-cur]");
        var field = s.querySelector("[data-a-type]");
        var q = function (sel) { return s.querySelector(sel); };
        /* reveal + re-pin: the thread outgrows the frame from beat 3 on */
        var step = function (at, sel) {
          add(at, function () { show(typeof sel === "string" ? q(sel) : sel); rollEnd(roll); });
        };

        /* ── beat 1 · the photographed page ──────────────────────────── */
        add(220, function () { show(q("[data-a-att]")); });
        add(620, function () {
          cur.classList.add("on");
          type(field, DK.ask.TYPED, 34, function () {
            press(q("[data-a-send]"), 260, function () {
              cur.classList.remove("on");
              field.textContent = "";
              hide(q("[data-a-att]"));
              show(q('[data-a="u1"]'));
              rollEnd(roll);
              step(420, '[data-a="think"]');

              /* ── beat 2 · hints, not the answer ─────────────────────── */
              add(1900, function () {
                hide(q('[data-a="think"]'));
                show(q('[data-a="a1"]'));
                show(q("[data-a-guard]"));
                rollEnd(roll);
              });
              step(2400, '[data-a-p="1"]');
              step(3000, '[data-a-p="2"]');
              step(3500, "[data-a-acts]");
              /* every reply reads aloud — the speaker says so for a moment */
              add(3800, function () { q("[data-a-key]").classList.add("play"); });
              add(6300, function () { q("[data-a-key]").classList.remove("play"); });

              /* ── beat 3 · go deeper ─────────────────────────────────── */
              press(q("[data-a-deep]"), 3900, function () {
                q("[data-a-deep]").classList.add("on");
                step(120, '[data-a="think2"]');
                add(1500, function () {
                  hide(q('[data-a="think2"]'));
                  show(q('[data-a="a2"]'));
                  show(q("[data-a-badge]"));
                  rollEnd(roll);
                });
                step(2000, '[data-a-p="3"]');
                step(2700, '[data-a-p="4"]');

                /* ── beat 4 · she asks to SEE it ──────────────────────── */
                add(2900, function () {
                  cur.classList.add("on");
                  type(field, DK.ask.TYPED2, 32, function () {
                    press(q("[data-a-send]"), 240, function () {
                      cur.classList.remove("on");
                      field.textContent = "";
                      show(q('[data-a="u2"]'));
                      show(q('[data-a="a3"]'));
                      rollEnd(roll);
                      step(400, '[data-a-p="5"]');
                      /* the frame lands empty and sweeping, then fills in */
                      step(700, "[data-a-fig]");
                      add(1700, function () {
                        hide(q("[data-a-gen]"));
                        q("[data-a-dia]").classList.add("drawn");
                        show(q("[data-a-tag]"));
                        show(q("[data-a-cap]"));
                        rollEnd(roll);
                      });
                      add(3000, function () { q("[data-a-dia]").classList.add("lit"); });

                      /* ── beat 5 · off the screen, into her hands ────── */
                      step(3400, "[data-a-offer]");
                      press(q("[data-a-offer]"), 3800, function () {
                        show(q('[data-a="act"]'));
                        show(q("[data-a-ah]"));
                        rollEnd(roll);
                        step(300, "[data-a-ad]");
                        step(800, "[data-a-aq]");
                        step(1050, '[data-a-opt="1"]');
                        step(1200, '[data-a-opt="2"]');
                        step(1350, '[data-a-opt="3"]');
                        step(1600, "[data-a-af]");
                        press(q('[data-a-opt="1"]'), 2100, function () {
                          q('[data-a-opt="1"]').classList.add("pick");
                        });
                        add(4400, done);
                      });
                    });
                  });
                });
              });
            });
          });
        });
      },
      park: function (s) {
        var D = DK.ask;
        s.querySelector("[data-a-type]").textContent = "";
        hide(s.querySelector("[data-a-att]"));
        D.TURNS.forEach(function (k) { calm(s.querySelector('[data-a="' + k + '"]')); });
        D.BITS.forEach(function (sel) { calm(s.querySelector(sel)); });
        /* the two covers stay covers: the thinking rows and the "drawing…"
           plate belong to the run, never to the finished state */
        hide(s.querySelector('[data-a="think"]'));
        hide(s.querySelector('[data-a="think2"]'));
        hide(s.querySelector("[data-a-gen]"));
        s.querySelector("[data-a-dia]").classList.add("drawn", "lit");
        s.querySelector("[data-a-deep]").classList.add("on");
        s.querySelector('[data-a-opt="1"]').classList.add("pick");
        rollEnd(s.querySelector("[data-a-roll]"));
      }
    },

    /* ── 03 · library — the shelf, a story played, then the book ────────
       The old pass only flicked between tabs, which said "there are three
       shelves" and nothing about what is ON them. This one deals the shelf in,
       opens a story lesson and plays one whole node — picture, a line of story,
       one question, graded on the spot — and only then goes back for the book.
       Beat 1  the For-you shelf deals itself out
       Beat 2  Stories: three lessons built from the same chapters
       Beat 3  one opens: art, story line, question, three ways to answer
       Beat 4  she picks, submits, and it marks her — no model on this path
       Beat 5  back to the shelf, and the book reopens at page 52 ---------- */
    lib: {
      dur: 15600,
      /* every piece the run reveals, so reset and park can't drift apart */
      FEED: ['[data-l-f="lab1"]', '[data-l-f="cont"]', '[data-l-f="lab2"]', '[data-l-f="lab3"]'],
      NODE: ['[data-l-s="art"]', '[data-l-s="txt"]'],
      chrome: function (s, mode) {
        var m = s.querySelector(".ap-main");
        m.classList.toggle("reading", mode === "read");
        m.classList.toggle("playing", mode === "story");
      },
      reset: function (s) {
        var D = DK.lib;
        segSet(s.querySelector("[data-l-tabs]"), 0);
        pane(s, "data-l-pane", "feed");
        D.chrome(s, "shelf");
        D.FEED.forEach(function (sel) { hide(s.querySelector(sel)); });
        all(s, "[data-l-bk]").forEach(hide);
        all(s, "[data-l-fst]").forEach(hide);
        all(s, "[data-l-st]").forEach(hide);
        D.NODE.forEach(function (sel) { hide(s.querySelector(sel)); });
        hide(s.querySelector("[data-l-s='q']"));
        calm(s.querySelector("[data-l-sub]"));
        hide(s.querySelector("[data-l-fb]"));
        all(s, "[data-l-o]").forEach(function (o) { o.classList.remove("pickd", "right"); });
        s.querySelector("[data-l-stepn]").textContent = "3";
      },
      run: function (s, done) {
        var D = DK.lib;
        var seg = s.querySelector("[data-l-tabs]");
        var t = [].slice.call(seg.children);
        var opts = all(s, "[data-l-o]");

        /* beat 1 — the shelf arrives a card at a time */
        deal(D.FEED.map(function (sel) { return s.querySelector(sel); }), 120, 170);
        deal(all(s, "[data-l-bk]"), 620, 90);
        deal(all(s, "[data-l-fst]"), 1000, 110);

        /* beat 2 — Stories */
        press(t[2], 1500, function () {
          segSet(seg, 2);
          pane(s, "data-l-pane", "stories");
          deal(all(s, "[data-l-st]"), 60, 130);

          /* beat 3 — one story opens into the player */
          press(s.querySelector("[data-l-st]"), 1500, function () {
            pane(s, "data-l-pane", "story");
            D.chrome(s, "story");
            deal(D.NODE.map(function (sel) { return s.querySelector(sel); }), 140, 320);
            add(1000, function () { show(s.querySelector("[data-l-s='q']")); });

            /* beat 4 — she answers, and the story marks it itself */
            press(opts[1], 1900, function () {
              opts[1].classList.add("pickd");
              press(s.querySelector("[data-l-sub]"), 620, function () {
                hide(s.querySelector("[data-l-sub]"));
                opts[1].classList.remove("pickd");
                opts[1].classList.add("right");
                show(s.querySelector("[data-l-fb]"));
                s.querySelector("[data-l-stepn]").textContent = "4";

                /* beat 5 — out of the story, back to the book */
                press(s.querySelector("[data-l-cont2]"), 1900, function () {
                  pane(s, "data-l-pane", "feed");
                  D.chrome(s, "shelf");
                  segSet(seg, 0);
                  press(s.querySelector("[data-l-cont]"), 700, function () {
                    pane(s, "data-l-pane", "read");
                    D.chrome(s, "read");
                    add(2200, done);
                  });
                });
              });
            });
          });
        });
      },
      park: function (s) {
        var D = DK.lib;
        segSet(s.querySelector("[data-l-tabs]"), 0);
        pane(s, "data-l-pane", "read");
        D.chrome(s, "read");
        D.FEED.forEach(function (sel) { calm(s.querySelector(sel)); });
        all(s, "[data-l-bk]").forEach(calm);
        all(s, "[data-l-fst]").forEach(calm);
        all(s, "[data-l-st]").forEach(calm);
        D.NODE.forEach(function (sel) { calm(s.querySelector(sel)); });
        calm(s.querySelector("[data-l-s='q']"));
        hide(s.querySelector("[data-l-sub]"));
        calm(s.querySelector("[data-l-fb]"));
        all(s, "[data-l-o]").forEach(function (o, i) {
          o.classList.remove("pickd");
          o.classList.toggle("right", i === 1);      /* the one she got right */
        });
        s.querySelector("[data-l-stepn]").textContent = "4";
      }
    },

    /* ── 04 · mark & ask — a line off the page, answered beside it ───────
       The one thing a scan of a real textbook makes possible: mark the sentence
       that stopped you, and ask about THAT. The app resolves the drag against
       its own word boxes, paints the rects itself, and raises one button.
       Beat 1  a finger drags across a sentence; the highlighter follows
       Beat 2  release — "Ask about this" comes up over the marked line
       Beat 3  the panel docks in, quoting the line with its page number
       Beat 4  the answer arrives; "Open in full chat" wakes up; she keeps it
       Beat 5  and asks a follow-up in the same, page-scoped thread -------- */
    mark: {
      dur: 14600,
      TYPED: "then what does the switch do?",
      TURNS: ["quote", "asked", "think", "ans", "u2", "think2", "ans2"],
      /* The app anchors both the paint and the popover to the geometry of the
         line it actually resolved. So does this: measure the sentence's own
         client rects and hand the finger its start, its run, and the popover
         the centre of the first line. Hardcoding pixels here would be a lie at
         every width but one. */
      aim: function (s) {
        var body = s.querySelector(".mk-body");
        var sel = s.querySelector("[data-m-sel]");
        var rects = sel.getClientRects();
        if (!rects.length || !body.clientWidth) return;   /* scene is off-stage */
        var b = body.getBoundingClientRect();
        var first = rects[0], last = rects[rects.length - 1];
        var cur = s.querySelector("[data-m-cur]");
        var pop = s.querySelector("[data-m-pop]");
        var x0 = first.left - b.left, y0 = first.top - b.top;
        cur.style.left = Math.round(x0) + "px";
        cur.style.top = Math.round(y0 + first.height / 2 - 4.5) + "px";
        cur.style.setProperty("--mk-dx", Math.round(last.right - first.left) + "px");
        cur.style.setProperty("--mk-dy", Math.round(last.top - first.top) + "px");
        pop.style.left = Math.round(x0 + first.width / 2) + "px";
        pop.style.top = Math.round(y0 - pop.offsetHeight - 7) + "px";
      },
      reset: function (s) {
        var D = DK.mark;
        s.querySelector(".mk-body").classList.remove("paneled");
        s.querySelector("[data-m-sel]").classList.remove("mkd", "kept");
        s.querySelector("[data-m-cur]").classList.remove("on", "drag");
        s.querySelector("[data-m-pop]").classList.remove("up");
        s.querySelector("[data-m-fab]").classList.remove("gone");
        s.querySelector("[data-m-panel]").classList.remove("open");
        s.querySelector("[data-m-full]").classList.remove("live");
        s.querySelector("[data-m-save]").classList.remove("kept");
        D.TURNS.forEach(function (k) { hide(s.querySelector('[data-m="' + k + '"]')); });
        hide(s.querySelector("[data-m-acts]"));
        s.querySelector("[data-m-type]").textContent = "";
        s.querySelector("[data-m-caret]").classList.remove("on");
        s.querySelector("[data-m-hint]").classList.remove("gone");
        s.querySelector("[data-m-roll]").style.transform = "";
      },
      run: function (s, done) {
        var D = DK.mark;
        var roll = s.querySelector("[data-m-roll]");
        var sel = s.querySelector("[data-m-sel]");
        var cur = s.querySelector("[data-m-cur]");
        var turn = function (k) { return s.querySelector('[data-m="' + k + '"]'); };
        /* every reveal pins the thread to its newest turn, exactly as the app's
           panel does — otherwise the answer arrives below the fold */
        var post = function (el) { show(el); rollEnd(roll); };

        /* beat 1 — the drag, over wherever the sentence happens to sit today */
        D.aim(s);
        add(500, function () { cur.classList.add("on"); });
        add(760, function () { cur.classList.add("drag"); sel.classList.add("mkd"); });

        /* beat 2 — release, and the one button the app offers */
        add(1660, function () {
          cur.classList.remove("on");
          s.querySelector("[data-m-pop]").classList.add("up");
        });
        press(s.querySelector("[data-m-pop]"), 1900, function () {
          s.querySelector("[data-m-pop]").classList.remove("up");
          sel.classList.add("kept");            /* the mark outlives the popover */

          /* beat 3 — the panel docks in, already carrying the quote */
          s.querySelector("[data-m-fab]").classList.add("gone");
          s.querySelector("[data-m-panel]").classList.add("open");
          s.querySelector(".mk-body").classList.add("paneled");
          add(420, function () { post(turn("quote")); });
          add(900, function () { post(turn("asked")); });
          add(1300, function () { post(turn("think")); });

          /* beat 4 — the answer, then it is worth keeping */
          add(2900, function () {
            hide(turn("think"));
            post(turn("ans"));
          });
          add(3500, function () { post(s.querySelector("[data-m-acts]")); });
          add(3700, function () { s.querySelector("[data-m-full]").classList.add("live"); });
          press(s.querySelector("[data-m-save]"), 4200, function () {
            s.querySelector("[data-m-save]").classList.add("kept");

            /* beat 5 — a follow-up, in the same page-scoped thread */
            add(700, function () {
              var caret = s.querySelector("[data-m-caret]");
              s.querySelector("[data-m-hint]").classList.add("gone");
              caret.classList.add("on");
              type(s.querySelector("[data-m-type]"), D.TYPED, 44, function () {
                press(s.querySelector("[data-m-send]"), 340, function () {
                  caret.classList.remove("on");
                  s.querySelector("[data-m-type]").textContent = "";
                  s.querySelector("[data-m-hint]").classList.remove("gone");
                  post(turn("u2"));
                  add(420, function () { post(turn("think2")); });
                  add(1700, function () {
                    hide(turn("think2"));
                    post(turn("ans2"));
                  });
                  add(3400, done);
                });
              });
            });
          });
        });
      },
      park: function (s) {
        var D = DK.mark;
        s.querySelector(".mk-body").classList.add("paneled");
        s.querySelector("[data-m-sel]").classList.add("mkd", "kept");
        s.querySelector("[data-m-cur]").classList.remove("on", "drag");
        s.querySelector("[data-m-pop]").classList.remove("up");
        s.querySelector("[data-m-fab]").classList.add("gone");
        s.querySelector("[data-m-panel]").classList.add("open");
        s.querySelector("[data-m-full]").classList.add("live");
        s.querySelector("[data-m-save]").classList.add("kept");
        D.TURNS.forEach(function (k) { calm(s.querySelector('[data-m="' + k + '"]')); });
        hide(s.querySelector('[data-m="think"]'));
        hide(s.querySelector('[data-m="think2"]'));
        calm(s.querySelector("[data-m-acts]"));
        s.querySelector("[data-m-type]").textContent = "";
        s.querySelector("[data-m-caret]").classList.remove("on");
        s.querySelector("[data-m-hint]").classList.remove("gone");
        rollEnd(s.querySelector("[data-m-roll]"));
      }
    },

    /* ── 04 · practice — set it up, drill the weak spot, then the verdict ──
       Five panes, one story: the setup the app actually asks for (kind, how
       many, how hard), the named misconception it drills, the questions, the
       confidence gate, and only THEN a score. The gate is the point — the
       score never appears before the child has said how sure they were, or a
       lucky guess would read as knowledge. */
    prac: {
      dur: 17600,
      TOPIC: "“a switch adds energy”",
      /* the mode tab's own subtitle, echoed into the hero as the app does */
      reset: function (s) {
        all(s, "[data-k-modes] .pk-mode").forEach(function (m, i) { m.classList.toggle("on", i === 0); });
        pane(s, "data-k-pane", "quick");
        s.querySelector("[data-k-topic]").textContent = "any topic";
        all(s, "[data-k-w]").forEach(function (w) { w.classList.remove("on"); hide(w); });
        hide(s.querySelector("[data-k-fold]"));
        all(s, "[data-k-ch] span").forEach(function (c) { c.classList.remove("pickd", "right"); hide(c); });
        all(s, "[data-k-conf] .pk-cf").forEach(function (c) { c.classList.remove("on"); });
        s.querySelector("[data-k-qn]").textContent = "3";
        s.querySelector("[data-k-an]").textContent = "2";
        s.querySelector("[data-k-hintx]").textContent = "Pick an answer to move on";
        DK.prac.pills(s, 2);
        DK.prac.ring(s, 0, "0");
        hide(s.querySelector("[data-k-rev]"));
        hide(s.querySelector("[data-k-rv]"));
        hide(s.querySelector("[data-k-after]"));
      },
      /* the answered-so-far strip and the jump dots always agree with the
         header count — three places telling the same number, or the frame
         contradicts itself mid-beat */
      pills: function (s, done) {
        all(s, "[data-k-pills] i").forEach(function (p, i) {
          p.classList.toggle("done", i < done);
          p.classList.toggle("cur", i === done);
        });
        all(s, "[data-k-dots] i").forEach(function (d, i) {
          d.classList.toggle("ok", i < done);
          d.classList.toggle("cur", i === done);
        });
      },
      ring: function (s, pct, label) {
        var r = s.querySelector("[data-k-ring]");
        r.style.setProperty("--pct", pct);
        s.querySelector("[data-k-sc]").textContent = label;
      },
      run: function (s, done) {
        var modes = all(s, "[data-k-modes] .pk-mode");
        var ws = all(s, "[data-k-w]");
        var topic = s.querySelector("[data-k-topic]");
        /* beat 1 — the setup panel gets a moment on its own before the tab
           switch, or the whole kind/how-many/how-hard row never reads */
        press(modes[1], 1250, function () {
          modes.forEach(function (m, i) { m.classList.toggle("on", i === 1); });
          pane(s, "data-k-pane", "weak");
          topic.textContent = "a weak spot";
          deal(ws, 60, 140);
          press(ws[0], 1350, function () {
            ws[0].classList.add("on");
            topic.textContent = DK.prac.TOPIC;
            add(300, function () { show(s.querySelector("[data-k-fold]")); });
            press(s.querySelector("[data-k-start]"), 1500, function () {
              pane(s, "data-k-pane", "run");
              deal(all(s, "[data-k-ch] span"), 500, 120);
              var right = s.querySelector("[data-k-right]");
              press(right, 1500, function () {
                right.classList.add("pickd");
                /* answering it moves the counters — but nothing goes green:
                   in the app the reveal waits for the gate */
                add(360, function () {
                  s.querySelector("[data-k-an]").textContent = "3";
                  DK.prac.pills(s, 3);
                  s.querySelector("[data-k-hintx]").textContent = "Next: question 4";
                });
                press(s.querySelector("[data-k-next]"), 900, function () {
                  pane(s, "data-k-pane", "gate");
                  var pick = s.querySelector("[data-k-pick]");
                  press(pick, 900, function () {
                    pick.classList.add("on");
                    press(s.querySelector("[data-k-see]"), 900, function () {
                      pane(s, "data-k-pane", "done");
                      add(220, function () { DK.prac.ring(s, 80, "4"); });
                      add(900, function () { show(s.querySelector("[data-k-rev]")); });
                      add(1700, function () { show(s.querySelector("[data-k-rv]")); });
                      add(2500, function () { show(s.querySelector("[data-k-after]")); });
                      add(4000, done);
                    });
                  });
                });
              });
            });
          });
        });
      },
      park: function (s) {
        all(s, "[data-k-modes] .pk-mode").forEach(function (m, i) { m.classList.toggle("on", i === 1); });
        pane(s, "data-k-pane", "done");
        s.querySelector("[data-k-topic]").textContent = DK.prac.TOPIC;
        all(s, "[data-k-w]").forEach(calm);
        all(s, "[data-k-w]")[0].classList.add("on");
        calm(s.querySelector("[data-k-fold]"));
        all(s, "[data-k-ch] span").forEach(calm);
        s.querySelector("[data-k-right]").classList.add("pickd");
        s.querySelector("[data-k-pick]").classList.add("on");
        s.querySelector("[data-k-an]").textContent = "5";
        DK.prac.pills(s, 5);
        DK.prac.ring(s, 80, "4");
        calm(s.querySelector("[data-k-rev]"));
        calm(s.querySelector("[data-k-rv]"));
        calm(s.querySelector("[data-k-after]"));
      }
    },

    /* ── 05 · school — set, done, marked, back with a score ────────────── */
    school: {
      dur: 6700,
      reset: function (s) {
        all(s, "[data-c-n]").forEach(function (b) { b.textContent = "0"; });
        all(s, ".sc-chips i")[2].querySelector("b").textContent = "4";
        hide(s.querySelector("[data-c-tools]"));
        all(s, "[data-c-r]").forEach(hide);
        var pill = s.querySelector("[data-c-pill]");
        pill.className = "sc-pill mark";
        pill.textContent = "Being marked";
        s.querySelector("[data-c-score]").innerHTML = "—";
        hide(s.querySelector("[data-c-fine]"));
      },
      run: function (s, done) {
        add(220, function () {
          all(s, "[data-c-n]").forEach(function (b) {
            countUp(b, Number(b.getAttribute("data-c-n")), b.getAttribute("data-c-suf") || "", 54);
          });
        });
        add(1200, function () { show(s.querySelector("[data-c-tools]")); });
        deal(all(s, "[data-c-r]"), 1560, 150);
        add(3300, function () {
          var pill = s.querySelector("[data-c-pill]");
          pill.className = "sc-pill done";
          pill.textContent = "Marked · secure";
          s.querySelector("[data-c-score]").innerHTML = "<b>10</b> of 12 · 83%";
          /* the row moved out of one bucket and into another — the tiles above
             it have to agree, or the screen contradicts itself mid-beat */
          var n = all(s, "[data-c-n]");
          n[1].textContent = "0";
          n[2].textContent = "5";
          n[3].textContent = "79%";
          all(s, ".sc-chips i")[2].querySelector("b").textContent = "5";
        });
        add(4200, function () { show(s.querySelector("[data-c-fine]")); });
        add(5900, done);
      },
      park: function (s) {
        var n = all(s, "[data-c-n]");
        n[0].textContent = "2"; n[1].textContent = "0"; n[2].textContent = "5"; n[3].textContent = "79%";
        all(s, ".sc-chips i")[2].querySelector("b").textContent = "5";
        calm(s.querySelector("[data-c-tools]"));
        all(s, "[data-c-r]").forEach(calm);
        var pill = s.querySelector("[data-c-pill]");
        pill.className = "sc-pill done";
        pill.textContent = "Marked · secure";
        s.querySelector("[data-c-score]").innerHTML = "<b>10</b> of 12 · 83%";
        calm(s.querySelector("[data-c-fine]"));
      }
    },

    /* ── 06 · notebooks — keep the one that landed ─────────────────────── */
    note: {
      dur: 8060,
      reset: function (s) {
        pane(s, "data-n-pane", "ans");
        s.querySelector("[data-n-sheet]").classList.remove("up");
        s.querySelector("[data-n-pick]").classList.remove("pick");
        s.querySelector("[data-n-toast]").classList.remove("show");
        s.querySelector("[data-n-count]").textContent = "11";
        s.querySelector('[data-n-nb="1"]').classList.remove("pop");
      },
      run: function (s, done) {
        press(s.querySelector("[data-n-save]"), 600, function () {
          s.querySelector("[data-n-sheet]").classList.add("up");
          press(s.querySelector("[data-n-pick]"), 1000, function () {
            s.querySelector("[data-n-pick]").classList.add("pick");
            add(420, function () {
              s.querySelector("[data-n-sheet]").classList.remove("up");
              s.querySelector("[data-n-toast]").classList.add("show");
            });
            add(1500, function () {
              pane(s, "data-n-pane", "grid");
              s.querySelector("[data-n-count]").textContent = "12";
              s.querySelector('[data-n-nb="1"]').classList.add("pop");
            });
            add(2400, function () { s.querySelector("[data-n-toast]").classList.remove("show"); });
            add(3900, done);
          });
        });
      },
      park: function (s) {
        pane(s, "data-n-pane", "grid");
        s.querySelector("[data-n-sheet]").classList.remove("up");
        s.querySelector("[data-n-count]").textContent = "12";
        s.querySelector("[data-n-toast]").classList.remove("show");
      }
    },

    /* ── 07 · map — search an idea, see what it opens ──────────────────────
       Type-ahead first (the app's own search over every idea in the grade),
       then the chosen node lights, the amber unlock edges draw, the panel
       arrives, and last the locked node says why it's locked — the one beat
       that turns a greyed-out circle from a dead end into a promise. */
    map: {
      dur: 10100,
      TYPED: "circuits",
      reset: function (s) {
        s.querySelector("[data-m-type]").textContent = "";
        s.querySelector("[data-m-cur]").classList.remove("on");
        hide(s.querySelector("[data-m-res]"));
        all(s, "[data-m-res] .mq-r").forEach(hide);
        s.querySelector("[data-m-edges]").classList.remove("draw");
        s.querySelector("[data-m-node]").classList.remove("lit");
        all(s, "[data-m-next]").forEach(function (n) { n.classList.remove("up"); });
        s.querySelector("[data-m-panel]").classList.remove("in");
        hide(s.querySelector("[data-m-why]"));
      },
      run: function (s, done) {
        var cur = s.querySelector("[data-m-cur]");
        var res = s.querySelector("[data-m-res]");
        add(320, function () {
          cur.classList.add("on");
          type(s.querySelector("[data-m-type]"), DK.map.TYPED, 78, function () {
            add(300, function () { show(res); });
            deal(all(s, "[data-m-res] .mq-r"), 380, 90);
            press(s.querySelector("[data-m-hit]"), 1500, function () {
              cur.classList.remove("on");
              hide(res);
              s.querySelector("[data-m-node]").classList.add("lit");
              s.querySelector("[data-m-edges]").classList.add("draw");
              add(240, function () {
                all(s, "[data-m-next]").forEach(function (n) { n.classList.add("up"); });
              });
              add(620, function () { s.querySelector("[data-m-panel]").classList.add("in"); });
              add(2400, function () { show(s.querySelector("[data-m-why]")); });
              add(5200, done);
            });
          });
        });
      },
      park: function (s) {
        s.querySelector("[data-m-type]").textContent = DK.map.TYPED;
        s.querySelector("[data-m-cur]").classList.remove("on");
        hide(s.querySelector("[data-m-res]"));
        s.querySelector("[data-m-node]").classList.add("lit");
        /* the parked frame is the FINISHED one — without .draw the unlock edges
           park grey, which reads as "nothing opened" beside two lit nodes */
        s.querySelector("[data-m-edges]").classList.add("draw");
        all(s, "[data-m-next]").forEach(function (n) { n.classList.add("up"); });
        s.querySelector("[data-m-panel]").classList.add("in");
        calm(s.querySelector("[data-m-why]"));
      }
    },

    /* ── 08 · pip — press, speak, hear it back ─────────────────────────── */
    pip: {
      dur: 9750,
      SAID: "A switch doesn't make electricity — it just opens the loop, so the current can't get round.",
      reset: function (s) {
        s.querySelector("[data-p-dock]").classList.remove("live");
        s.querySelector("[data-p-cap]").classList.remove("in");
        s.querySelector("[data-p-caps]").textContent = "";
        s.querySelector("[data-p-quest]").classList.remove("done");
        s.querySelector("[data-p-qn]").textContent = "2 of 3";
        s.querySelector("[data-p-qbar]").style.width = "66%";
        s.querySelector("[data-p-orb]").classList.remove("pop");
      },
      run: function (s, done) {
        var dock = s.querySelector("[data-p-dock]");
        var caps = s.querySelector("[data-p-caps]");
        press(s.querySelector("[data-p-btn]"), 500, function () {
          dock.classList.add("live");
          s.querySelector("[data-p-cap]").classList.add("in");
          caps.textContent = "listening…";
          add(1700, function () {
            dock.classList.remove("live");
            caps.textContent = "";
            type(caps, DK.pip.SAID, 28, function () {
              add(700, function () {
                s.querySelector("[data-p-qn]").textContent = "3 of 3 — done!";
                s.querySelector("[data-p-qbar]").style.width = "100%";
                s.querySelector("[data-p-quest]").classList.add("done");
              });
              add(1300, function () { s.querySelector("[data-p-orb]").classList.add("pop"); });
              add(3200, done);
            });
          });
        });
      },
      park: function (s) {
        s.querySelector("[data-p-dock]").classList.remove("live");
        s.querySelector("[data-p-cap]").classList.add("in");
        s.querySelector("[data-p-caps]").textContent = DK.pip.SAID;
        s.querySelector("[data-p-qn]").textContent = "3 of 3 — done!";
        s.querySelector("[data-p-qbar]").style.width = "100%";
        s.querySelector("[data-p-quest]").classList.add("done");
      }
    },

    /* ── 09 · progress — the same fortnight, read twice ──────────────────
       The grown-up brief leads, because it is the reading a parent came for:
       the sentence, the four counts, mastery per subject and where it moved,
       then the misconceptions and the one thing to do about them tonight. It
       holds long enough to actually be READ before the tab flips to the
       child's own trail of lamps. */
    prog: {
      dur: 15600,
      reset: function (s) {
        segSet(s.querySelector("[data-g-seg]"), 0);
        pane(s, "data-g-pane", "grown");
        hide(s.querySelector("[data-g-para]"));
        all(s, "[data-g-n]").forEach(function (b) { b.textContent = "0"; });
        all(s, "[data-g-bar]").forEach(function (b) { b.classList.remove("fill"); });
        all(s, "[data-g-m]").forEach(hide);
        hide(s.querySelector("[data-g-tip]"));
        all(s, "[data-g-s]").forEach(function (st) { st.classList.remove("lit"); });
        all(s, "[data-g-r]").forEach(function (r) { r.classList.remove("fill"); });
        all(s, "[data-g-b]").forEach(hide);
      },
      run: function (s, done) {
        var seg = s.querySelector("[data-g-seg]");
        /* the brief, written out */
        add(240, function () { show(s.querySelector("[data-g-para]")); });
        add(1500, function () {
          all(s, "[data-g-n]").forEach(function (b) {
            countUp(b, Number(b.getAttribute("data-g-n")), b.getAttribute("data-g-suf") || "", 54);
          });
        });
        deal(all(s, "[data-g-bar]"), 2700, 220, function (b) { b.classList.add("fill"); });
        deal(all(s, "[data-g-m]"), 4300, 320);
        add(5900, function () { show(s.querySelector("[data-g-tip]")); });
        /* then hold it — a parent reads this one, they don't glance at it */
        press([].slice.call(seg.children)[1], 10200, function () {
          segSet(seg, 1);
          pane(s, "data-g-pane", "kid");
          deal(all(s, "[data-g-s]").slice(0, 3), 260, 260, function (st) { st.classList.add("lit"); });
          deal(all(s, "[data-g-r]"), 1100, 180, function (r) { r.classList.add("fill"); });
          deal(all(s, "[data-g-b]"), 1900, 110);
          add(3600, done);
        });
      },
      park: function (s) {
        segSet(s.querySelector("[data-g-seg]"), 0);
        pane(s, "data-g-pane", "grown");
        calm(s.querySelector("[data-g-para]"));
        all(s, "[data-g-n]").forEach(function (b) {
          b.textContent = b.getAttribute("data-g-n") + (b.getAttribute("data-g-suf") || "");
        });
        all(s, "[data-g-bar]").forEach(function (b) { b.classList.add("fill"); });
        all(s, "[data-g-m]").forEach(calm);
        calm(s.querySelector("[data-g-tip]"));
        all(s, "[data-g-s]").slice(0, 3).forEach(function (st) { st.classList.add("lit"); });
        all(s, "[data-g-r]").forEach(function (r) { r.classList.add("fill"); });
        all(s, "[data-g-b]").forEach(calm);
      }
    }
  };

  /* ---- the switcher ------------------------------------------------------ */
  function clock(tab, dur) {
    var bar = tab.querySelector(".dk-run");
    if (!bar) return;
    bar.classList.remove("go");
    bar.style.removeProperty("--dk-run");
    /* reflow, or removing and re-adding in one frame is a no-op */
    void bar.offsetWidth;
    bar.style.setProperty("--dk-run", dur + "ms");
    bar.classList.add("go");
  }

  function play() {
    clearTimers();
    var f = order[idx], sc = DK[f], el = scenes[f];
    sc.reset(el);
    clock(tabs[idx], sc.dur);
    var t0 = Date.now();
    add(90, function () {
      sc.run(el, function () {
        /* Keep the pencil rule honest. Each scene's real length is the sum of a
           schedule AND however long its typed strings take, so the declared dur
           is only a seed — the first pass measures the truth and every pass
           after it runs the bar over the right span. */
        sc.dur = Date.now() - t0 + 700;
        add(700, function () {
          if (engaged) play();                      /* loop the chosen door */
          else select((idx + 1) % order.length);    /* otherwise keep touring */
        });
      });
    });
  }

  function select(i) {
    idx = i;
    var f = order[i];
    tabs.forEach(function (t, j) {
      t.setAttribute("aria-selected", j === i ? "true" : "false");
      var bar = t.querySelector(".dk-run");
      if (bar && j !== i) bar.classList.remove("go");
    });
    Object.keys(scenes).forEach(function (k) { scenes[k].classList.toggle("on", k === f); });
    Object.keys(notes).forEach(function (k) { notes[k].classList.toggle("on", k === f); });
    /* Re-park now that the scene is on: the load-time park measured a
       display:none subtree, so any thread long enough to overflow its frame
       was left pinned to the TOP and clipped its own ending. */
    if (reduced) { DK[f].park(scenes[f]); return; }
    if (visible) { play(); return; }
    /* Switched while the section is off screen (keyboard, or a scroll that
       moved it away mid-click). Leaving the scene on its reset state would
       park an EMPTY frame there until the observer next fires, so show the
       finished picture instead — the next time it comes into view it plays. */
    clearTimers();
    DK[f].park(scenes[f]);
  }

  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { engaged = true; select(i); });
    t.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1
        : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      engaged = true;
      var n = (idx + d + order.length) % order.length;
      select(n);
      tabs[n].focus();
    });
  });

  if (reduced) {
    Object.keys(DK).forEach(function (k) { if (scenes[k]) DK[k].park(scenes[k]); });
    return;
  }

  Object.keys(DK).forEach(function (k) { if (scenes[k]) DK[k].reset(scenes[k]); });

  new IntersectionObserver(function (es) {
    var vis = es[0].isIntersecting;
    if (vis && !visible) { visible = true; play(); }
    else if (!vis && visible) { visible = false; clearTimers(); }
  }, { threshold: 0.2 }).observe(stage);
})();
