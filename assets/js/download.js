(function () {
  var REPO = "HelloGusi/CUPTshare";
  var BRANCH = "main";
  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest(".dl-btn") : null;
    if (!btn || btn.disabled) return;
    e.preventDefault();
    var path = (btn.getAttribute("data-path") || "").replace(/^\/+/, "");
    var name = btn.getAttribute("data-name") || path.split("/").pop();
    var span = btn.querySelector("span");
    var label = span ? span.textContent : "";
    btn.disabled = true;
    if (span) span.textContent = "…";
    var url = "https://raw.githubusercontent.com/" + REPO + "/" + BRANCH + "/" +
      path.split("/").map(encodeURIComponent).join("/");
    function restore() { btn.disabled = false; if (span) span.textContent = label; }
    fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.blob();
    }).then(function (blob) {
      var u = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = u; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 1500);
      restore();
    }).catch(function () {
      restore();
      window.open(url, "_blank");
    });
  });
})();