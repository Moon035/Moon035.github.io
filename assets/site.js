(() => {
  "use strict";

  const filters = document.querySelector(".filters");
  if (filters) {
    const buttons = [...filters.querySelectorAll("[data-filter]")];
    const rows = [...document.querySelectorAll(".project-row")];
    const status = document.getElementById("filter-status");
    const valid = new Set(buttons.map(button => button.dataset.filter));

    function renderFilter() {
      const requested = location.hash.split("/")[1];
      const active = location.hash.startsWith("#projects/") && valid.has(requested) ? requested : "all";
      let count = 0;
      for (const button of buttons) {
        button.setAttribute("aria-pressed", String(button.dataset.filter === active));
      }
      for (const row of rows) {
        row.hidden = active !== "all" && !row.dataset.categories.split(" ").includes(active);
        if (!row.hidden) count++;
        const link = row.querySelector("[data-project-link]");
        const path = link.getAttribute("href").split("?")[0];
        link.setAttribute("href", active === "all" ? path : path + "?field=" + encodeURIComponent(active));
      }
      status.textContent = count + (count === 1 ? " project shown." : " projects shown.");
    }

    filters.hidden = false;
    filters.addEventListener("click", event => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      const key = button.dataset.filter;
      location.hash = key === "all" ? "projects" : "projects/" + key;
    });
    function applyLocation() {
      renderFilter();
      if (location.hash.startsWith("#projects/")) document.getElementById("projects").scrollIntoView();
    }
    window.addEventListener("hashchange", applyLocation);
    window.addEventListener("pageshow", applyLocation);
    applyLocation();
  } else {
    const field = new URLSearchParams(location.search).get("field");
    if (field && /^[a-z]+$/.test(field)) {
      document.querySelectorAll("[data-index-link]").forEach(link => {
        link.setAttribute("href", link.getAttribute("href").split("#")[0] + "#projects/" + field);
      });
    }
  }

  const siteRoot = new URL("../", document.currentScript.src);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const previews = new Set();
  const visiblePreviews = new Set();

  function updatePlayback(video) {
    const shouldPlay = visiblePreviews.has(video) && !document.hidden &&
      !reducedMotion.matches && !video.closest("[hidden]");
    video.autoplay = shouldPlay;
    if (shouldPlay && video.paused) {
      // The poster remains available when the browser blocks autoplay.
      video.play().catch(() => {});
    } else if (!shouldPlay && !video.paused) {
      video.pause();
    }
  }

  const previewObserver = "IntersectionObserver" in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.1) visiblePreviews.add(entry.target);
      else visiblePreviews.delete(entry.target);
      updatePlayback(entry.target);
    }
  }, {threshold: [0, 0.1]});

  function observePreview(video) {
    previews.add(video);
    if (previewObserver) previewObserver.observe(video);
    else visiblePreviews.add(video);
    updatePlayback(video);
  }

  document.querySelectorAll(".phy-study video").forEach(observePreview);
  const zoom = document.querySelector(".phy-zoom");
  if (zoom && typeof zoom.showModal === "function") {
    const largeImage = zoom.querySelector("img");
    zoom.closest("article").addEventListener("click", event => {
      const link = event.target.closest("a");
      const photo = link?.querySelector("img");
      if (!photo || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      largeImage.src = link.href;
      largeImage.alt = photo.alt;
      zoom.showModal();
    });
    zoom.addEventListener("click", event => {
      if (event.target === zoom) zoom.close();
    });
    zoom.addEventListener("close", () => largeImage.removeAttribute("src"));
  }

  document.addEventListener("visibilitychange", () => previews.forEach(updatePlayback));
  window.addEventListener("hashchange", () => previews.forEach(updatePlayback));
  reducedMotion.addEventListener("change", () => {
    for (const video of previews) {
      updatePlayback(video);
      if (reducedMotion.matches && video.poster && video.currentTime > 0) video.load();
    }
  });

  async function mediaIndex() {
    if (location.protocol === "file:") return null;
    try {
      const response = await fetch(new URL("media/index.json", siteRoot));
      if (!response.ok) return null;
      const paths = await response.json();
      return new Set(paths.map(path => new URL(path, siteRoot).href));
    } catch {
      // Plain static hosts can discover files directly without a Jekyll-built index.
      return null;
    }
  }

  function loadFigure(figure, available) {
    const frame = figure.querySelector(".media-surface");
    const caption = figure.querySelector("figcaption");
    const isPreview = figure.matches(".row-media[data-kind='video']");
    let media = frame.firstElementChild;

    function clearFrame() {
      if (isPreview) {
        if (previewObserver) previewObserver.unobserve(media);
        previews.delete(media);
        visiblePreviews.delete(media);
        if (media.poster) {
          const still = new Image();
          still.alt = figure.dataset.alt;
          still.addEventListener("error", () => {
            frame.replaceChildren();
            figure.setAttribute("aria-hidden", "true");
            if (caption) caption.hidden = true;
          }, {once: true});
          still.src = media.poster;
          frame.replaceChildren(still);
          figure.removeAttribute("aria-hidden");
          if (caption) caption.hidden = false;
          return;
        }
      }
      frame.replaceChildren();
      figure.setAttribute("aria-hidden", "true");
      if (caption) caption.hidden = true;
    }

    if (media) {
      media.addEventListener("error", clearFrame, {once: true});
      if ((media.tagName === "IMG" && media.complete && !media.naturalWidth) || media.error) clearFrame();
      else if (isPreview) observePreview(media);
      return;
    }
    const url = new URL(figure.dataset.media, document.baseURI);
    if (available && !available.has(url.href)) return;

    const video = figure.dataset.kind === "video";
    media = document.createElement(video ? "video" : "img");
    if (video) {
      media.controls = !isPreview;
      media.playsInline = true;
      if (isPreview) {
        media.defaultMuted = true;
        media.muted = true;
        media.loop = true;
        media.setAttribute("disablepictureinpicture", "");
        media.setAttribute("disableremoteplayback", "");
      }
      media.preload = "metadata";
      media.setAttribute("aria-label", figure.dataset.alt);
      const poster = new URL(url);
      poster.pathname = poster.pathname.replace(/\.[^.]+$/, ".jpg");
      if (available && available.has(poster.href)) media.poster = poster.href;
      const subtitles = new URL(url);
      subtitles.pathname = subtitles.pathname.replace(/\.[^.]+$/, ".vtt");
      if (available && available.has(subtitles.href)) {
        const track = document.createElement("track");
        Object.assign(track, {kind: "captions", srclang: "en", label: "English", src: subtitles.href});
        media.append(track);
      }
    } else {
      media.alt = figure.dataset.alt;
    }
    media.addEventListener(video ? "loadedmetadata" : "load", () => {
      frame.replaceChildren(media);
      figure.removeAttribute("aria-hidden");
      if (caption) caption.hidden = false;
      if (isPreview) observePreview(media);
    }, {once: true});
    media.addEventListener("error", clearFrame, {once: true});
    media.src = url.href;
  }

  async function startSlideshow(container) {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ready = await Promise.all(Array.from(container.children, async slide => {
      const image = slide.querySelector("img");
      if (!image) return null;
      image.loading = "eager";
      try {
        await image.decode();
        return slide;
      } catch {
        return null;
      }
    }));
    const slides = ready.filter(Boolean);
    if (!slides.length) return;
    let index = 0;
    slides[index].classList.add("current-photo");
    if (slides.length < 2) return;

    async function advance() {
      if (!document.hidden && !motion.matches) {
        const current = slides[index];
        index = (index + 1) % slides.length;
        const next = slides[index];
        next.classList.add("incoming-photo");
        const fade = next.animate([{ opacity: 0 }, { opacity: 1 }],
                                  { duration: 1000, easing: "ease-in-out", fill: "forwards" });
        await fade.finished;
        next.classList.add("current-photo");
        current.classList.remove("current-photo");
        next.classList.remove("incoming-photo");
        fade.cancel();
      }
      window.setTimeout(advance, 4000);
    }
    window.setTimeout(advance, 4000);
  }
  document.querySelectorAll(".experience-slideshow").forEach(startSlideshow);

  const figures = [...document.querySelectorAll("[data-media]")];
  const waiting = figures.filter(figure => !figure.querySelector("img, video"));
  figures.filter(figure => !waiting.includes(figure)).forEach(figure => loadFigure(figure, null));
  if (waiting.length) mediaIndex().then(available => waiting.forEach(figure => loadFigure(figure, available)));
  if ("IntersectionObserver" in window && matchMedia("(prefers-reduced-motion: no-preference)").matches) {
    // Re-arm only when scrolling back above a section.
    const entryInset = Math.round(Math.min(190, window.innerHeight * .22));
    const sections = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const group = entry.target.querySelector("[data-section-reveal]");
        if (entry.isIntersecting) {
          group.classList.remove("section-ready");
          group.classList.add("section-entered");
        } else if (entry.boundingClientRect.top >= entry.rootBounds.bottom) {
          group.classList.remove("section-entered");
          group.classList.add("section-ready");
        }
      }
    }, {rootMargin: `0px 0px -${entryInset}px 0px`});
    document.querySelectorAll("[data-section-trigger]").forEach(section => {
      if (section.getBoundingClientRect().top >= window.innerHeight - entryInset) {
        section.querySelector("[data-section-reveal]").classList.add("section-ready");
      }
      sections.observe(section);
    });
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("scroll-reveal");
        observer.unobserve(entry.target);
      }
    }, {rootMargin: "0px 0px -5% 0px"});
    document.querySelectorAll(".resume .experience > div, .resume .tool-list > div, .story-section").forEach(element => {
      observer.observe(element);
    });
  }
})();
