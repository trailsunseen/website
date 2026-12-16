/* The story scenes. Each .tell is a full-screen scene, drawn by hand on a canvas, that stays put and moves on while the
   lines scroll over it. A canvas.mini is the same scene, small, held at one moment (data-at).
   While one scene draws: `t` is which line the reader is on (0 is the title, 1 the first line, with fractions between),
   `n` is the story's last line, `s` is seconds. Without this script the lines simply read down a dark page. */
(function () {
  var root = document.documentElement, cvs = [].slice.call(document.querySelectorAll("canvas[data-scene]"));
  if (!cvs.length || !cvs[0].getContext) return;
  if (!/\bjs\b/.test(root.className)) root.className += " js";
  var ctx, n, W, H, U, X, big, t = 0, seed, glows = {}, TAU = Math.PI * 2, still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function rnd() { seed = (seed * 16807) % 2147483647; return (seed & 0xfffffff) / 0x10000000; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function ease(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function rgb(a, b, k) { return "rgb(" + a.map(function (v, i) { return Math.round(mix(v, b[i], k)); }).join(",") + ")"; }
  function many(count, make) { var out = [], i; for (i = 0; i < count; i++) out.push(make(i)); return out; }
  /* A soft round light, drawn once per colour and then stamped. */
  function glow(x, y, r, color, a) {
    var g = glows[color], c, k;
    if (a <= 0.004 || r <= 0) return;
    if (!g) {
      g = glows[color] = document.createElement("canvas"); g.width = g.height = 128; c = g.getContext("2d");
      k = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      k.addColorStop(0, "rgba(" + color + ",1)"); k.addColorStop(0.25, "rgba(" + color + ",.45)"); k.addColorStop(1, "rgba(" + color + ",0)");
      c.fillStyle = k; c.fillRect(0, 0, 128, 128);
    }
    ctx.globalAlpha = Math.min(1, a); ctx.drawImage(g, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1;
  }
  function light(on) { ctx.globalCompositeOperation = on ? "lighter" : "source-over"; }
  function sky(stops) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    stops.forEach(function (c, i) { g.addColorStop(i / (stops.length - 1), c); });
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function flicker(s, k) { return 0.86 + 0.09 * Math.sin(s * 7 + k * 3.1) + 0.05 * Math.sin(s * 13.7 + k); }
  function flame(x, y, h, s, k) {
    var sway = Math.sin(s * 3.1 + k) * h * 0.05;
    light(true); glow(x, y - h * 0.35, h * 2.6, "255,120,30", 0.3 * flicker(s, k)); glow(x, y - h * 0.4, h * 0.9, "255,190,90", 0.75 * flicker(s, k + 4)); light(false);
    [["#ff8a1f", 1, 1], ["#ffd37a", 0.58, 0.68], ["#fff6dc", 0.26, 0.36]].forEach(function (c) {
      var w = h * 0.2 * c[1], top = y - h * c[2] * flicker(s, k + c[1]);
      ctx.fillStyle = c[0]; ctx.beginPath(); ctx.moveTo(x, y + h * 0.04);
      ctx.bezierCurveTo(x - w * 1.5, y - h * 0.05, x - w, y - h * 0.4 * c[2], x + sway, top);
      ctx.bezierCurveTo(x + w, y - h * 0.4 * c[2], x + w * 1.5, y - h * 0.05, x, y + h * 0.04); ctx.fill();
    });
  }
  function stars(list, a, s) {
    light(true);
    list.forEach(function (q, i) { glow(q.x * W, q.y * H * 0.75, 1.5 + q.r * 4, "255,236,208", a * (0.35 + 0.5 * q.r) * (0.7 + 0.3 * Math.sin(s * (0.5 + q.r) + i))); });
    light(false);
  }
  /* Water: short strokes of light, wider towards the reader. */
  function water(list, y0, s, color, a) {
    ctx.lineCap = "round"; ctx.strokeStyle = color;
    list.forEach(function (q) {
      var d = q.y * q.y, y = y0 + (H - y0) * d, w = (14 + 90 * d) * (0.4 + q.r) * U;
      ctx.globalAlpha = a * (0.25 + 0.75 * Math.abs(Math.sin(s * 0.5 * (0.5 + q.r) + q.x * 40))); ctx.lineWidth = 0.7 + 1.6 * d;
      ctx.beginPath(); ctx.moveTo(q.x * W * 1.1 - w / 2 + Math.sin(s * 0.3 + q.r * 9) * 8, y); ctx.lineTo(q.x * W * 1.1 + w / 2, y); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
  function spot() { return { x: rnd(), y: rnd(), r: rnd() }; }

  var make = {
    /* One flame. Then the fires along the water that are lit from it. */
    fire: function () {
      var st = many(70, spot), wt = many(120, spot), em = many(60, spot), fires = Math.round(clamp(W / 62, 7, 24)), others = many(fires, function (i) { return { x: (i + 0.5 + (rnd() - 0.5) * 0.7) / fires, h: 0.4 + rnd() * 0.6, o: rnd() }; });
      return function (s) {
        var y0 = H * 0.74, lit = ease(3.6, n - 0.4, t), h = mix(0.15, 0.2, ease(0, 2, t)) * H * (1 - 0.25 * lit), x = X;
        sky(["#070406", "#120808", "#2a100a", "#0a0505"]); stars(st, 0.5 * ease(n - 1, n, t) + 0.15, s);
        light(true); glow(x, y0 - h * 0.4, H * 0.62, "255,96,20", 0.22 + 0.12 * ease(1, 3, t) + 0.08 * Math.sin(s * 5) * 0.4); light(false);
        ctx.fillStyle = "#0a0405"; ctx.fillRect(0, y0, W, H - y0);
        others.forEach(function (q, i) {
          var a = ease(q.o * 0.75, q.o * 0.75 + 0.25, lit), px = q.x * W, hh = H * 0.045 * q.h;
          if (!a || Math.abs(px - x) < W * 0.05) return;
          ctx.globalAlpha = a; flame(px, y0 - 2, hh * a, s, i * 5); ctx.globalAlpha = 1;
          light(true); glow(px, y0 + hh * 1.6, hh * 3, "255,110,30", 0.22 * a * flicker(s, i)); light(false);
        });
        light(true);
        wt.forEach(function (q, i) {
          var d = q.y, spread = W * (0.03 + 0.12 * d + 0.4 * lit * q.r), px = x + (q.x - 0.5) * 2 * spread;
          ctx.strokeStyle = "rgba(255,140,50,1)"; ctx.globalAlpha = (0.42 - 0.34 * d) * (0.4 + 0.6 * Math.abs(Math.sin(s * 1.3 + i))); ctx.lineWidth = 1 + 2 * d;
          ctx.beginPath(); ctx.moveTo(px - 16 - 26 * d, y0 + 4 + (H - y0) * d); ctx.lineTo(px + 16 + 26 * d, y0 + 4 + (H - y0) * d); ctx.stroke();
        });
        ctx.globalAlpha = 1;
        em.forEach(function (q, i) { var k = (q.y + s * (0.03 + q.r * 0.05)) % 1; glow(x + (q.x - 0.5) * W * 0.36 * k + Math.sin(s + i) * 10, y0 - h * 0.5 - k * H * 0.6, 2 + q.r * 4, "255,150,60", (1 - k) * 0.9); });
        light(false); flame(x, y0, h, s, 0);
      };
    },

    /* A brick wall. Line by line the bricks fall, and a lamp is burning behind them. */
    wall: function () {
      var bw = Math.max(44, Math.min(112, W / 13)), bh = bw * 0.4, cx = X, cy = H * 0.7, bricks = [], r, c, x, y;
      for (r = -1; r * bh < H + bh; r++) for (c = -1; c * bw < W + bw; c++) {
        x = c * bw + (r % 2 ? bw / 2 : 0); y = r * bh;
        bricks.push({ x: x, y: y, v: rnd(), d: Math.hypot((x + bw / 2 - cx) / (Math.min(W * 0.46, H * 0.42)), (y + bh / 2 - cy) / (H * 0.34)) + rnd() * 0.22, spin: rnd() - 0.5 });
      }
      function shrine(x, y, h, a, s, k) {
        var w = h * 0.5;
        if (a <= 0) return;
        ctx.globalAlpha = a; light(true); glow(x, y - h * 0.2, h * 1.1, "255,140,50", 0.42 * a * flicker(s, k)); light(false); ctx.globalAlpha = a;
        var g = ctx.createLinearGradient(0, y - h, 0, y); g.addColorStop(0, "#5a2f1c"); g.addColorStop(1, "#a8602f"); ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(x - w * 0.42, y - h * 0.42); ctx.bezierCurveTo(x - w * 0.42, y - h * 0.7, x - w * 0.16, y - h * 0.82, x - w * 0.09, y - h * 0.93);
        ctx.lineTo(x + w * 0.09, y - h * 0.93); ctx.bezierCurveTo(x + w * 0.16, y - h * 0.82, x + w * 0.42, y - h * 0.7, x + w * 0.42, y - h * 0.42); ctx.fill();
        ctx.strokeStyle = "rgba(40,16,8,.45)"; ctx.lineWidth = Math.max(1, h * 0.006);
        [-0.24, -0.08, 0.08, 0.24].forEach(function (o) { ctx.beginPath(); ctx.moveTo(x + w * o, y - h * 0.42); ctx.quadraticCurveTo(x + w * o, y - h * 0.72, x + w * o * 0.25, y - h * 0.92); ctx.stroke(); });
        ctx.fillStyle = "#c47a3c"; ctx.fillRect(x - w * 0.13, y - h * 0.955, w * 0.26, h * 0.03); ctx.beginPath(); ctx.arc(x, y - h * 0.975, h * 0.022, 0, TAU); ctx.fill();
        ctx.fillRect(x - w * 0.5, y - h * 0.45, w, h * 0.045); ctx.fillStyle = "#8a4c27"; ctx.fillRect(x - w * 0.44, y - h * 0.405, w * 0.88, h * 0.405);
        ctx.fillStyle = "#c47a3c"; ctx.fillRect(x - w * 0.55, y - h * 0.03, w * 1.1, h * 0.05);
        ctx.fillStyle = "#1c0a05"; ctx.beginPath(); ctx.moveTo(x - w * 0.2, y - h * 0.03); ctx.lineTo(x - w * 0.2, y - h * 0.22); ctx.quadraticCurveTo(x - w * 0.18, y - h * 0.32, x, y - h * 0.35); ctx.quadraticCurveTo(x + w * 0.18, y - h * 0.32, x + w * 0.2, y - h * 0.22); ctx.lineTo(x + w * 0.2, y - h * 0.03); ctx.fill();
        flame(x, y - h * 0.045, h * 0.13, s, k); ctx.globalAlpha = 1;
      }
      return function (s) {
        var open = 0.16 + 0.12 * ease(0, 0.8, t) + 0.3 * ease(0.6, 2, t) + 0.48 * ease(3.6, 6, t), side = ease(5.4, 7, t), h = Math.min(H * 0.42, W * 0.8);
        open *= 1.18;
        sky(["#0d0504", "#1b0a06", "#2a0f07"]);
        shrine(cx - Math.min(W * 0.3, h), cy + h * 0.3, h * 0.46, side, s, 3); shrine(cx + Math.min(W * 0.31, h * 0.9), cy + h * 0.33, h * 0.4, side, s, 7);
        shrine(cx, cy + h * 0.42, h, 1, s, 0);
        bricks.forEach(function (b) {
          var k = (open + side * 0.5 - b.d) * 4.5, near = clamp(1.25 - b.d * 0.62, 0.1, 1) * (0.35 + 0.65 * Math.min(1, open * 2.2)), v = b.v * 0.35;
          if (k >= 1) return;
          k = clamp(k, 0, 1); ctx.save(); ctx.globalAlpha = 1 - k * k; ctx.translate(b.x + bw / 2, b.y + bh / 2 + k * k * H * 0.3); ctx.rotate(b.spin * k * 1.6);
          ctx.fillStyle = rgb([40, 19, 13], [204, 104, 56], clamp(near * (0.55 + v) * flicker(s, 1), 0, 1)); ctx.fillRect(-bw / 2 + 1.5, -bh / 2 + 1.5, bw - 3, bh - 3);
          ctx.fillStyle = "rgba(255,190,130," + 0.07 * near + ")"; ctx.fillRect(-bw / 2 + 1.5, -bh / 2 + 1.5, bw - 3, 2); ctx.restore();
        });
      };
    },

    /* Four lights round a pillar. From the front you can count three. Rise above it, and there is the fourth. */
    four: function () {
      var st = many(60, spot), grain = many(90, spot);
      return function (s) {
        var up = ease(1.5, 3.6, t), e = mix(0.1, 1.36, up), R = Math.min(W * 0.3, H * 0.2), rp = R * 0.6, cx = X, cy = mix(H * 0.6, H * 0.66, up),
            turn = ease(4, n, t) * 0.9 + (still ? 0 : s * 0.03 * up), se = Math.sin(e), ce = Math.cos(e), lamps, buried = ease(5.4, 6, t) * (1 - ease(6.4, 7, t)), g;
        sky(["#0b0a10", "#17121a", "#2b1a16", "#120a08"]); stars(st, 0.4, s);
        lamps = [0, 1, 2, 3].map(function (k) { var a = k * Math.PI / 2 + turn; return { k: k, x: cx + Math.sin(a) * R, z: Math.cos(a), y: cy + Math.cos(a) * R * se }; });
        function lamp(q) { var dim = 1 - 0.85 * buried; light(true); glow(q.x, q.y, R * 0.62, "255,160,60", 0.5 * dim * flicker(s, q.k)); light(false); flame(q.x, q.y + R * 0.1, R * 0.3 * (0.6 + 0.4 * dim), s, q.k * 3); }
        lamps.filter(function (q) { return q.z < -0.01; }).forEach(function (q) { if (up > 0.02 || Math.abs(q.x - cx) > rp) { ctx.globalAlpha = 1; lamp(q); } });
        /* the shaft, then its round top */
        g = ctx.createLinearGradient(cx - rp, 0, cx + rp, 0); g.addColorStop(0, "#3a261c"); g.addColorStop(0.45, "#b98a5e"); g.addColorStop(0.6, "#a5774f"); g.addColorStop(1, "#2c1a13");
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy - R * 0.42 * ce, rp, rp * se, 0, Math.PI, 0); ctx.lineTo(cx + rp * 0.94, cy + H * 0.6 * ce); ctx.lineTo(cx - rp * 0.94, cy + H * 0.6 * ce); ctx.fill();
        ctx.fillStyle = "#c79a6c"; ctx.beginPath(); ctx.ellipse(cx, cy - R * 0.42 * ce, rp, Math.max(1, rp * se), 0, 0, TAU); ctx.fill();
        /* the wheel, with its twenty-four spokes */
        ctx.save(); ctx.translate(cx, cy - R * 0.42 * ce); ctx.scale(1, Math.max(0.01, se)); ctx.rotate(turn * 0.6); ctx.strokeStyle = "rgba(70,34,18,.85)"; ctx.lineCap = "round";
        var w = ease(3.2, 5, t), i; ctx.lineWidth = rp * 0.03; ctx.beginPath(); ctx.arc(0, 0, rp * 0.84, -Math.PI / 2, -Math.PI / 2 + TAU * w); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, rp * 0.14, 0, TAU * w); ctx.stroke(); ctx.lineWidth = rp * 0.018;
        for (i = 0; i < 24; i++) { var a = i * TAU / 24, k = clamp(w * 24 - i * 0.9, 0, 1); if (k) { ctx.beginPath(); ctx.moveTo(Math.cos(a) * rp * 0.16, Math.sin(a) * rp * 0.16); ctx.lineTo(Math.cos(a) * rp * mix(0.16, 0.82, k), Math.sin(a) * rp * mix(0.16, 0.82, k)); ctx.stroke(); } }
        ctx.restore();
        lamps.filter(function (q) { return q.z >= -0.01; }).forEach(lamp);
        /* earth over it, and off it again */
        if (buried > 0) { ctx.fillStyle = "rgba(26,14,9," + 0.82 * buried + ")"; ctx.fillRect(0, H * 0.36, W, H); grain.forEach(function (q) { ctx.fillStyle = "rgba(150,104,70," + 0.4 * buried * q.r + ")"; ctx.fillRect(q.x * W, H * (0.36 + q.y * 0.64), 2 + q.r * 4, 1 + q.r * 2); }); }
      };
    },

    /* Four drops of light. Three go elsewhere. One falls here, and the river carries it. */
    drops: function () {
      var st = many(150, spot), wt = many(150, spot), lamps = many(90, spot);
      var to = [[-0.12, 0.5, 1], [1.12, 0.44, 1.25], [0.86, 0.66, 1.5], [0.5, 0.8, 0.7]];
      return function (s) {
        var y0 = H * 0.68, fight = ease(1.4, 2.6, t) * (1 - ease(3.2, 3.8, t)), fall = t < 1.5 ? ease(0.25, 1.1, t) : 1, gold = t < 1.5 ? ease(0.95, 1.4, t) : mix(1 - ease(1.5, 2, t) * 0.8, 1, ease(3.4, 4.2, t)), crowd = ease(4.6, n, t), i;
        sky(["#05060f", "#0c1024", "#1d1630", "#0a0a16"]); stars(st, 0.95, s);
        light(true); glow(X, y0, H * 0.5, "255,170,70", 0.16 * gold + 0.2 * crowd);
        /* the churning: two streams of light turning about each other, high up */
        if (fight > 0 || (t > 1.2 && t < 3.6)) { var c = Math.max(fight, ease(1.2, 2, t) * (1 - ease(3, 3.6, t)));
          for (i = 0; i < 80; i++) { var a = i * 0.13 + s * 0.9, rr = U * (30 + i * 3.1); glow(X + Math.cos(a + (i % 2) * Math.PI) * rr * 1.5, H * 0.22 + Math.sin(a + (i % 2) * Math.PI) * rr * 0.42, 5 + i * 0.09, i % 2 ? "255,200,110" : "150,130,255", 0.5 * c * (1 - i / 90)); } }
        /* the drops fall twice: once at the start, and again when the story reaches them */
        to.forEach(function (d, k) {
          var f = t > 3 ? ease(3.05 + k * 0.1, 3.75 + k * 0.12, t) : fall * (k === 3 ? 1 : ease(0.2, 1, fall)), j, x, y;
          if (f <= 0 || f >= 1) return;
          for (j = 0; j < 26; j++) { var g = Math.max(0, f - j * 0.013); x = mix(0.5, d[0], Math.pow(g, d[2])) * W + (X - W / 2) * (k === 3 ? 1 : 0); y = mix(-0.04, d[1], g * g) * H; glow(x, y, (j ? 11 - j * 0.35 : 20) * U, j ? "255,180,80" : "255,236,190", j ? 0.5 * (1 - j / 26) : 1); }
        });
        light(false);
        var g = ctx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, "#141530"); g.addColorStop(1, "#06070f"); ctx.fillStyle = g; ctx.fillRect(0, y0, W, H - y0);
        water(wt, y0, s, "#9fb0e8", 0.3); light(true);
        for (i = 0; i < 7; i++) { var q = ((s * 0.09 + i / 7) % 1), r = q * W * 0.62; ctx.strokeStyle = "rgb(255,196,104)"; ctx.globalAlpha = gold * 0.55 * (1 - q); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(X, H * 0.8, r, r * 0.17, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1;
        glow(X, H * 0.8, 120 * U, "255,205,120", 0.6 * gold);
        lamps.forEach(function (q, k) { var a = ease(q.r * 0.7, q.r * 0.7 + 0.3, crowd), d = q.y * q.y, x = ((q.x + s * 0.004 * (0.4 + d)) % 1) * W * 1.06 - W * 0.03, y = y0 + 6 + (H - y0) * d * 0.96 + Math.sin(s + k) * 2; glow(x, y, (10 + 34 * d) * U, "255,150,50", 0.6 * a * flicker(s, k)); glow(x, y, (3 + 9 * d) * U, "255,235,190", a); });
        light(false);
      };
    },

    /* Seen from above: a green river, then a pale one, then one golden river to the sea. */
    rivers: function () {
      var L = many(84, function (i) { return { o: (i % 42) / 41 - 0.5 + (rnd() - 0.5) * 0.02, side: i < 42 ? -1 : 1, v: 0.6 + rnd() * 0.8, len: 60 + rnd() * 160, gap: 30 + rnd() * 110, w: 0.8 + rnd() * 2.2, j: rnd() }; }), hills = [], j, i;
      /* The mountains, as a map-maker would draw them: lines that lift into ridges on either side of the valley. */
      for (j = 0; j < 30; j++) { var p1 = rnd() * 6, p2 = rnd() * 6, line = []; for (i = 0; i <= 90; i++) { var u = i / 90 * 2 - 1, far = Math.pow(Math.abs(u - (X / W * 2 - 1)), 1.25); line.push((Math.sin(u * 9 + p1 * 0.4 + j * 0.25) * 0.5 + Math.sin(u * 21 + p2 + j * 0.2) * 0.28 + Math.sin(u * 43 + p1 * 2) * 0.1 + 0.75) * far); } hills.push(line); }
      return function (s) {
        var begin = 1 - ease(0.35, 0.95, t), mx = X, my = H * 0.6, left = ease(0.6, 2, t), right = ease(3, 4, t), one = ease(4.2, 5.2, t), gold = Math.max(begin, ease(n - 1.2, n, t)), zoom = 1 + 0.1 * ease(4, 6, t);
        sky([rgb([13, 22, 24], [30, 20, 12], gold), rgb([17, 27, 27], [38, 24, 13], gold), rgb([9, 14, 15], [22, 13, 8], gold)]);
        ctx.save(); ctx.translate(mx, my); ctx.scale(zoom, zoom); ctx.translate(-mx, -my);
        left = Math.max(left, begin); right = Math.max(right, begin); one = Math.max(one, begin); ctx.lineWidth = 1.1;
        hills.forEach(function (line, k) { ctx.strokeStyle = rgb([96, 140, 136], [196, 140, 84], gold); ctx.globalAlpha = 0.2 + 0.3 * (1 - k / 30); ctx.beginPath(); line.forEach(function (v, i) { ctx[i ? "lineTo" : "moveTo"](i / 90 * W, H * (0.14 + k / 30 * 0.95) - v * H * 0.17); }); ctx.stroke(); });
        ctx.globalAlpha = 1;
        ctx.lineCap = "butt";
        /* The colours: each river its own, turning to the one river's colour as it nears the meeting. */
        var tone = [], low = Math.max(gold, 0.16 * one);
        [[64, 176, 160], [214, 190, 150]].forEach(function (c, i) { var g = ctx.createLinearGradient(0, my * 0.35, 0, my); g.addColorStop(0, rgb(c, [255, 196, 100], gold * 0.3)); g.addColorStop(1, tone[2 + i] = rgb(c, [255, 196, 100], low)); tone[i] = g; });
        function run(q, k) {
          var wide = Math.min(W * 0.2, 150), on = k ? one : q.side < 0 ? left : right, o = q.o * wide;
          if (on <= 0) return;
          ctx.beginPath();
          if (!k) { var sx = mx + q.side * W * 0.62 + o * 0.7; ctx.moveTo(sx, -20); ctx.bezierCurveTo(mx + q.side * W * 0.42 + o, H * 0.2, mx + q.side * wide * 0.5 + o * 0.95, H * 0.3, mx + q.side * wide * 0.5 + o * 0.95, my); }
          else { var b = mx + q.side * wide * 0.5 + o * 0.95; ctx.moveTo(b, my); ctx.bezierCurveTo(b, my + H * 0.12, mx + (b - mx) * 1.25 + W * 0.05, my + H * 0.24, mx + (b - mx) * 1.8 - W * 0.03, H + 30); }
          ctx.strokeStyle = tone[(k ? 2 : 0) + (q.side < 0 ? 0 : 1)]; ctx.lineWidth = q.w * (1 + gold * 0.4);
          var full = k ? H * 0.5 : Math.hypot(W * 0.6, my) * 1.12; ctx.globalAlpha = (0.4 + 0.5 * q.j) * on;
          if (on < 1) { ctx.setLineDash([full * on, full * 2]); ctx.lineDashOffset = 0; } else { ctx.setLineDash([q.len, q.gap]); ctx.lineDashOffset = -s * 46 * q.v - q.j * 400; }
          ctx.stroke(); ctx.globalAlpha = 0.16 * on; ctx.setLineDash([]); if (on >= 1) ctx.stroke();
        }
        L.forEach(function (q) { run(q, 0); }); glow(mx, my, H * 0.34, "14,22,23", 1 - one); L.forEach(function (q) { run(q, 1); });
        ctx.setLineDash([]); ctx.globalAlpha = 1; light(true); glow(mx, my, H * 0.3, "255,200,120", 0.22 * one + 0.2 * gold); light(false);
        /* Each river's name beside it, so it is clear what this is. Between the rivers on a wide screen, outside them on a phone. */
        if (big) {
          var wide = Math.min(W * 0.2, 150), roomy = W > 900;
          ctx.font = (roomy ? 24 : 17) + "px " + getComputedStyle(ctx.canvas).getPropertyValue("--serif"); ctx.fillStyle = "#fff3e0"; ctx.shadowColor = "#0d0605"; ctx.shadowBlur = 12;
          [[-1, "Bhagirathi", left], [1, "Alaknanda", right]].forEach(function (r) {
            ctx.globalAlpha = r[2]; ctx.textAlign = (r[0] < 0) === roomy ? "left" : "right";
            ctx.fillText(r[1], mx + r[0] * (roomy ? W * 0.196 + wide * 0.29 - 75 : wide + 12), H * (roomy ? 0.27 : 0.585));
          });
          ctx.globalAlpha = one; ctx.textAlign = "left"; ctx.fillText("Ganga", mx + wide * 1.5 + 14, H * 0.84);
          ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        }
        ctx.restore();
      };
    },

    /* The garden at dusk. The lamps leave one by one, the dark comes down, the gate closes. */
    garden: function () {
      var st = many(120, spot), trees = [], fire = many(34, spot), people = many(9, function (i) { return { x: 0.2 + rnd() * 0.5, o: i / 9, r: rnd() }; });
      function tree(x, y, size, tint) {
        var lines = [], leaves = [];
        (function grow(x, y, a, len, w, d) {
          var bend = (rnd() - 0.5) * 0.9, x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len, i, kids;
          lines.push([x, y, x + Math.cos(a + bend) * len * 0.6, y + Math.sin(a + bend) * len * 0.6, x2, y2, w]);
          if (d <= 2) leaves.push([x2, y2, size * (0.09 + rnd() * 0.1)]);
          if (!d) return;
          kids = d > 2 ? 2 : 3;
          for (i = 0; i < kids; i++) grow(x2, y2, clamp(a + (i - (kids - 1) / 2) * 0.85 + (rnd() - 0.5) * 0.7, -Math.PI * 1.02, 0.02), len * (0.66 + rnd() * 0.2), w * 0.64, d - 1);
        })(x, y, -Math.PI / 2 + (rnd() - 0.5) * 0.9, size * 0.3, size * 0.075, 4);
        trees.push({ lines: lines, leaves: leaves, tint: tint });
      }
      var gy = H * 0.86, k, count = Math.max(5, Math.round(W / 190)), size = Math.min(H * 0.34, 330);
      for (k = 0; k < count; k++) tree((k + 0.5) / count * W * 1.06 - W * 0.03, gy - H * 0.05, size * 0.72, 1);
      for (k = 0; k <= count; k++) tree(k / count * W, gy + H * 0.03, size * (0.9 + rnd() * 0.3), 0);
      return function (s) {
        var night = ease(0.4, 3, t), shut = ease(4.2, 5, t), dawn = ease(5.4, 6, t) * (1 - ease(6.3, 7, t)), i, dance = ease(2.4, 3.2, t) * (1 - dawn);
        night *= 1 - dawn * 0.75;
        sky([rgb([64, 38, 74], [6, 8, 22], night), rgb([176, 84, 72], [14, 16, 38], night), rgb([246, 160, 84], [26, 26, 50], night), rgb([120, 62, 44], [10, 10, 20], night)]);
        stars(st, night, s); light(true); glow(W * 0.76, H * 0.2, 90 * U, "255,240,210", 0.5 * night); glow(W * 0.76, H * 0.2, 26 * U, "255,250,235", night); light(false);
        trees.forEach(function (q) {
          var c = q.tint ? rgb([104, 52, 46], [22, 26, 44], night) : rgb([34, 18, 20], [6, 8, 16], night); ctx.strokeStyle = ctx.fillStyle = c; ctx.lineCap = "round";
          q.lines.forEach(function (l) { ctx.lineWidth = l[6]; ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.quadraticCurveTo(l[2], l[3], l[4] + Math.sin(s * 0.5 + l[0]) * 1.5, l[5]); ctx.stroke(); });
          q.leaves.forEach(function (l, i) { ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(l[0] + Math.sin(s * 0.5 + l[0]) * 1.5, l[1], l[2] * 1.35, l[2] * 0.8, i, 0, TAU); ctx.fill(); }); ctx.globalAlpha = 1;
          if (q.tint) { light(true); glow(X, gy - H * 0.06, 170 * U, "255,170,80", 0.55 * ease(3.2, 4, t) * flicker(s, 2)); light(false); }
        });
        ctx.fillStyle = rgb([30, 15, 15], [5, 6, 12], night); ctx.fillRect(0, gy, W, H - gy);
        light(true);
        people.forEach(function (p, i) { var go = ease(0.5 + p.o * 1.1, 1.5 + p.o * 1.1, t), x = mix(p.x, 1.1, go) * W, a = 1 - ease(0.8, 1, go); glow(x, gy + H * 0.02 + p.r * H * 0.05, 34 * U, "255,170,80", 0.7 * a * flicker(s, i)); glow(x, gy + H * 0.02 + p.r * H * 0.05, 8 * U, "255,240,200", a); });
        /* what might be out there once everyone has gone */
        fire.forEach(function (q, i) { var a = s * (0.25 + q.r * 0.2) + i, ring = (0.12 + 0.2 * q.r) * Math.min(W, H * 0.9); glow(X + Math.cos(a) * ring * 1.25, gy - H * 0.1 + Math.sin(a) * ring * 0.34 - q.y * H * 0.05, (5 + q.r * 9) * U, i % 3 ? "255,214,130" : "130,210,255", dance * 0.75 * (0.5 + 0.5 * Math.sin(s * 2 + i * 2))); });
        light(false);
        if (shut > 0) { [-1, 1].forEach(function (d) { var w = W / 2, x = d < 0 ? mix(-w, 0, shut) : mix(W, w, shut), top = H * 0.4, j, bars = Math.max(5, Math.round(w / 62)); ctx.strokeStyle = ctx.fillStyle = rgb([24, 12, 12], [3, 4, 8], night);
          ctx.lineWidth = 8 * U; for (j = 0; j <= bars; j++) { var bx = x + w * j / bars, arch = top + H * 0.06 * (d < 0 ? 1 - j / bars : j / bars); ctx.beginPath(); ctx.moveTo(bx, H); ctx.lineTo(bx, arch); ctx.stroke(); ctx.beginPath(); ctx.moveTo(bx - 8 * U, arch); ctx.lineTo(bx, arch - 26 * U); ctx.lineTo(bx + 8 * U, arch); ctx.fill(); }
          ctx.fillRect(x, H * 0.54, w, 10 * U); ctx.fillRect(x, H * 0.9, w, 12 * U); }); }
      };
    }
  };

  /* Small scenes for the day on the home page. */
  /* Midday: a clay cup of chai in the shade, and nothing to do. */
  make.chai = function () {
    var dots = many(26, function () { return { x: rnd(), y: rnd(), r: 0.5 + rnd(), p: rnd() * 6 }; });
    return function (s) {
      var h = H * 0.42, w = h * 0.36, y = H * 0.82, cx = W * 0.56, i, k, g;
      sky(["#f3c27a", "#f0b165", "#dd8f48", "#b9652f"]);
      ctx.fillStyle = "#8c4520"; ctx.fillRect(0, H * 0.74, W, H); ctx.fillStyle = "rgba(255,214,150,.18)"; ctx.fillRect(0, H * 0.74, W, 3);
      /* sun through leaves, moving on the wall */
      light(true); dots.forEach(function (q) { glow(q.x * W + Math.sin(s * 0.5 + q.p) * 12, q.y * H + Math.cos(s * 0.4 + q.p) * 7, H * 0.09 * q.r, "255,226,160", 0.32); }); light(false);
      ctx.fillStyle = "rgba(60,22,8,.35)"; ctx.beginPath(); ctx.ellipse(cx + w * 0.5, y, w * 1.5, h * 0.07, 0, 0, TAU); ctx.fill();
      g = ctx.createLinearGradient(cx - w, 0, cx + w, 0); g.addColorStop(0, "#d98350"); g.addColorStop(0.35, "#c46a38"); g.addColorStop(1, "#7a3515"); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(cx - w, y - h); ctx.bezierCurveTo(cx - w * 0.95, y - h * 0.5, cx - w * 0.72, y - h * 0.2, cx - w * 0.62, y); ctx.quadraticCurveTo(cx, y + h * 0.1, cx + w * 0.62, y); ctx.bezierCurveTo(cx + w * 0.72, y - h * 0.2, cx + w * 0.95, y - h * 0.5, cx + w, y - h); ctx.fill();
      ctx.strokeStyle = "rgba(90,36,12,.4)"; ctx.lineWidth = 2; [0.28, 0.36, 0.7].forEach(function (f) { ctx.beginPath(); ctx.ellipse(cx, y - h * (1 - f), w * (1 - f * 0.34), h * 0.07, 0, 0.1, Math.PI - 0.1); ctx.stroke(); });
      ctx.fillStyle = "#e09a68"; ctx.beginPath(); ctx.ellipse(cx, y - h, w, h * 0.1, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#a45f2c"; ctx.beginPath(); ctx.ellipse(cx, y - h * 0.985, w * 0.87, h * 0.075, 0, 0, TAU); ctx.fill();
      ctx.lineCap = "round"; for (i = -1; i <= 1; i++) { ctx.strokeStyle = "rgba(255,248,230,.42)"; ctx.lineWidth = h * 0.035; ctx.beginPath(); for (k = 0; k <= 20; k++) ctx[k ? "lineTo" : "moveTo"](cx + i * w * 0.42 + Math.sin(k * 0.42 + s * 1.1 + i * 2) * h * 0.045 * (0.3 + k / 14), y - h * 1.06 - k * h * 0.035); ctx.stroke(); }
    };
  };
  /* Afternoon at Sarnath: the great brick and stone stupa, the lawn, and small figures beside it. */
  make.stupa = function () {
    var birds = many(6, spot), tufts = many(60, spot), bricks = many(90, spot);
    return function (s) {
      var y = H * 0.8, h = H * 0.6, w = Math.min(h * 0.46, W * 0.3), cx = W * 0.56, top = y - h, mid = y - h * 0.42, i, k, g;
      sky(["#e9a25c", "#f4bf7a", "#fbdca0", "#e9b870"]);
      light(true); glow(W * 0.16, H * 0.34, H * 0.55, "255,214,130", 0.6); light(false); ctx.fillStyle = "#fff0c8"; ctx.beginPath(); ctx.arc(W * 0.16, H * 0.34, H * 0.055, 0, TAU); ctx.fill();
      ctx.fillStyle = "#b98a4c"; for (i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(W * (i / 13), y, H * (0.06 + 0.05 * Math.abs(Math.sin(i * 2.3))), Math.PI, TAU); ctx.fill(); }
      g = ctx.createLinearGradient(0, y, 0, H); g.addColorStop(0, "#8d8a3c"); g.addColorStop(1, "#4d5524"); ctx.fillStyle = g; ctx.fillRect(0, y, W, H - y);
      ctx.fillStyle = "rgba(40,36,10,.35)"; ctx.beginPath(); ctx.ellipse(cx + w * 0.7, y + H * 0.025, w * 1.5, H * 0.025, 0, 0, TAU); ctx.fill();
      g = ctx.createLinearGradient(cx - w, 0, cx + w, 0); g.addColorStop(0, "#d59a5e"); g.addColorStop(0.3, "#c17f48"); g.addColorStop(1, "#6f3b20"); ctx.fillStyle = g;
      /* the brick drum, narrower, with its worn round top; then the wider stone base */
      ctx.beginPath(); ctx.moveTo(cx - w * 0.86, mid); ctx.lineTo(cx - w * 0.82, top + h * 0.17); ctx.bezierCurveTo(cx - w * 0.76, top + h * 0.03, cx - w * 0.3, top, cx + w * 0.04, top - h * 0.01); ctx.bezierCurveTo(cx + w * 0.42, top + h * 0.01, cx + w * 0.78, top + h * 0.06, cx + w * 0.82, top + h * 0.18); ctx.lineTo(cx + w * 0.86, mid); ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = "rgba(70,30,14,.28)"; bricks.forEach(function (q) { ctx.fillRect(cx - w + q.x * w * 2, top + q.y * h * 0.6, w * 0.1 + q.r * w * 0.07, 2); }); ctx.restore();
      g = ctx.createLinearGradient(cx - w, 0, cx + w, 0); g.addColorStop(0, "#ecc48c"); g.addColorStop(0.35, "#d8a56a"); g.addColorStop(1, "#84512e"); ctx.fillStyle = g;
      ctx.fillRect(cx - w, mid, w * 2, y - mid); ctx.fillStyle = "rgba(60,28,12,.3)"; ctx.fillRect(cx - w, mid, w * 2, 3);
      /* the carved band, and the tall niches */
      ctx.strokeStyle = "rgba(92,48,22,.6)"; ctx.lineWidth = 1.5; var by = mid + (y - mid) * 0.5, bh = (y - mid) * 0.2; ctx.strokeRect(cx - w, by, w * 2, bh); ctx.beginPath(); for (i = 0; i <= 22; i++) { k = cx - w + i / 22 * w * 2; ctx[i ? "lineTo" : "moveTo"](k, by + (i % 2 ? bh * 0.15 : bh * 0.85)); } ctx.stroke(); ctx.beginPath(); for (i = 0; i <= 22; i++) { k = cx - w + i / 22 * w * 2; ctx[i ? "lineTo" : "moveTo"](k, by + (i % 2 ? bh * 0.85 : bh * 0.15)); } ctx.stroke();
      [-0.62, 0, 0.62].forEach(function (p) { var n2 = w * 0.1, nx = cx + p * w, ny = mid + (y - mid) * 0.14; ctx.fillStyle = "rgba(60,26,12,.65)"; ctx.beginPath(); ctx.moveTo(nx - n2, ny + (y - mid) * 0.27); ctx.lineTo(nx - n2, ny + n2); ctx.arc(nx, ny + n2, n2, Math.PI, TAU); ctx.lineTo(nx + n2, ny + (y - mid) * 0.27); ctx.fill(); });
      ctx.strokeStyle = "rgba(232,220,120,.35)"; ctx.lineWidth = 1.4; tufts.forEach(function (q) { var x = q.x * W, yy = y + 6 + q.y * (H - y); ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + 2 + Math.sin(s + q.x * 20) * 2, yy - 5 - q.r * 4); ctx.stroke(); });
      /* a few people standing together, listening */
      [[0, 1], [0.028, 0.94], [0.056, 1.03], [0.1, 1.06]].forEach(function (p, i) { var z = H * 0.1 * p[1], x = W * 0.17 + p[0] * H * 1.7, b = y + H * 0.065; ctx.fillStyle = ["#7c2417", "#f2e3c4", "#c4581d", "#2f1a12"][i]; ctx.beginPath(); ctx.moveTo(x - z * 0.17, b); ctx.quadraticCurveTo(x - z * 0.21, b - z * 0.78, x, b - z * 0.8); ctx.quadraticCurveTo(x + z * 0.21, b - z * 0.78, x + z * 0.17, b); ctx.fill(); ctx.fillStyle = "#3a1c10"; ctx.beginPath(); ctx.arc(x, b - z * 0.9, z * 0.11, 0, TAU); ctx.fill(); });
      birds.forEach(function (q, k) { var x = ((q.x + s * 0.01) % 1.1) * W, yy = H * (0.1 + q.y * 0.2), f = Math.sin(s * 5 + k * 2) * 3, z = 5 + q.r * 4; ctx.strokeStyle = "rgba(90,44,20,.6)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - z, yy - f); ctx.quadraticCurveTo(x - z * 0.4, yy - 2, x, yy + 1); ctx.quadraticCurveTo(x + z * 0.4, yy - 2, x + z, yy - f); ctx.stroke(); });
    };
  };
  /* Evening: verses of the Ramcharitmanas cut into a marble wall, read by lamplight. */
  make.verses = function () {
    var lines = ["\u092e\u0902\u0917\u0932 \u092d\u0935\u0928 \u0905\u092e\u0902\u0917\u0932 \u0939\u093e\u0930\u0940", "\u0939\u094b\u0907\u0939\u093f \u0938\u094b\u0907 \u091c\u094b \u0930\u093e\u092e \u0930\u091a\u093f \u0930\u093e\u0916\u093e", "\u0938\u0940\u092f \u0930\u093e\u092e\u092e\u092f \u0938\u092c \u091c\u0917 \u091c\u093e\u0928\u0940"];
    return function (s) {
      var f = Math.min(W * 0.075, H * 0.14), lx = W * (0.5 + 0.3 * Math.sin(s * 0.25)), i, g;
      sky(["#4a2c1e", "#5c3823", "#2e1810"]);
      ctx.strokeStyle = "rgba(20,8,4,.5)"; ctx.lineWidth = 2; ctx.strokeRect(W * 0.08, H * 0.16, W * 0.84, H * 0.62);
      light(true); glow(lx, H * 0.62, H * 0.75, "255,160,70", 0.55 + 0.04 * Math.sin(s * 7)); light(false);
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "500 " + f + "px 'Kohinoor Devanagari', 'Noto Serif Devanagari', 'Noto Sans Devanagari', 'Nirmala UI', serif";
      lines.forEach(function (line, i) { var y = H * (0.29 + i * 0.18); ctx.fillStyle = "rgba(255,220,160,.35)"; ctx.fillText(line, W / 2, y + 1.5); g = ctx.createRadialGradient(lx, H * 0.6, 0, lx, H * 0.6, W * 0.55); g.addColorStop(0, "#ffdf9e"); g.addColorStop(1, "#8a5430"); ctx.fillStyle = g; ctx.fillText(line, W / 2, y); });
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#1c0c07"; ctx.fillRect(0, H * 0.9, W, H * 0.1);
      ctx.fillStyle = "#a8562a"; ctx.beginPath(); ctx.ellipse(lx, H * 0.885, H * 0.075, H * 0.035, 0, 0, Math.PI); ctx.fill(); flame(lx, H * 0.88, H * 0.07, s, 1);
    };
  };

  var scenes = cvs.map(function (cv) {
    var tell = cv.closest(".tell");
    return { cv: cv, ctx: cv.getContext("2d"), n: +cv.getAttribute("data-last"), at: +cv.getAttribute("data-at"), name: cv.getAttribute("data-scene"),
             tell: tell, beats: tell ? [].slice.call(tell.querySelectorAll(".beat")) : [], t: 0, first: true };
  });
  function use(q) { big = !!q.tell; ctx = q.ctx; n = q.n; W = q.W; H = q.H; U = clamp(Math.min(W, H) / 800, 0.5, 1.3); t = q.t; X = q.tell && W > 900 ? W * 0.69 : W / 2; }  /* X: the middle of the picture. On a wide screen it moves right, clear of the words. */
  function size(q) {
    var d = Math.min(devicePixelRatio || 1, q.tell ? 1.75 : 1.5);
    q.W = q.cv.clientWidth; q.H = q.cv.clientHeight; q.cv.width = q.W * d; q.cv.height = q.H * d; use(q);
    ctx.setTransform(d, 0, 0, d, 0, 0); seed = 20271; q.draw = make[q.name]();
  }
  /* Which line is in the middle of the screen, and how strongly each line shows. */
  function place(q) {
    var mid = innerHeight / 2, at = q.beats.map(function (b) { var r = b.getBoundingClientRect(); return { y: r.top + r.height / 2, t: +b.getAttribute("data-t") }; }), end = at.length - 1, i, want = at[0].t;
    for (i = 0; i <= end; i++) {
      var off = (at[i].y - mid) / innerHeight;
      if (at[i].y <= mid) want = i === end ? q.n : mix(at[i].t, at[i + 1].t, clamp((mid - at[i].y) / (at[i + 1].y - at[i].y), 0, 1));
      q.beats[i].firstElementChild.style.opacity = (i === 0 && off > 0) || (i === end && off < 0) ? 1 : clamp(1.55 - Math.abs(off) * 4, 0, 1);
    }
    return want;
  }
  function frame(ms) {
    if (!document.hidden) scenes.forEach(function (q) {
      var r = (q.tell || q.cv).getBoundingClientRect(), want;
      if (r.bottom < -50 || r.top > innerHeight + 50) { q.first = true; return; }
      if (!q.draw) size(q);
      want = q.tell ? place(q) : q.at;
      q.t = q.first || still ? want : q.t + (want - q.t) * 0.12; q.first = false;
      use(q); q.draw(still ? 4 : ms / 1000);
    });
    requestAnimationFrame(frame);
  }
  /* On phones the address bar changes the height as you scroll: only redraw for a real change of size. */
  addEventListener("resize", function () { scenes.forEach(function (q) { if (q.draw && (q.cv.clientWidth !== q.W || Math.abs(q.cv.clientHeight - q.H) > 2)) size(q); }); });
  requestAnimationFrame(frame);
})();
