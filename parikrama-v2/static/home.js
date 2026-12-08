/* Parikrama home page. Loaded in the head: it marks the page as scripted at once, then sets up the page
   when it has loaded. Everything here is an extra: without it the page still reads, every circuit is a
   link, and the trip planner still opens a WhatsApp chat (without the message filled in).

   You are always inside a picture. A fixed stage behind the page holds the banner film and one picture
   per section, and fades from one to the next as the sections scroll past. Each picture takes the colour
   of an offering: marigold, sandalwood, turmeric, then lamplight. */
(function () {
  /* The WhatsApp link the trip planner opens. `template` has {circuit}, {month} and {travellers} in it. */
  function planUrl(number, template, circuit, month, travellers) {
    var text = template.replace("{circuit}", circuit).replace("{month}", month).replace("{travellers}", travellers);
    return "https://wa.me/" + number + "?text=" + encodeURIComponent(text);
  }
  if (typeof document === "undefined") {   /* loaded by the tests in node */
    module.exports = { planUrl: planUrl };
    return;
  }
  document.documentElement.className += " js";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function rgb(h) { h = h.replace("#", ""); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  function mix(a, b, t) {
    var x = rgb(a), y = rgb(b), k, out = [];
    for (k = 0; k < 3; k++) out.push(Math.round(x[k] + (y[k] - x[k]) * t));
    return "rgb(" + out.join(",") + ")";
  }
  function lum(c) { var m = c.match(/\d+/g); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; }
  /* Run fn now, and again (at most once a frame) on scroll and resize. */
  function onScroll(fn) {
    var queued = false;
    function run() { queued = false; fn(); }
    function ask() { if (!queued) { queued = true; requestAnimationFrame(run); } }
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    fn();
  }
  /* Things rise into place once they scroll into view. */
  function rise() {
    var vh = window.innerHeight;
    [].forEach.call(document.querySelectorAll(".rise:not(.in)"), function (el) {
      if (el.getBoundingClientRect().top < vh * 0.94) el.classList.add("in");
    });
  }

  function start() {
    /* The trip planner: circuit, month, travellers. Opens WhatsApp with the three answers filled in. */
    var plan = document.getElementById("plan");
    if (plan) plan.addEventListener("submit", function (e) {
      var c = document.getElementById("pl-c"), m = document.getElementById("pl-m"), n = document.getElementById("pl-n");
      e.preventDefault();
      window.location.href = planUrl(plan.getAttribute("data-number"), plan.getAttribute("data-message"),
        c.value, m.value || plan.getAttribute("data-no-month"), n.value);
    });

    var scenes = [].slice.call(document.querySelectorAll(".scene")), shots = [].slice.call(document.querySelectorAll(".shot")),
        bodies = scenes.map(function (s) { return s.querySelector(".body"); }),
        head = document.getElementById("head"), wash = document.getElementById("wash"), flame = document.getElementById("flame"),
        cta = document.getElementById("cta"), grain = document.querySelector(".grain"), lampzone = document.querySelector(".lampzone"),
        C = ["#2a1409", "#ef8a17", "#ead8b1", "#e3a116", "#160806"],   /* the banner is left alone; then marigold, sandalwood, turmeric, lamplit dark */
        /* What is in the air in each section: its two colours, how much, and whether it falls as petals or rises as embers. */
        AIR = [{ tint: ["#ffe9c9", "#ffc27a"], level: 0.22 }, { tint: ["#ffd24a", "#f26a0c"], level: 1, petal: true },
               { tint: ["#fffaf0", "#c9ab78"], level: 0.12 }, { tint: ["#fff3b8", "#ffd24a"], level: 0.8 },
               { tint: ["#ffb347", "#ff7a1a"], level: 1, rise: true }],
        seed = 11, i, f = 0, calm = 0;
    if (scenes.length !== 5 || shots.length !== 5) { onScroll(rise); return; }
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }

    /* A marigold head seen from above: rings of petals, tone on tone. */
    function bloom(el) {
      var s = "", tones = ["#f9b043", "#e06c08", "#fcc266", "#e87f0e", "#f6a02e"], ring, n, rad, k;
      for (ring = 5; ring >= 1; ring--) {
        n = 8 + ring * 6; rad = ring * 54;
        for (k = 0; k < n; k++) s += "<ellipse rx=\"" + (rad * 0.2) + "\" ry=\"" + (rad * 0.36) + "\" cy=\"" + (-rad * 0.78) + "\" fill=\"" + tones[(ring + k) % tones.length] + "\" opacity=\"0.55\" transform=\"rotate(" + (k * 360 / n + ring * 7) + ")\"/>";
      }
      el.innerHTML = "<g>" + s + "</g>";
      return el.firstChild;
    }
    var bloom1 = bloom(document.getElementById("bloom1")), bloom2 = bloom(document.getElementById("bloom2"));

    /* The chandan tika: the swirl a fingertip leaves in the paste, from the middle out. */
    var tika = document.getElementById("tika"), swirl = document.getElementById("swirl"), kum = document.getElementById("kum"),
        promiseHead = document.querySelector("#promises .section-head");
    (function () {
      var d = "", k, t, r, a;
      for (k = 0; k <= 240; k++) { t = k / 240; r = 22 + 66 * t; a = t * Math.PI * 2 * 3.6 - 1.2; d += (k ? "L" : "M") + (Math.cos(a) * r).toFixed(1) + "," + (Math.sin(a) * r).toFixed(1); }
      swirl.setAttribute("d", d);
    })();

    /* A rangoli wheel in three rings, built from the centre out so that it draws itself in that order. */
    var rangoli = document.getElementById("rangoli");
    function ringOf(n, off, d) {
      var s = "", k;
      for (k = 0; k < n; k++) s += "<path class=\"draw\" pathLength=\"1\" transform=\"rotate(" + (k * 360 / n + off) + ")\" d=\"" + d + "\"/>";
      return s;
    }
    function dotsOf(n, off, rad, r) {
      var s = "", k, a;
      for (k = 0; k < n; k++) { a = (k * 360 / n + off) * Math.PI / 180; s += "<circle class=\"spot\" r=\"" + r + "\" cx=\"" + (rad * Math.sin(a)).toFixed(1) + "\" cy=\"" + (-rad * Math.cos(a)).toFixed(1) + "\"/>"; }
      return s;
    }
    rangoli.innerHTML =
      "<g><circle class=\"draw\" pathLength=\"1\" r=\"14\"/>" + ringOf(8, 22.5, "M0,-22 C20,-42 20,-66 0,-84 C-20,-66 -20,-42 0,-22") + "<circle class=\"draw\" pathLength=\"1\" r=\"92\"/></g>" +
      "<g>" + ringOf(8, 0, "M0,-96 C40,-124 40,-158 0,-186 C-40,-158 -40,-124 0,-96") + dotsOf(8, 22.5, 150, 4) + "<circle class=\"draw\" pathLength=\"1\" r=\"194\"/></g>" +
      "<g>" + ringOf(24, 7.5, "M0,-200 C13,-212 13,-230 0,-244 C-13,-230 -13,-212 0,-200") + dotsOf(24, 0, 226, 2.5) + "<circle class=\"draw\" pathLength=\"1\" r=\"252\"/></g>";
    var wheels = [].slice.call(rangoli.children),
        lines = [].slice.call(rangoli.querySelectorAll(".draw")), spots = [].slice.call(rangoli.querySelectorAll(".spot"));

    /* Powder grain over the whole stage: one small tile of noise, made once. */
    (function () {
      var c = document.createElement("canvas"), n = 180, x, d, v;
      c.width = c.height = n;
      x = c.getContext("2d"); d = x.createImageData(n, n);
      for (i = 0; i < n * n; i++) {
        v = rnd() < 0.06 ? (rnd() < 0.5 ? 20 : 240) : 90 + rnd() * 80;
        d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255;
      }
      x.putImageData(d, 0, 0);
      document.documentElement.style.setProperty("--grain", "url(" + c.toDataURL("image/png") + ")");
    })();

    /* What is in the air: dust, falling petals, almost nothing, gold motes, rising embers. */
    var cv = document.getElementById("dust"), ctx = cv.getContext("2d"), W = 0, H = 0, dpr = 1, bits = [], lastY = window.scrollY,
        air = AIR[0], level = 0.22;
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2); W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    for (i = 0; i < 64; i++) bits.push({ x: rnd(), y: rnd(), r: 1.2 + rnd() * 3, depth: 0.15 + rnd() * 0.6, vx: (rnd() - 0.5) * 0.3, vy: 0.1 + rnd() * 0.35, c: rnd() > 0.5 ? 0 : 1, a: rnd() * Math.PI, sp: (rnd() - 0.5) * 0.03 });
    function paint(move) {
      var dy = window.scrollY - lastY, petal = !!air.petal, up = !!air.rise; lastY = window.scrollY;
      level += (air.level - level) * (move ? 0.05 : 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      bits.forEach(function (b) {
        if (move) { b.x += (b.vx + (petal ? Math.sin(b.a * 2) * 0.35 : 0)) / W; b.y += (petal ? b.vy * 1.6 : up ? -b.vy * 2.2 : -b.vy) / H; b.a += petal ? b.sp : 0.01; }
        b.y -= dy * b.depth / H;
        if (b.y < -0.03) b.y += 1.06; if (b.y > 1.03) b.y -= 1.06;
        if (b.x < -0.03) b.x += 1.06; if (b.x > 1.03) b.x -= 1.06;
        ctx.globalAlpha = (petal ? 0.26 + b.depth * 0.3 : 0.24 + b.depth * 0.46) * level; ctx.fillStyle = air.tint[b.c];
        ctx.beginPath();
        if (petal) ctx.ellipse(b.x * W, b.y * H, b.r * 1.7, b.r * 3.6, b.a, 0, Math.PI * 2);
        else ctx.arc(b.x * W, b.y * H, b.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    window.addEventListener("resize", size);
    size();

    onScroll(function () {
      var vh = window.innerHeight, mid = vh / 2, zone = vh * 0.6, lo, fr, under, grainAmt = 0.12;
      /* Which picture we are in: 0 to 4, moving by one as each section's top crosses the middle of the screen. */
      f = 0;
      scenes.forEach(function (s, n) { if (n) f += smooth((mid - s.getBoundingClientRect().top + zone / 2) / zone); });

      shots.forEach(function (sh, n) {
        var o = n ? clamp(f - n + 1, 0, 1) : 1, r, pr, b, deep = 0;
        if (o <= 0 || f >= n + 1) { sh.style.visibility = "hidden"; return; }
        sh.style.visibility = "visible"; sh.style.opacity = o;
        r = scenes[n].getBoundingClientRect(); pr = clamp((vh - r.top) / (r.height + vh), 0, 1);
        if (!reduced) sh.style.setProperty("--zoom", n ? 1.12 - 0.12 * pr : 1 + 0.14 * clamp(window.scrollY / vh, 0, 1));
        /* The colour deepens over the picture as this section's content comes up the screen. */
        b = bodies[n] && bodies[n].getBoundingClientRect();
        if (b) deep = smooth((vh * 1.02 - b.top) / (vh * 0.5)) * (1 - 0.6 * smooth((vh * 0.5 - b.bottom) / (vh * 0.4)));
        else if (n === 4) deep = smooth((vh * 0.9 - cta.getBoundingClientRect().top) / (vh * 0.5));
        sh.style.setProperty("--deep", deep);
        if (o >= 1) grainAmt = 0.12 + 0.3 * deep;
      });

      /* Between two pictures the screen floods with colour, like pigment thrown across it. */
      lo = Math.min(Math.floor(f), 3); fr = clamp(f - lo, 0, 1);
      under = mix(C[lo], C[lo + 1], fr);
      wash.style.background = lo ? under : C[1]; wash.style.opacity = Math.sin(Math.PI * fr) * (lo ? 0.5 : 0.5 * fr);
      grain.style.setProperty("--g", Math.max(grainAmt, Math.sin(Math.PI * fr) * 0.42));

      head.style.setProperty("--head-bg", window.scrollY > 30 ? under.replace("rgb", "rgba").replace(")", ",0.72)") : "transparent");
      head.style.setProperty("--head-ink", lum(under) > 0.3 ? "#2a1208" : "#fff3e0");

      air = AIR[Math.round(f)];

      /* The tika is pressed on as the promises come up: the paste first, then the swirl, then the kumkum. */
      var pt = reduced ? 1 : clamp((vh * 0.92 - promiseHead.getBoundingClientRect().top) / (vh * 0.6), 0, 1);
      tika.style.setProperty("--on", smooth(pt * 2.2));
      swirl.style.strokeDashoffset = 1 - clamp(pt * 1.8 - 0.4, 0, 1);
      kum.style.opacity = 0.34 * clamp(pt * 4 - 2.8, 0, 1);
      kum.style.transform = "scale(" + (1.5 - 0.5 * smooth(pt * 4 - 2.8)) + ")";

      /* The flower heads turn slowly. The rangoli draws itself from the centre out, and its three rings turn against each other. */
      var rb = scenes[1].getBoundingClientRect(), po = reduced ? 0 : clamp((vh - rb.top) / (rb.height + vh), 0, 1);
      bloom1.setAttribute("transform", "rotate(" + (po * 70) + ") scale(" + (0.92 + po * 0.12) + ")");
      bloom2.setAttribute("transform", "rotate(" + (-po * 90) + ")");
      var rr = bodies[3].getBoundingClientRect(), ph = reduced ? 2 : clamp((vh * 0.95 - rr.top) / (vh * 0.75), 0, 1) * 1.1,
          pw = reduced ? 0 : clamp((vh - rr.top) / (rr.height + vh), 0, 1);
      lines.forEach(function (el, k) { el.style.strokeDashoffset = 1 - clamp(ph * 5 - k * 0.09, 0, 1); });
      spots.forEach(function (el, k) { el.style.opacity = clamp(ph * 5 - 2 - k * 0.07, 0, 1); });
      wheels.forEach(function (el, k) { el.setAttribute("transform", "rotate(" + ([70, -44, 26][k] * pw).toFixed(2) + ")"); });

      calm = smooth((vh * 1.4 - lampzone.getBoundingClientRect().bottom) / (vh * 0.7));
      rise();
      if (reduced) { paint(false); flame.style.opacity = clamp(f - 3, 0, 1) * 0.6; }
    });

    if (!reduced) (function loop(t) {
      paint(true);
      /* Lamplight over the last picture: it wavers at first, then holds steady. */
      var on = clamp(f - 3, 0, 1), amp = 1 - calm;
      flame.style.opacity = on * (0.4 + 0.15 * calm + (Math.sin(t * 0.013) * 0.14 + Math.sin(t * 0.031) * 0.09) * amp);
      requestAnimationFrame(loop);
    })(0);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
