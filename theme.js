/* ==========================================================================
   THE SIDE PATH — theme.js

   Shared by the homepage and the editorial article page. It decides which
   colour theme to show and remembers a manual choice.

   Order of preference:
   1. A saved choice in localStorage: "light", "dark", or "system", which
      keeps following the operating system.
   2. The operating system setting (prefers-color-scheme).

   The file is loaded in the <head> without "defer", before the stylesheet,
   so the data-theme attribute is in place before the page paints. The
   catalogue's script.js is separate and only runs on the homepage.
   ========================================================================== */

(function () {
  "use strict";

  var STORAGE_KEY = "sidepath-theme";
  var root = document.documentElement;
  var systemTheme = window.matchMedia("(prefers-color-scheme: dark)");


  /* ------------------------------------------------------------------------
     1. PREFERENCES
     localStorage can throw when storage is blocked (for example in some
     private modes), so every access is guarded.
     ------------------------------------------------------------------------ */

  function readPreference() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === "light" || saved === "dark" || saved === "system"
        ? saved
        : null;
    } catch (error) {
      return null;
    }
  }

  function savePreference(theme) {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      /* The theme still applies for this visit, it just is not remembered. */
    }
  }

  function systemPreference() {
    return systemTheme.matches ? "dark" : "light";
  }

  /* "system" is a standing instruction rather than a colour, so it is
     resolved afresh every time: anything that is not an explicit light or
     dark choice follows the operating system, which is also what a first
     visit does while nothing is stored. */
  function resolveTheme(preference) {
    return preference === "light" || preference === "dark"
      ? preference
      : systemPreference();
  }


  /* ------------------------------------------------------------------------
     2. APPLYING THE THEME
     The theme lives on <html data-theme="...">. CSS reads that attribute and
     swaps its palette tokens. Every theme option is kept in sync from here.
     ------------------------------------------------------------------------ */

  var THEME_LABELS = {
    light: "Light theme",
    dark: "Dark theme",
    system: "Match system theme"
  };

  /* Which button is highlighted. An explicit choice highlights itself, but an
     empty store means "follow the system and show the look that is actually
     on screen", so the third button stays quiet until it is chosen. */
  function pressedOption(preference) {
    if (
      preference === "light" ||
      preference === "dark" ||
      preference === "system"
    ) {
      return preference;
    }

    return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  /* The buttons report the state rather than a stored string, while
     <html data-theme> always holds the resolved "light" or "dark" value that
     the stylesheet reads. */
  function updateToggles(choice) {
    var options = document.querySelectorAll("[data-theme-value]");

    options.forEach(function (option) {
      var value = option.getAttribute("data-theme-value");
      var isActive = value === choice;
      var label = THEME_LABELS[value] || "Theme";

      option.setAttribute("aria-label", label);
      option.setAttribute("aria-pressed", isActive ? "true" : "false");
      option.setAttribute("title", label);
    });
  }

  function applyTheme(preference) {
    root.setAttribute("data-theme", resolveTheme(preference));
    updateToggles(pressedOption(preference));
  }


  /* ------------------------------------------------------------------------
     3. RESOLVE THE STARTING THEME
     The stored choice may be light, dark, "system", or nothing at all;
     applyTheme resolves the colour and highlights the button that matches.
     ------------------------------------------------------------------------ */

  applyTheme(readPreference());


  /* ------------------------------------------------------------------------
     4. WIRE UP THE THEME OPTIONS
     The switcher ships with the "hidden" attribute so it never appears as a
     dead control when JavaScript is unavailable. Each button stores its own
     choice — light, dark, or follow the system — and aria-pressed exposes
     the button that matches the current state.
     ------------------------------------------------------------------------ */

  function wireToggles() {
    updateToggles(pressedOption(readPreference()));

    var switchers = document.querySelectorAll("[data-theme-toggle]");

    switchers.forEach(function (switcher) {
      switcher.hidden = false;
    });

    var options = document.querySelectorAll("[data-theme-value]");

    options.forEach(function (option) {
      option.addEventListener("click", function () {
        var choice = option.getAttribute("data-theme-value");

        if (choice !== "light" && choice !== "dark" && choice !== "system") {
          return;
        }

        savePreference(choice);
        applyTheme(choice);
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wireToggles);
  } else {
    wireToggles();
  }


  /* ------------------------------------------------------------------------
     5. FOLLOW LATER CHANGES
     - The operating system theme matters while the visitor is following the
       system: either nothing is stored yet, or "system" was chosen.
     - The storage event keeps a second open tab in sync.
     ------------------------------------------------------------------------ */

  function handleSystemChange() {
    var preference = readPreference();

    if (preference === null || preference === "system") {
      applyTheme("system");
    }
  }

  if (typeof systemTheme.addEventListener === "function") {
    systemTheme.addEventListener("change", handleSystemChange);
  } else if (typeof systemTheme.addListener === "function") {
    systemTheme.addListener(handleSystemChange);
  }

  window.addEventListener("storage", function (event) {
    if (event.key !== STORAGE_KEY) {
      return;
    }

    applyTheme(readPreference());
  });
})();
