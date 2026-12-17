(() => {
  const key = "sejun-portfolio-theme";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const isTheme = value => value === "light" || value === "dark";
  const localPreview = location.protocol === "file:";
  let choice = localPreview && new URL(location.href).searchParams.get("theme");
  try {
    if (!isTheme(choice)) choice = localStorage.getItem(key);
  } catch { /* System preference still works with storage disabled. */ }

  function render() {
    const dark = isTheme(choice) ? choice === "dark" : system.matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]').content = dark ? "#111214" : "#f8f7f3";
    const toggle = document.querySelector(".theme-toggle");
    if (toggle) {
      toggle.hidden = false;
      toggle.setAttribute("aria-pressed", String(dark));
    }
  }

  render();
  system.addEventListener("change", render);
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) {
      choice = event.newValue;
      render();
    }
  });
  document.addEventListener("DOMContentLoaded", () => {
    render();
    document.querySelector(".theme-toggle").addEventListener("click", () => {
      choice = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem(key, choice); } catch { /* Keep the current page preference. */ }
      if (localPreview) {
        const url = new URL(location.href);
        url.searchParams.set("theme", choice);
        history.replaceState(null, "", url);
      }
      render();
    });
    if (localPreview) document.addEventListener("click", event => {
      const link = event.target.closest("a[href]");
      if (!link || !isTheme(choice) || link.getAttribute("href").startsWith("#")) return;
      const url = new URL(link.href);
      if (url.protocol === "file:" && url.pathname.endsWith(".html")) {
        url.searchParams.set("theme", choice);
        link.href = url.href;
      }
    }, true);
  });
})();
