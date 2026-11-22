/* ==========================================================================
   ARTICLE NAVIGATION
   Two quiet enhancements for the long-form editorial page:

   1. The contents list marks the section currently being read.
   2. A thin line at the top of the page fills as the article is read.

   Neither is required: every contents link is a plain anchor, so the page
   still works with this file blocked. No dependencies.
   ========================================================================== */

(() => {
  "use strict";

  const toc = document.querySelector(".article-toc");
  const progressBar = document.querySelector(".reading-progress-bar");
  const sections = Array.from(
    document.querySelectorAll(".article-body section[id]")
  );

  if (!toc || sections.length === 0) {
    return;
  }

  const details = toc.querySelector(".article-toc-details");
  const links = new Map();

  toc.querySelectorAll('a[href^="#"]').forEach((link) => {
    links.set(link.hash.slice(1), link);
  });

  /* The contents is a collapsible block on small screens and an always-open
     rail from 1200px, where the CSS places it beside the reading column. */
  const wideScreen = window.matchMedia("(min-width: 1200px)");

  const syncContents = () => {
    if (details) {
      details.open = wideScreen.matches;
    }
  };

  syncContents();
  wideScreen.addEventListener("change", syncContents);

  let activeId = "";

  const setActive = (id) => {
    if (id === activeId) {
      return;
    }

    activeId = id;

    links.forEach((link, linkId) => {
      if (linkId === id) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  };

  /* A narrow band near the top of the viewport decides the current section:
     the highlight changes when a heading crosses it, not on every scroll. */
  const visibleSections = new Set();

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          visibleSections.add(entry.target.id);
        } else {
          visibleSections.delete(entry.target.id);
        }
      });

      /* Sections are stacked with no gaps, so at most one is in the band.
         Above the first heading nothing is highlighted. */
      const current = sections.find((section) =>
        visibleSections.has(section.id)
      );

      setActive(current ? current.id : "");
    },
    { rootMargin: "-15% 0px -75% 0px" }
  );

  sections.forEach((section) => observer.observe(section));

  /* Reading progress. Scroll and resize share one requestAnimationFrame
     callback so the bar never does layout work more than once per frame. */
  let updateQueued = false;

  const updateProgress = () => {
    updateQueued = false;

    if (!progressBar) {
      return;
    }

    const page = document.documentElement;
    const scrollable = page.scrollHeight - page.clientHeight;
    const ratio =
      scrollable > 0 ? Math.min(1, Math.max(0, page.scrollTop / scrollable)) : 0;

    progressBar.style.transform = `scaleX(${ratio})`;
  };

  const queueUpdate = () => {
    if (!updateQueued) {
      updateQueued = true;
      requestAnimationFrame(updateProgress);
    }
  };

  window.addEventListener("scroll", queueUpdate, { passive: true });
  window.addEventListener("resize", queueUpdate);

  updateProgress();
})();
