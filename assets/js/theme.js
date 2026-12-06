(function () {
  var btn = document.getElementById("theme-toggle");
  if (!btn) return;
  function current() {
    return document.documentElement.getAttribute("data-theme") || "light";
  }
  function syncLabel() {
    btn.setAttribute("aria-label", current() === "dark" ? "切换到白天" : "切换到黑夜");
    btn.setAttribute("title", current() === "dark" ? "切换到白天" : "切换到黑夜");
  }
  syncLabel();
  btn.addEventListener("click", function () {
    var next = current() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("cupt-theme", next); } catch (e) {}
    syncLabel();
    window.dispatchEvent(new CustomEvent("cupt-theme-change", { detail: next }));
  });
})();