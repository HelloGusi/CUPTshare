(function () {
  var overlay = document.getElementById("game-overlay");
  var canvas = document.getElementById("runner-canvas");
  if (!overlay || !canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var stageBox = canvas.parentElement;
  var msg = document.getElementById("runner-msg");
  var rmTitle = document.getElementById("rm-title");
  var rmSub = document.getElementById("rm-sub");
  var rmAction = document.getElementById("rm-action");
  var scoreEl = document.getElementById("run-score");
  var bestEl = document.getElementById("run-best");
  var stageEl = document.getElementById("run-stage");
  var pauseBtn = document.getElementById("game-pause");
  var closeBtn = document.getElementById("game-close");
  var soundBtn = document.getElementById("game-sound");
  var playOpen = document.getElementById("play-open");

  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W = 0, H = 0, groundY = 0;
  var RW = 26, RH = 34;
  var G = 2300, J1 = 780, J2 = 700;
  var state = "ready";
  var raf = 0, lastT = 0;
  var worldX = 0, speed = 260, dist = 0, nextX = 600, stageIdx = 0, shake = 0;
  var best = 0;
  try { best = +localStorage.getItem("cupt-runner-best") || 0; } catch (e) {}
  var soundOn = true;
  try { soundOn = localStorage.getItem("cupt-runner-sound") !== "0"; } catch (e) {}
  var robot = { x: 0, y: 0, vy: 0, onGround: true, jumps: 0, phase: 0 };
  var obstacles = [], pits = [], particles = [];
  var ac = null;

  var STAGES = [
    { name: "边缘机房", h: 214 },
    { name: "冷却管道", h: 190 },
    { name: "天线森林", h: 152 },
    { name: "夜间阵列", h: 268 }
  ];
  function dark() { return document.documentElement.getAttribute("data-theme") === "dark"; }
  function pal() {
    var h = STAGES[stageIdx].h, d = dark();
    return {
      bg: d ? "hsl(" + h + ",38%,9%)" : "hsl(" + h + ",45%,97%)",
      far: d ? "hsl(" + h + ",30%,16%)" : "hsl(" + h + ",35%,89%)",
      mid: d ? "hsl(" + h + ",45%,30%)" : "hsl(" + h + ",45%,78%)",
      ground: d ? "hsl(" + h + ",26%,22%)" : "hsl(" + h + ",30%,82%)",
      groundLine: d ? "hsl(" + h + ",60%,48%)" : "hsl(" + h + ",60%,45%)",
      obs: d ? "hsl(" + h + ",75%,58%)" : "hsl(" + h + ",70%,42%)",
      robot: d ? "#e9e5da" : "#172632",
      accent: d ? "#6ea8ff" : "#1856d8",
      spark: d ? "#ffd166" : "#e0955a"
    };
  }

  /* ---------- sound ---------- */
  function beep(f0, f1, dur, type, vol) {
    if (!soundOn) return;
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = type || "square";
      o.frequency.setValueAtTime(f0, ac.currentTime);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), ac.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.06, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + dur);
    } catch (e) {}
  }
  function syncSound() { soundBtn.textContent = soundOn ? "音效 开" : "音效 关"; }
  syncSound();
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    try { localStorage.setItem("cupt-runner-sound", soundOn ? "1" : "0"); } catch (e) {}
    syncSound();
    if (soundOn) beep(660, 880, 0.08, "sine", 0.05);
  });

  /* ---------- sizing ---------- */
  function fit() {
    var r = stageBox.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundY = Math.round(H * 0.8);
    robot.x = Math.round(W * 0.24);
    if (state === "ready") robot.y = groundY - RH;
  }
  window.addEventListener("resize", fit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stageBox);

  /* ---------- world ---------- */
  function reset() {
    worldX = 0; speed = 260; dist = 0; nextX = 600; stageIdx = 0; shake = 0;
    obstacles = []; pits = []; particles = [];
    robot.y = groundY - RH; robot.vy = 0; robot.jumps = 0; robot.onGround = true;
    hud();
  }
  function spawn() {
    while (nextX < worldX + W + 400) {
      var r = Math.random();
      var gap = 200 + Math.random() * 160;
      if (r < 0.34) {
        var pw = Math.min(240, Math.max(90, speed * 0.5));
        pits.push({ x: nextX, w: pw });
        nextX += pw + gap;
      } else if (r < 0.74) {
        var h = 40 + Math.random() * (50 + stageIdx * 12);
        var w = 26 + Math.random() * 22;
        obstacles.push({ x: nextX, w: w, h: Math.min(120, h) });
        nextX += w + gap;
      } else {
        var th = 90 + Math.random() * 40;
        obstacles.push({ x: nextX, w: 16, h: Math.min(132, th) });
        obstacles.push({ x: nextX + 120, w: 30, h: 46 });
        nextX += 150 + gap;
      }
    }
    while (obstacles.length && obstacles[0].x + obstacles[0].w < worldX - 200) obstacles.shift();
    while (pits.length && pits[0].x + pits[0].w < worldX - 200) pits.shift();
  }
  function overPit(wx) {
    for (var i = 0; i < pits.length; i++) if (wx > pits[i].x && wx < pits[i].x + pits[i].w) return true;
    return false;
  }
  function dust(n, x, y, col) {
    for (var i = 0; i < n; i++) particles.push({
      x: x, y: y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 140,
      life: 0.4 + Math.random() * 0.3, t: 0, col: col, s: 2 + Math.random() * 3
    });
  }
  function die() {
    state = "over"; shake = 1;
    dust(26, robot.x + RW / 2, robot.y + RH / 2, pal().spark);
    beep(300, 50, 0.45, "sawtooth", 0.09);
    var d = Math.floor(dist);
    if (d > best) { best = d; try { localStorage.setItem("cupt-runner-best", String(best)); } catch (e) {} }
    hud();
    showMsg("机器人摔坏了", "本次 " + d + " m · 最好 " + best + " m。再来一次？", "再来一次");
  }
  function hud() {
    scoreEl.textContent = Math.floor(dist);
    bestEl.textContent = best;
    stageEl.textContent = STAGES[stageIdx].name;
  }
  function showMsg(t, s, a) {
    rmTitle.textContent = t; rmSub.textContent = s; rmAction.textContent = a;
    msg.hidden = false;
  }
  function hideMsg() { msg.hidden = true; }

  function jump() {
    if (state === "ready") { start(); return; }
    if (state === "over") { start(); return; }
    if (state === "paused") { resume(); return; }
    if (robot.onGround) {
      robot.vy = -J1; robot.jumps = 1; robot.onGround = false;
      dust(6, robot.x + RW / 2, groundY, pal().mid);
      beep(420, 640, 0.12, "square", 0.05);
    } else if (robot.jumps < 2) {
      robot.vy = -J2; robot.jumps = 2;
      dust(8, robot.x + RW / 2, robot.y + RH, pal().accent);
      beep(640, 900, 0.12, "square", 0.05);
    }
  }
  function start() { reset(); state = "running"; hideMsg(); pauseBtn.textContent = "暂停"; lastT = performance.now(); kick(); }
  function pause() { if (state !== "running") return; state = "paused"; pauseBtn.textContent = "继续"; showMsg("已暂停", "按 P 或点“继续”接着玩。", "继续"); }
  function resume() { if (state !== "paused") return; state = "running"; hideMsg(); pauseBtn.textContent = "暂停"; lastT = performance.now(); kick(); }
  function open() {
    overlay.hidden = false; document.body.style.overflow = "hidden";
    fit();
    if (state === "running") pause();
    else if (state === "ready") showMsg("信号跑者", "空格 / ↑ / W 跳跃，空中再按一次可二段跳；也可点击画面。P 暂停，Esc 退出。", "开始");
    else if (state === "over") showMsg("机器人摔坏了", "本次 " + Math.floor(dist) + " m · 最好 " + best + " m。再来一次？", "再来一次");
    else showMsg("已暂停", "按 P 或点“继续”接着玩。", "继续");
    kick();
  }
  function close() {
    overlay.hidden = true; document.body.style.overflow = "";
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  /* ---------- update ---------- */
  function update(dt) {
    speed = 260 + Math.min(260, dist * 0.35);
    worldX += speed * dt;
    dist = worldX / 12;
    var ns = dist > 1200 ? 3 : dist > 700 ? 2 : dist > 300 ? 1 : 0;
    if (ns !== stageIdx) { stageIdx = ns; beep(880, 1320, 0.2, "sine", 0.05); }
    spawn();
    robot.phase += dt * (robot.onGround ? speed / 26 : 6);
    robot.vy += G * dt;
    robot.y += robot.vy * dt;
    robot.onGround = false;
    var rx = worldX + robot.x, rr = rx + RW, rb = robot.y + RH;
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i], top = groundY - o.h;
      if (rr > o.x && rx < o.x + o.w) {
        if (robot.vy >= 0 && rb - robot.vy * dt <= top + 6) {
          robot.y = top - RH; robot.vy = 0; robot.onGround = true; robot.jumps = 0;
        } else if (rb > top + 4) { die(); return; }
      }
    }
    if (!robot.onGround) {
      var cx = rx + RW / 2;
      if (!overPit(cx) && rb >= groundY) {
        robot.y = groundY - RH; robot.vy = 0; robot.onGround = true; robot.jumps = 0;
        dust(4, robot.x + RW / 2, groundY, pal().mid);
        beep(180, 120, 0.06, "triangle", 0.03);
      } else if (overPit(cx) && robot.y > H + 40) { die(); return; }
    }
    hud();
  }
  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.t += dt; if (p.t > p.life) { particles.splice(i, 1); continue; }
      p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    shake = Math.max(0, shake - dt * 2.2);
  }

  /* ---------- draw ---------- */
  function draw(t) {
    var c = pal();
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 10, (Math.random() - 0.5) * shake * 10);
    ctx.fillStyle = c.bg; ctx.fillRect(-20, -20, W + 40, H + 40);
    // far skyline
    ctx.fillStyle = c.far;
    var fo = (worldX * 0.25) % 160;
    for (var x = -fo; x < W + 160; x += 160) {
      var hh = 40 + ((Math.floor((x + worldX * 0.25) / 160) * 37) % 60);
      ctx.fillRect(x, groundY - hh - 30, 70, hh + 30);
      ctx.fillRect(x + 90, groundY - hh * 0.6 - 20, 40, hh * 0.6 + 20);
    }
    // mid binary drift
    ctx.fillStyle = c.mid;
    ctx.font = '12px Consolas, monospace';
    var mo = (worldX * 0.5) % 46;
    for (var mx = -mo; mx < W + 46; mx += 46) {
      var seed = Math.floor((mx + worldX * 0.5) / 46);
      ctx.globalAlpha = 0.5;
      ctx.fillText(seed % 2 ? "1" : "0", mx, groundY - 90 - (seed * 13) % 50);
      ctx.globalAlpha = 1;
    }
    // ground with pits
    ctx.fillStyle = c.ground;
    var segs = [], cur = 0;
    var ps = pits.slice().sort(function (a, b) { return a.x - b.x; });
    for (var i2 = 0; i2 < ps.length; i2++) {
      var sx = ps[i2].x - worldX, ex = sx + ps[i2].w;
      if (ex < 0 || sx > W) continue;
      if (sx > cur) segs.push([cur, sx]);
      cur = Math.max(cur, ex);
    }
    if (cur < W) segs.push([cur, W]);
    for (var s = 0; s < segs.length; s++) ctx.fillRect(segs[s][0], groundY, segs[s][1] - segs[s][0], H - groundY);
    ctx.strokeStyle = c.groundLine; ctx.lineWidth = 2;
    for (var s2 = 0; s2 < segs.length; s2++) {
      ctx.beginPath(); ctx.moveTo(segs[s2][0], groundY); ctx.lineTo(segs[s2][1], groundY); ctx.stroke();
    }
    // obstacles
    for (var o2 = 0; o2 < obstacles.length; o2++) {
      var ob = obstacles[o2], ox = ob.x - worldX;
      if (ox > W + 40 || ox + ob.w < -40) continue;
      var ot = groundY - ob.h;
      ctx.fillStyle = c.obs;
      ctx.fillRect(ox, ot, ob.w, ob.h);
      ctx.fillStyle = c.bg;
      ctx.fillRect(ox + 3, ot + 5, ob.w - 6, 3);
      ctx.fillStyle = (Math.floor(t / 400) % 2) ? c.spark : c.accent;
      ctx.fillRect(ox + ob.w / 2 - 2, ot - 6, 4, 4);
    }
    // robot
    var ry = robot.y + (state === "ready" ? Math.sin(t / 400) * 2 : 0);
    ctx.fillStyle = c.robot;
    ctx.fillRect(robot.x, ry + 6, RW, RH - 12);
    ctx.fillRect(robot.x + 4, ry, RW - 8, 8);
    ctx.fillStyle = c.accent;
    ctx.fillRect(robot.x + RW - 10, ry + 10, 6, 6);
    ctx.strokeStyle = c.robot; ctx.lineWidth = 3;
    var lp = Math.sin(robot.phase) * 5;
    ctx.beginPath();
    ctx.moveTo(robot.x + 7, ry + RH - 6); ctx.lineTo(robot.x + 7 + (robot.onGround ? lp : 2), ry + RH);
    ctx.moveTo(robot.x + RW - 7, ry + RH - 6); ctx.lineTo(robot.x + RW - 7 - (robot.onGround ? lp : 2), ry + RH);
    ctx.stroke();
    ctx.strokeStyle = c.accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(robot.x + RW / 2, ry); ctx.lineTo(robot.x + RW / 2, ry - 8); ctx.stroke();
    ctx.fillStyle = (Math.floor(t / 300) % 2) ? c.spark : c.accent;
    ctx.fillRect(robot.x + RW / 2 - 2, ry - 11, 4, 4);
    if (robot.jumps === 2 && robot.vy < 0) {
      ctx.fillStyle = c.spark;
      ctx.beginPath();
      ctx.moveTo(robot.x + 6, ry + RH - 4); ctx.lineTo(robot.x + RW / 2, ry + RH + 10); ctx.lineTo(robot.x + RW - 6, ry + RH - 4);
      ctx.closePath(); ctx.fill();
    }
    // particles
    for (var p2 = 0; p2 < particles.length; p2++) {
      var pp = particles[p2];
      ctx.globalAlpha = Math.max(0, 1 - pp.t / pp.life);
      ctx.fillStyle = pp.col;
      ctx.fillRect(pp.x, pp.y, pp.s, pp.s);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function loop(t) {
    raf = 0;
    if (overlay.hidden) return;
    var dt = Math.min(0.033, (t - lastT) / 1000) || 0.016;
    lastT = t;
    if (state === "running") update(dt);
    updateParticles(dt);
    draw(t);
    raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && !overlay.hidden) { lastT = performance.now(); raf = requestAnimationFrame(loop); } }

  /* ---------- input ---------- */
  playOpen.addEventListener("click", open);
  closeBtn.addEventListener("click", close);
  pauseBtn.addEventListener("click", function () { state === "running" ? pause() : resume(); });
  rmAction.addEventListener("click", function () {
    if (state === "paused") resume(); else start();
  });
  canvas.addEventListener("pointerdown", function (e) { e.preventDefault(); jump(); });
  document.addEventListener("keydown", function (e) {
    if (overlay.hidden) return;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); jump(); }
    else if (e.code === "KeyP") { e.preventDefault(); state === "running" ? pause() : resume(); }
    else if (e.code === "Escape") { e.preventDefault(); close(); }
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden && state === "running") pause(); });
  window.addEventListener("cupt-theme-change", function () { /* palette read per frame */ });

  bestEl.textContent = best;
  fit();
})();