(function () {
  var canvas = document.getElementById("binary-field");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var CELL = 19;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W = 0, H = 0, cols = 0, rows = 0;
  var cells = [];
  var px = -9999, py = -9999;
  var running = true, visible = true, raf = 0, lastFlip = 0;
  var colors = { base: "#7d8590", one: "#1856d8", zero: "#0e7a5f", hot: "#1856d8" };

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    colors.base = cs.getPropertyValue("--muted").trim() || colors.base;
    colors.one = cs.getPropertyValue("--c9").trim() || colors.one;
    colors.zero = cs.getPropertyValue("--c16").trim() || colors.zero;
    colors.hot = cs.getPropertyValue("--accent").trim() || colors.hot;
  }

  function build() {
    var rect = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.max(4, Math.floor(W / CELL));
    rows = Math.max(3, Math.floor(H / CELL));
    cells = [];
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var bx = (c + 0.5) * (W / cols);
        var by = (r + 0.5) * (H / rows);
        cells.push({
          bx: bx, by: by, x: bx, y: by, vx: 0, vy: 0,
          bit: Math.random() < 0.5 ? 0 : 1,
          glow: 0, phase: Math.random() * Math.PI * 2
        });
      }
    }
  }

  function pointer(e) {
    var rect = canvas.getBoundingClientRect();
    px = e.clientX - rect.left;
    py = e.clientY - rect.top;
  }
  function leave() { px = -9999; py = -9999; }
  function burst(e) {
    pointer(e);
    var R = 70;
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      var dx = c.bx - px, dy = c.by - py;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < R) {
        c.bit = c.bit ? 0 : 1;
        c.glow = 1;
        var f = (1 - d / R) * 3.2;
        c.vx += (dx / (d || 1)) * f;
        c.vy += (dy / (d || 1)) * f;
      }
    }
  }

  canvas.addEventListener("pointermove", pointer);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("pointerdown", burst);

  function step(t) {
    raf = 0;
    if (!running || !visible) return;
    ctx.clearRect(0, 0, W, H);
    var R = 95;
    var font = Math.round(CELL * 0.66);
    ctx.font = font + 'px Consolas, "SFMono-Regular", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (!reduce && t - lastFlip > 420) {
      lastFlip = t;
      var k = (Math.random() * cells.length) | 0;
      if (cells[k]) { cells[k].bit = cells[k].bit ? 0 : 1; cells[k].glow = Math.max(cells[k].glow, 0.5); }
    }

    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      var dx = c.x - px, dy = c.y - py;
      var d = Math.sqrt(dx * dx + dy * dy);
      var near = 0;
      if (d < R) {
        near = 1 - d / R;
        var f = near * near * 1.5;
        c.vx += (dx / (d || 1)) * f;
        c.vy += (dy / (d || 1)) * f;
      }
      c.vx += (c.bx - c.x) * 0.06;
      c.vy += (c.by - c.y) * 0.06;
      c.vx *= 0.86; c.vy *= 0.86;
      c.x += c.vx; c.y += c.vy;
      c.glow *= 0.94;

      var drift = reduce ? 0 : Math.sin(t / 900 + c.phase) * 0.6;
      var heat = Math.min(1, near * 1.1 + c.glow);
      var base = c.bit ? colors.one : colors.zero;
      ctx.globalAlpha = 0.34 + heat * 0.66;
      ctx.fillStyle = heat > 0.25 ? colors.hot : base;
      ctx.fillText(c.bit ? "1" : "0", c.x, c.y + drift);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(step);
  }
  function kick() { if (!raf && running && visible) raf = requestAnimationFrame(step); }

  function resize() { build(); kick(); }
  window.addEventListener("resize", resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  document.addEventListener("visibilitychange", function () {
    running = !document.hidden;
    if (running) kick();
  });
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (en) {
      visible = en[0].isIntersecting;
      if (visible) kick();
    }, { threshold: 0.05 }).observe(canvas);
  }
  window.addEventListener("cupt-theme-change", readColors);

  readColors();
  build();
  kick();
})();