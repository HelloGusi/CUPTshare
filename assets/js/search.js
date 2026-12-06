(function () {
  var overlay = document.getElementById("search-overlay");
  var input = document.getElementById("search-input");
  var results = document.getElementById("search-results");
  var openBtn = document.getElementById("search-open");
  if (!overlay || !input || !results || !openBtn) return;
  var index = window.CUPT_SEARCH || [];
  var groupColor = {
    "题目9-散景": "var(--c9)",
    "题目12-粉笔点线": "var(--c12)",
    "题目16-磁性旋转木马": "var(--c16)"
  };
  var items = [];
  var sel = -1;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function mark(text, q) {
    if (!q) return esc(text);
    var i = text.toLowerCase().indexOf(q);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + q.length)) + "</mark>" + esc(text.slice(i + q.length));
  }
  function snippet(d, q) {
    var x = d.x || "";
    if (!q) return esc(x.slice(0, 90)) + (x.length > 90 ? "…" : "");
    var i = x.toLowerCase().indexOf(q);
    if (i < 0) return esc(x.slice(0, 90)) + "…";
    var start = Math.max(0, i - 30);
    var end = Math.min(x.length, i + q.length + 60);
    return (start > 0 ? "…" : "") + mark(x.slice(start, end), q) + (end < x.length ? "…" : "");
  }
  function render(q) {
    q = (q || "").trim().toLowerCase();
    var list;
    if (!q) {
      list = index.slice(0, 8);
    } else {
      list = index.map(function (d) {
        var ti = d.t.toLowerCase().indexOf(q);
        var xi = (d.x || "").toLowerCase().indexOf(q);
        var score = ti === 0 ? 0 : ti > 0 ? 1 : xi >= 0 ? 2 : -1;
        return { d: d, score: score };
      }).filter(function (o) { return o.score >= 0; })
        .sort(function (a, b) { return a.score - b.score; })
        .slice(0, 12)
        .map(function (o) { return o.d; });
    }
    items = list;
    sel = list.length ? 0 : -1;
    if (!list.length) {
      results.innerHTML = '<div class="search-empty">没有匹配「' + esc(q) + '」的文档</div>';
      return;
    }
    results.innerHTML = list.map(function (d, i) {
      var color = groupColor[d.g] || "var(--accent)";
      return '<a class="search-item' + (i === sel ? " sel" : "") + '" role="option" data-i="' + i + '" href="' + esc(d.u) + '">' +
        '<span class="si-title">' + mark(d.t, q) + '</span>' +
        '<span class="si-group" style="color:' + color + '">' + esc(d.g) + '</span>' +
        '<span class="si-snip">' + snippet(d, q) + '</span></a>';
    }).join("");
  }
  function paintSel() {
    Array.prototype.forEach.call(results.children, function (el, i) {
      el.classList.toggle("sel", i === sel);
    });
    var el = results.children[sel];
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
  }
  function go(d) {
    if (!d) return;
    close();
    window.location.href = d.u;
  }
  function open() {
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    input.value = "";
    render("");
    input.focus();
  }
  function close() {
    overlay.hidden = true;
    document.body.style.overflow = "";
  }
  openBtn.addEventListener("click", open);
  overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
  results.addEventListener("click", function (e) {
    var a = e.target.closest(".search-item");
    if (!a) return;
    e.preventDefault();
    go(items[+a.getAttribute("data-i")]);
  });
  input.addEventListener("input", function () { render(input.value); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (items.length) { sel = (sel + 1) % items.length; paintSel(); } }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (items.length) { sel = (sel - 1 + items.length) % items.length; paintSel(); } }
    else if (e.key === "Enter") { e.preventDefault(); go(items[sel] || items[0]); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !overlay.hidden) { close(); return; }
    var tag = (document.activeElement || {}).tagName;
    if (e.key === "/" && overlay.hidden && tag !== "INPUT" && tag !== "TEXTAREA") { e.preventDefault(); open(); }
  });
})();