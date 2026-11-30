/* eslint-disable */
// Vendored from the webflow-style-site kit (kit/motion.js). Globals are set by motion-init.ts.
/*
 * Webflow-style site motion. GSAP 3.13 + ScrollTrigger + SplitText, Lenis for smooth wheel scrolling.
 * Every effect is opt-in through a data-animate attribute, so markup decides what moves.
 * Blocks (named after the template that showed the pattern; the values are the ones those templates use):
 *   M0  setup, ?only=<section> isolation for the gallery, reduced motion, no-GSAP fallback
 *   M1  Lenis smooth scroll wired to ScrollTrigger              (Avande, Axiomet)
 *   M2  hero intro: masked lines rise, fades follow, nav drops  (Basalt G2)
 *   M3  hero columns breathe and rise under the cursor          (Basalt G3, Tessel G4)
 *   M4  live numbers and clocks                                 (Basalt G4, Nordlys H1-01)
 *   M5  blur-in chars, readout hairlines draw, values decode    (Nordlys H1-08)
 *   M6  logo marquee                                            (Basalt G5)
 *   M7  section headings: masked line reveal                    (Basalt G6)
 *   M8  statement: words brighten as you read                   (Basalt G7, Nordlys H1-09)
 *   M9  staggered groups, reveals, fade-ups                     (Basalt G8)
 *   M10 card spotlight follows the cursor                       (Nordlys H1-02)
 *   M11 sticky steps: scroll picks the pane                     (Basalt G10)
 *   M12 tabs with a sliding indicator                           (Lattis, Tessel G15)
 *   M13 horizontal scroll on a pinned section                   (Basalt G14, Nordlys case reel)
 *   M14 metric counters                                         (Basalt G11, Axiomet)
 *   M15 images open from a clip and drift                       (Nordlys frames)
 *   M16 testimonials autoplay with a progress line              (Basalt G12)
 *   M17 rows with a cursor-following image peek                 (Nordlys H1-04)
 *   M18 pricing term switch decodes prices                      (Nordlys H1-07)
 *   M19 FAQ accordion                                           (Basalt, Genesy)
 *   M20 CTA grid cells light around the cursor                  (Basalt G17)
 *   M21 navbar hides on scroll down, shows on scroll up         (Basalt G15)
 *   M22 magnetic buttons                                        (Basalt G16)
 *   M23 footer wordmark rises                                   (Basalt G13)
 */
(function () {
  "use strict";

  var root = document.documentElement;
  var q = function (s, el) {
    return Array.prototype.slice.call((el || document).querySelectorAll(s));
  };
  var one = function (s, el) {
    return (el || document).querySelector(s);
  };
  var show = function () {
    root.classList.remove("is-loading");
  };

  /* ---------- M0 setup ---------- */

  var only = new URLSearchParams(location.search).get("only");
  if (only) {
    root.classList.add("is-only");
    q('[data-section="' + only + '"]').forEach(function (el) {
      el.classList.add("is-shown");
    });
  }

  // a missing plugin gives a static page instead of a broken one
  if (!window.gsap || !window.ScrollTrigger || !window.SplitText) {
    show();
    return;
  }
  gsap.registerPlugin(ScrollTrigger, SplitText);

  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  var EASE = "expo.out"; // the reveal ease every template here settles on
  var STAGGER = 0.06; // 30-80 ms between siblings reads as one gesture
  var mm = gsap.matchMedia();

  /* ---------- M1 Lenis ---------- */

  if (window.Lenis && !reduce && !only) {
    var lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (t) {
      lenis.raf(t * 1000);
    });
    gsap.ticker.lagSmoothing(0);
    q('a[href^="#"]').forEach(function (a) {
      a.addEventListener("click", function (e) {
        var id = a.getAttribute("href");
        if (id.length < 2 || !one(id)) return;
        e.preventDefault();
        lenis.scrollTo(id, { offset: -72, duration: 1.4 });
      });
    });
  }

  // Wait for web fonts so SplitText measures the real lines.
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);

  function start() {
    var intro = gsap.timeline({ defaults: { ease: EASE } });

    /* ---------- M2 hero intro ---------- */

    var heroPlayed = false;
    q('[data-animate="split-hero"]').forEach(function (el) {
      SplitText.create(el, {
        type: "lines",
        mask: "lines",
        linesClass: "split-line",
        autoSplit: true,
        onSplit: function (self) {
          self.masks && self.masks.forEach((m) => m.classList.add("split-line-mask"));
          if (reduce || heroPlayed) return;
          heroPlayed = true;
          return gsap.from(self.lines, {
            yPercent: 110,
            duration: 1.2,
            ease: EASE,
            stagger: 0.1,
            delay: 0.15,
          });
        },
      });
    });
    if (!reduce) {
      intro
        .from(
          '[data-animate="hero"] [data-animate="fade"]',
          { y: 16, opacity: 0, duration: 0.9, stagger: STAGGER },
          0.45,
        )
        .from(
          '[data-animate="navbar"]',
          { y: -16, opacity: 0, duration: 0.8, clearProps: "transform" },
          "<",
        );
    }

    /* ---------- M3 hero columns ---------- */

    q('[data-animate="columns"]').forEach(columns);

    /* ---------- M4 live numbers and clocks ---------- */

    var clocks = q('[data-animate="clock"]');
    var tick = function () {
      var t = new Date().toISOString().slice(11, 19);
      clocks.forEach(function (c) {
        c.textContent = t;
      });
    };
    tick();
    gsap.to({}, { duration: 1, repeat: -1, onRepeat: tick });
    q('[data-animate="live"]').forEach(function (el) {
      var lo = +el.dataset.min,
        hi = +el.dataset.max;
      if (!reduce)
        gsap.to(
          {},
          {
            duration: 2.4,
            repeat: -1,
            onRepeat: function () {
              el.textContent = Math.round(lo + Math.random() * (hi - lo));
            },
          },
        );
    });

    /* ---------- M5 blur-in chars, readout ---------- */

    q('[data-animate="blur-chars"]').forEach(function (el) {
      // stays split after the blur-in: reverting would snap the letters back to kerned spacing
      var s = SplitText.create(el, { type: "words,chars" });
      if (reduce) return;
      gsap.from(s.chars, {
        opacity: 0,
        filter: "blur(10px)",
        y: 8,
        duration: 0.9,
        ease: "power3.out",
        stagger: 0.018,
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
      });
    });
    q('[data-animate="readout"]').forEach(function (el) {
      var cells = q(".readout__cell", el);
      if (reduce) return;
      gsap.fromTo(
        cells,
        { "--draw": 0 },
        {
          "--draw": 1,
          duration: 1,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        },
      );
      q('[data-animate="decode"]', el).forEach(function (v, i) {
        ScrollTrigger.create({
          trigger: el,
          start: "top 88%",
          once: true,
          onEnter: () => decode(v, 0.7, 0.3 + i * 0.12),
        });
      });
    });

    /* ---------- M6 marquee ---------- */

    q('[data-animate="marquee"]').forEach(function (track) {
      var group = one(".marquee__group", track);
      track.appendChild(group.cloneNode(true)); // two copies side by side, move one copy's width, loop
      if (!reduce) gsap.to(track, { xPercent: -50, duration: 28, ease: "none", repeat: -1 });
    });

    /* ---------- M7 section headings ---------- */

    q('[data-animate="split"]').forEach(function (el) {
      SplitText.create(el, {
        type: "lines",
        mask: "lines",
        autoSplit: true,
        onSplit: function (self) {
          self.masks && self.masks.forEach((m) => m.classList.add("split-line-mask"));
          if (reduce) return;
          return gsap.from(self.lines, {
            yPercent: 110,
            duration: 1.1,
            ease: EASE,
            stagger: 0.08,
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          });
        },
      });
    });

    /* ---------- M8 statement ---------- */

    q('[data-animate="words-scrub"]').forEach(function (el) {
      SplitText.create(el, {
        type: "words",
        autoSplit: true,
        onSplit: function (self) {
          if (reduce) return;
          return gsap.fromTo(
            self.words,
            { opacity: 0.16 },
            {
              opacity: 1,
              ease: "none",
              stagger: 0.1,
              scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: 0.5 },
            },
          );
        },
      });
    });

    /* ---------- M9 staggered groups, reveals, fade-ups ---------- */

    if (!reduce) {
      q('[data-animate="stagger"]').forEach(function (el) {
        gsap.from(q(":scope > :not(.crop-b)", el), {
          y: 24,
          opacity: 0,
          duration: 0.9,
          ease: EASE,
          stagger: STAGGER,
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
      });
      q('[data-animate="reveal"]').forEach(function (el) {
        gsap.from(el, {
          y: 48,
          opacity: 0,
          duration: 1.2,
          ease: EASE,
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        });
      });
      q('[data-animate="fade-up"]').forEach(function (el) {
        gsap.from(el, {
          y: 16,
          opacity: 0,
          duration: 0.9,
          ease: EASE,
          delay: 0.2,
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        });
      });
    }

    /* ---------- M10 card spotlight ---------- */

    if (fine && !reduce) {
      q('[data-hover="spot"]').forEach(function (card) {
        var icon = one(".card__icon", card);
        var rx = gsap.quickTo(icon, "x", { duration: 0.6, ease: "power3" });
        card.addEventListener("pointermove", function (e) {
          var r = card.getBoundingClientRect();
          rx(((e.clientX - r.left) / r.width - 0.5) * 14);
        });
        card.addEventListener("pointerleave", function () {
          rx(0);
        });
      });
    }

    /* ---------- M11 sticky steps ---------- */

    var steps = q('[data-animate="step"]'),
      panes = q('[data-animate="window-pane"]'),
      wtabs = q('[data-animate="window-tab"]');
    var setStep = function (i) {
      [steps, panes, wtabs].forEach(function (list) {
        list.forEach(function (el, k) {
          el.classList.toggle("is-active", k === i);
        });
      });
    };
    steps.forEach(function (s, i) {
      ScrollTrigger.create({
        trigger: s,
        start: "top 60%",
        end: "bottom 60%",
        onToggle: function (self) {
          if (self.isActive) setStep(i);
        },
      });
    });
    wtabs.forEach(function (t, i) {
      t.style.cursor = "pointer";
      t.addEventListener("click", function () {
        setStep(i);
      });
    });

    /* ---------- M12 tabs ---------- */

    q('[data-animate="tabs"]').forEach(function (box) {
      var btns = q('[role="tab"]', box),
        panels = q('[role="tabpanel"]', box),
        ink = one(".tabs__ink", box);
      var select = function (i, instant) {
        btns.forEach(function (b, k) {
          b.setAttribute("aria-selected", String(k === i));
        });
        panels.forEach(function (p, k) {
          p.classList.toggle("is-active", k === i);
        });
        var b = btns[i];
        gsap.to(ink, {
          x: b.offsetLeft - 4,
          width: b.offsetWidth,
          duration: instant ? 0 : 0.5,
          ease: "power3.out",
        });
        if (!instant && !reduce)
          gsap.from(panels[i], { y: 10, opacity: 0, duration: 0.45, ease: "power3.out" });
      };
      btns.forEach(function (b, i) {
        b.addEventListener("click", function () {
          select(i);
        });
      });
      select(0, true);
      ScrollTrigger.addEventListener("refresh", function () {
        select(
          btns.findIndex((b) => b.getAttribute("aria-selected") === "true"),
          true,
        );
      });
    });

    /* ---------- M13 horizontal scroll ---------- */

    mm.add("(min-width: 900px)", function () {
      var section = one('[data-animate="horizontal"]'),
        track = one('[data-animate="horizontal-track"]'),
        clip = one('[data-animate="horizontal-clip"]');
      if (!section || !track || !clip) return;
      var dist = function () {
        return Math.max(0, track.scrollWidth - clip.clientWidth);
      };
      gsap.to(track, {
        x: function () {
          return -dist();
        },
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: function () {
            return "+=" + dist();
          },
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: function (s) {
            gsap.set('[data-animate="horizontal-progress"]', { scaleX: s.progress });
          },
        },
      });
    });

    /* ---------- M14 counters ---------- */

    q('[data-animate="count"]').forEach(function (el) {
      var end = parseFloat(el.textContent),
        dec = +el.dataset.decimals || 0,
        o = { v: end * 0.4 };
      if (reduce) return;
      el.textContent = o.v.toFixed(dec);
      gsap.to(o, {
        v: end,
        duration: 1.8,
        ease: "expo.out",
        scrollTrigger: { trigger: el, start: "top 90%", once: true },
        onUpdate: function () {
          el.textContent = o.v.toFixed(dec);
        },
      });
    });

    /* ---------- M15 clip reveal and drift ---------- */

    if (!reduce) {
      q('[data-animate="clip-reveal"]').forEach(function (f) {
        gsap.fromTo(
          f,
          { clipPath: "inset(12% 10% 12% 10%)" },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            ease: "none",
            scrollTrigger: { trigger: f, start: "top 92%", end: "top 35%", scrub: true },
          },
        );
        var img = one("img", f);
        if (img)
          gsap.fromTo(
            img,
            { scale: 1.2, yPercent: -4 },
            {
              scale: 1,
              yPercent: 4,
              ease: "none",
              scrollTrigger: { trigger: f, start: "top bottom", end: "bottom top", scrub: true },
            },
          );
      });
    }

    /* ---------- M16 testimonials ---------- */

    q('[data-animate="testimonials"]').forEach(function (box) {
      var tabs = q('[role="tab"]', box),
        panels = q(".qpanel", box),
        bars = q(".qtab__bar", box),
        timer;
      var go = function (i) {
        tabs.forEach(function (t, k) {
          t.setAttribute("aria-selected", String(k === i));
        });
        panels.forEach(function (p, k) {
          p.classList.toggle("is-active", k === i);
        });
        gsap.set(bars, { scaleX: 0 });
        timer && timer.kill();
        if (reduce) return gsap.set(bars[i], { scaleX: 1 });
        gsap.from(panels[i].children, {
          y: 16,
          opacity: 0,
          filter: "blur(4px)",
          duration: 0.6,
          ease: "power3.out",
          stagger: STAGGER,
        });
        timer = gsap.to(bars[i], {
          scaleX: 1,
          duration: 7,
          ease: "none",
          onComplete: function () {
            go((i + 1) % tabs.length);
          },
        });
      };
      tabs.forEach(function (t, i) {
        t.addEventListener("click", function () {
          go(i);
        });
      });
      ScrollTrigger.create({ trigger: box, start: "top 80%", once: true, onEnter: () => go(0) });
    });

    /* ---------- M17 rows with an image peek ---------- */

    var peek = one(".peek");
    if (peek && fine && !reduce) {
      var pimg = one("img", peek);
      var px = gsap.quickTo(peek, "x", { duration: 0.6, ease: "power3" }),
        py = gsap.quickTo(peek, "y", { duration: 0.6, ease: "power3" }),
        first = true;
      q('[data-animate="peek-rows"]').forEach(function (list) {
        q("[data-peek]", list).forEach(function (row) {
          row.addEventListener("pointerenter", function () {
            pimg.src = row.dataset.peek;
            gsap.to(peek, { opacity: 1, scale: 1, duration: 0.4, ease: "power3.out" });
          });
        });
        list.addEventListener("pointermove", function (e) {
          var x = e.clientX + 24,
            y = e.clientY - peek.offsetHeight / 2;
          if (first) {
            gsap.set(peek, { x: x, y: y }); // first move: start under the cursor
            first = false;
          }
          px(x);
          py(y);
        });
        list.addEventListener("pointerleave", function () {
          first = true;
          gsap.to(peek, { opacity: 0, scale: 0.85, duration: 0.3, ease: "power2.out" });
        });
      });
    }

    /* ---------- M18 pricing term ---------- */

    q('[data-animate="term"]').forEach(function (group) {
      var btns = q("button", group);
      btns.forEach(function (b) {
        b.addEventListener("click", function () {
          btns.forEach(function (x) {
            x.setAttribute("aria-pressed", String(x === b));
          });
          q("[data-" + b.dataset.term + "]").forEach(function (p, i) {
            p.dataset.final = p.dataset[b.dataset.term];
            decode(p, 0.5, i * 0.06);
          });
        });
      });
    });

    /* ---------- M19 FAQ ---------- */

    q('[data-animate="faq"] .faq__item').forEach(function (item) {
      one(".faq__q", item).addEventListener("click", function () {
        var open = item.classList.toggle("is-open");
        this.setAttribute("aria-expanded", String(open));
      });
    });

    /* ---------- M20 CTA grid ---------- */

    q('[data-animate="cta-grid"]').forEach(ctaGrid);

    /* ---------- M21 navbar ---------- */

    var nav = one('[data-animate="navbar"]');
    if (nav && !only)
      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: function (s) {
          nav.classList.toggle("is-scrolled", s.scroll() > 40);
          nav.classList.toggle("is-hidden", s.direction === 1 && s.scroll() > 400);
        },
      });

    /* ---------- M22 magnetic buttons ---------- */

    if (fine && !reduce) {
      q('[data-animate="magnetic"]').forEach(function (el) {
        var mx = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" }),
          my = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
        el.addEventListener("pointermove", function (e) {
          var r = el.getBoundingClientRect();
          mx((e.clientX - r.left - r.width / 2) * 0.2);
          my((e.clientY - r.top - r.height / 2) * 0.3);
        });
        el.addEventListener("pointerleave", function () {
          mx(0);
          my(0);
        });
      });
    }

    /* ---------- M23 footer wordmark ---------- */

    q('[data-animate="wordmark"]').forEach(function (el) {
      if (!reduce)
        gsap.from(el, {
          yPercent: 40,
          opacity: 0,
          duration: 1.2,
          ease: EASE,
          scrollTrigger: { trigger: el, start: "top 98%", once: true },
        });
    });

    show();
    ScrollTrigger.refresh();
  }

  /* ---------- helpers ---------- */

  // Scramble a value through random digits, then settle on its final text.
  function decode(el, dur, delay) {
    var final = el.dataset.final || el.textContent,
      o = { p: 0 };
    el.dataset.final = final;
    if (reduce) return (el.textContent = final);
    gsap.to(o, {
      p: 1,
      duration: dur,
      delay: delay || 0,
      ease: "none",
      onUpdate: function () {
        var n = Math.floor(o.p * final.length);
        el.textContent =
          final.slice(0, n) +
          final.slice(n).replace(/[0-9]/g, function () {
            return String((Math.random() * 10) | 0);
          });
      },
      onComplete: function () {
        el.textContent = final;
      },
    });
  }

  // M3: a skyline of isometric columns along the hero's bottom edge.
  // They breathe on a sine wave and rise within a radius of the cursor; on touch the "cursor" wanders by itself.
  function columns(host) {
    var NS = "http://www.w3.org/2000/svg",
      W = 1440,
      H = 760,
      N = 36,
      cw = W / N;
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("preserveAspectRatio", "xMidYMax slice");
    var cols = [];
    for (var i = 0; i < N; i++) {
      var h = 90 + ((Math.sin(i * 1.7) + 1) * 0.5 + (Math.sin(i * 0.43) + 1) * 0.5) * 140;
      var g = document.createElementNS(NS, "g");
      var x = i * cw;
      g.innerHTML =
        '<rect x="' +
        (x + 2) +
        '" y="' +
        (H - h) +
        '" width="' +
        (cw - 4) +
        '" height="' +
        (h + 40) +
        '" fill="var(--surface)" stroke="var(--line)"/>' +
        '<rect x="' +
        (x + 2) +
        '" y="' +
        (H - h) +
        '" width="' +
        (cw - 4) +
        '" height="6" fill="var(--line-strong)" data-cap/>';
      svg.appendChild(g);
      cols.push({
        el: g,
        cap: g.querySelector("[data-cap]"),
        cx: x + cw / 2,
        seed: i * 0.37,
        set: gsap.quickSetter(g, "y", "px"),
      });
    }
    host.appendChild(svg);

    var hero = host.parentElement,
      target = { x: -9999 },
      cur = { x: -9999 },
      lift = { v: reduce ? 0 : 160 };
    if (!reduce) gsap.to(lift, { v: 0, duration: 2.2, ease: "expo.out" });
    var toSvg = function (cx) {
      var r = svg.getBoundingClientRect(),
        s = Math.max(r.width / W, r.height / H);
      return (cx - r.left - (r.width - W * s) / 2) / s;
    };
    if (fine) {
      hero.addEventListener("pointermove", function (e) {
        target.x = toSvg(e.clientX);
      });
      hero.addEventListener("pointerleave", function () {
        target.x = -9999;
      });
    }
    var visible = true;
    ScrollTrigger.create({
      trigger: hero,
      start: "top bottom",
      end: "bottom top",
      onToggle: (s) => (visible = s.isActive),
    });
    var R = 180;
    gsap.ticker.add(function (time) {
      if (!visible) return;
      if (!fine && !reduce) target.x = W / 2 + Math.sin(time * 0.35) * W * 0.4;
      cur.x += (target.x - cur.x) * 0.08;
      if (target.x < -9000) cur.x = -9999;
      for (var i = 0; i < cols.length; i++) {
        var c = cols[i],
          d = Math.abs(c.cx - cur.x),
          k = d < R ? Math.cos((d / R) * Math.PI * 0.5) : 0,
          breath = reduce ? 0 : Math.sin(time * 0.9 + c.seed) * 6;
        c.set(lift.v + breath - k * 70);
        c.cap.setAttribute("fill", k > 0.35 ? "var(--accent)" : "var(--line-strong)");
      }
    });
  }

  // M20: a field of cells behind the CTA; cells near the cursor light up and cool down, a wave runs on entry.
  function ctaGrid(section) {
    var grid = one(".cta__grid", section);
    var fill = function () {
      var cols = Math.ceil(section.offsetWidth / 64),
        rows = Math.ceil(section.offsetHeight / 64);
      grid.innerHTML = new Array(cols * rows + 1).join("<i></i>");
      return { cols: cols, cells: q("i", grid) };
    };
    var f = fill();
    window.addEventListener("resize", function () {
      f = fill();
    });
    if (reduce) return;
    ScrollTrigger.create({
      trigger: section,
      start: "top 70%",
      once: true,
      onEnter: function () {
        gsap.fromTo(
          f.cells,
          { opacity: 0.22 },
          {
            opacity: 0,
            duration: 0.9,
            ease: "power2.out",
            stagger: { grid: "auto", from: "center", amount: 0.9 },
          },
        );
      },
    });
    if (!fine) return;
    var last = -1;
    section.addEventListener("pointermove", function (e) {
      var r = section.getBoundingClientRect(),
        c = Math.floor((e.clientX - r.left) / 64),
        rr = Math.floor((e.clientY - r.top) / 64),
        idx = rr * f.cols + c;
      if (idx === last || !f.cells[idx]) return;
      last = idx;
      gsap.fromTo(
        f.cells[idx],
        { opacity: 0.28 },
        { opacity: 0, duration: 1.4, ease: "power2.out", overwrite: true },
      );
    });
  }
})();
