/* falling ascii snow in the hero */
(function () {
  var canvas = document.getElementById("snow");
  if (!canvas || !canvas.getContext) return;

  var ctx = canvas.getContext("2d");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TONES = ["#1e2a50", "#475a8a", "#7b90ba", "#b2c2df"];
  var FAR = [".", "\u00b7", "."];
  var MID = ["\u00b7", "+", "\u00b0", "*"];
  var flakes = [];
  var cssW = 0, cssH = 0, dpr = 1;
  var running = false, last = 0, t0 = performance.now();
  var wind = 0, windTarget = 0, ptr = { x: -1, y: -1, on: false };

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // soft edges so the snow fades into the page
  function fadeAt(x, y) {
    var nx = x / cssW, ny = y / cssH;
    var dx = (nx - 0.5) / 0.54, dy = (ny - 0.5) / 0.54;
    var r = Math.sqrt(dx * dx + dy * dy);
    var f = 1 - smooth(0.78, 1.0, r);
    f *= smooth(0, 0.12, nx) * (1 - smooth(0.9, 1, nx));
    f *= smooth(0, 0.08, ny) * (1 - smooth(0.82, 1, ny));
    return Math.max(0, Math.min(1, f));
  }
  function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  function make(kind, seeded) {
    var f = { kind: kind, x: rand(0, cssW), y: seeded ? rand(0, cssH) : rand(-40, -6) };
    if (kind === "far") {
      f.g = pick(FAR); f.size = rand(9, 12); f.color = TONES[Math.random() < 0.45 ? 2 : 3]; f.alpha = rand(0.6, 0.95);
      f.speed = rand(9, 15); f.amp = rand(3, 7); f.freq = rand(0.25, 0.45);
    } else if (kind === "mid") {
      f.g = pick(MID); f.size = rand(12, 16); f.color = TONES[Math.random() < 0.35 ? 1 : 2]; f.alpha = rand(0.75, 0.95);
      f.speed = rand(17, 25); f.amp = rand(6, 12); f.freq = rand(0.2, 0.35);
    } else {
      f.size = rand(7, 11); f.color = TONES[Math.random() < 0.45 ? 0 : 1]; f.alpha = rand(0.75, 0.95);
      f.speed = rand(24, 32); f.amp = rand(8, 14); f.freq = rand(0.15, 0.28);
      f.rot = rand(0, Math.PI / 3); f.spin = rand(-0.12, 0.12);
    }
    f.phase = rand(0, Math.PI * 2);
    f.px = 0; f.py = 0;
    return f;
  }

  function seed() {
    flakes = [];
    var area = cssW * cssH / (660 * 660);
    var n = { far: 210, mid: 60, big: 12 };
    for (var k in n) for (var i = 0; i < Math.round(n[k] * area); i++) flakes.push(make(k, true));
  }

  function build() {
    var r = canvas.getBoundingClientRect();
    cssW = Math.round(r.width) || 660; cssH = Math.round(r.height) || cssW;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    seed();
  }

  function drawBig(g, s) {
    // six-point flake drawn from lines: three crossing strokes with small tips
    g.lineWidth = Math.max(1, s * 0.11 * dpr); g.lineCap = "round";
    for (var i = 0; i < 3; i++) {
      var a = i * Math.PI / 3;
      var cx = Math.cos(a) * s, cy = Math.sin(a) * s;
      g.beginPath(); g.moveTo(-cx, -cy); g.lineTo(cx, cy); g.stroke();
    }
    for (var j = 0; j < 6; j++) {
      var b = j * Math.PI / 3;
      var bx = Math.cos(b) * s * 0.55, by = Math.sin(b) * s * 0.55;
      for (var side = -1; side <= 1; side += 2) {
        var c = b + side * Math.PI / 3;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(c) * s * 0.32, by + Math.sin(c) * s * 0.32); g.stroke();
      }
    }
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      var x = f.x + Math.sin(t * f.freq + f.phase) * f.amp + f.px + wind * (f.kind === "far" ? 0.4 : f.kind === "mid" ? 0.7 : 1);
      var y = f.y + f.py;
      var a = f.alpha * fadeAt(x, y);
      if (a < 0.02) continue;
      ctx.globalAlpha = a;
      if (f.kind === "big") {
        ctx.save();
        ctx.translate(x, y); ctx.rotate(f.rot + t * f.spin);
        ctx.strokeStyle = f.color;
        drawBig(ctx, f.size);
        ctx.restore();
      } else {
        ctx.fillStyle = f.color;
        ctx.font = f.size.toFixed(1) + "px 'Cascadia Code', monospace";
        ctx.fillText(f.g, x, y);
      }
    }
    ctx.globalAlpha = 1;
  }

  function step(dt, t) {
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.speed * dt;
      // pointer drift: flakes near the pointer slide gently away, then settle back
      var tx = 0, ty = 0;
      if (ptr.on) {
        var dx = f.x + f.px - ptr.x, dy = f.y + f.py - ptr.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < 110 && d > 0.1) {
          var k = (1 - d / 110) * 16;
          tx = dx / d * k; ty = dy / d * k;
        }
      }
      f.px += (tx - f.px) * Math.min(1, dt * 2.2);
      f.py += (ty - f.py) * Math.min(1, dt * 2.2);
      if (f.y > cssH + 12) {
        var nf = make(f.kind, false);
        flakes[i] = nf;
      }
    }
    wind += (windTarget - wind) * Math.min(1, dt * 0.8);
  }

  function loop(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - last) / 1000);
    if (now - last >= 30) {
      last = now;
      var t = (now - t0) / 1000;
      step(dt, t);
      draw(t);
    }
    requestAnimationFrame(loop);
  }
  function start() { if (!running && !still) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
  function stop() { running = false; }

  build();
  var ready = function () { draw(still ? 4 : (performance.now() - t0) / 1000); if (!still) start(); };
  if (document.fonts && document.fonts.load) {
    Promise.race([document.fonts.load("12px 'Cascadia Code'", ".\u00b7+*\u00b0"), new Promise(function (r) { setTimeout(r, 1500); })]).then(ready, ready);
  } else { ready(); }

  if (!still) {
    window.addEventListener("pointermove", function (e) {
      var r = canvas.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      ptr.on = x > -40 && y > -40 && x < cssW + 40 && y < cssH + 40;
      ptr.x = x; ptr.y = y;
      if (ptr.on) windTarget = ((x / cssW) - 0.5) * 14;
    });
    document.addEventListener("pointerleave", function () { ptr.on = false; windTarget = 0; });
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { en[0].isIntersecting ? start() : stop(); }).observe(canvas);
    }
  }

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { build(); draw(still ? 4 : (performance.now() - t0) / 1000); }, 150);
  });
})();
