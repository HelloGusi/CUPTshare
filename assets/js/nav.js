(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll(".site-nav a[data-anchor]"));
  if (!links.length) return;
  var homePath = links[0].getAttribute("href").split("#")[0];
  var isHome = location.pathname === homePath || location.pathname === homePath + "index.html";

  function setActive(id) {
    links.forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-anchor") === id);
    });
  }

  if (isHome) {
    links.forEach(function (a) {
      a.addEventListener("click", function (e) {
        var id = a.getAttribute("data-anchor");
        var target = document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        history.replaceState(null, "", "#" + id);
        setActive(id);
      });
    });
    var sections = links.map(function (a) { return document.getElementById(a.getAttribute("data-anchor")); }).filter(Boolean);
    function onScroll() {
      var line = window.scrollY + window.innerHeight * 0.3;
      var current = sections[0] ? sections[0].id : null;
      sections.forEach(function (s) { if (s.offsetTop <= line) current = s.id; });
      setActive(current);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
})();