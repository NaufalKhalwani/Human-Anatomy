(function () {
  try {
    var saved = localStorage.getItem("anatomy-atlas-theme");
    if (saved === "light" || saved === "dark") {
      document.documentElement.setAttribute("data-theme", saved);
    }
  } catch (e) {}
})();
