/* ==========================================================================
   THE SIDE PATH — consent.js

   A small, dependency-free consent gate for Google Analytics 4.

   Cloudflare Web Analytics is separate: its beacon is written directly into
   each public page and is not controlled by this file, so it keeps working
   whether Google Analytics is allowed or rejected.

   How it works:
   - Nothing is sent to Google until the visitor presses "Allow Google
     Analytics".
   - The choice is saved in localStorage (with a sessionStorage fallback) and
     is shared by every page on the site.
   - "Google Analytics settings" in the footer reopens the banner so the
     choice can be changed later.
   - Rejecting after accepting sets Google's documented ga-disable flag, sends
     a denied consent update and clears GA cookies, then later page loads do
     not load the tag at all.

   The Measurement ID is the site's GA4 property. Google Tag Manager is not
   used. No custom analytics events are sent.
   ========================================================================== */

(function () {
  "use strict";

  if (window.__sidepathConsentLoaded) {
    return;
  }
  window.__sidepathConsentLoaded = true;

  var MEASUREMENT_ID = "G-4DB010HHMX";
  var STORAGE_KEY = "sidepath-analytics-consent";
  var SESSION_KEY = "sidepath-analytics-consent-session";
  var GA_DISABLE_KEY = "ga-disable-" + MEASUREMENT_ID;

  var memoryPreference = null;
  var gaLoaded = false;
  var banner = null;
  var announcer = null;
  var lastFocused = null;


  /* ------------------------------------------------------------------------
     1. SAVED PREFERENCE
     localStorage can throw when storage is blocked, so every access is
     guarded. If it is unavailable, sessionStorage keeps the choice for the
     current browsing session; otherwise it lives in memory for this page.
     Analytics is never enabled from a guessed or default preference.
     ------------------------------------------------------------------------ */

  function readStore(name, key) {
    try {
      var value = window[name].getItem(key);
      return value === "granted" || value === "denied" ? value : null;
    } catch (error) {
      return null;
    }
  }

  function readPreference() {
    /* A session override exists when localStorage could not save the latest
       choice. It must win over a stale value in localStorage. */
    var override = readStore("sessionStorage", SESSION_KEY);

    if (override) {
      return override;
    }

    var value = readStore("localStorage", STORAGE_KEY);

    if (value) {
      return value;
    }

    return memoryPreference;
  }

  function savePreference(value) {
    memoryPreference = value;

    try {
      window.localStorage.setItem(STORAGE_KEY, value);

      try {
        window.sessionStorage.removeItem(SESSION_KEY);
      } catch (error) {
        /* The saved localStorage value is authoritative. */
      }

      return;
    } catch (error) {
      /* Fall through to the session-only store. */
    }

    try {
      window.sessionStorage.setItem(SESSION_KEY, value);
    } catch (error) {
      /* The choice still applies to this page. */
    }
  }


  /* ------------------------------------------------------------------------
     2. GOOGLE ANALYTICS 4
     Basic consent mode: the gtag.js file is only requested after an explicit
     acceptance. The consent defaults are queued before the tag is appended,
     so the tag cannot collect before the granted update is processed.
     ------------------------------------------------------------------------ */

  function loadAnalytics() {
    if (gaLoaded || document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
      gaLoaded = true;
      reenableAnalytics();
      return;
    }

    gaLoaded = true;
    window[GA_DISABLE_KEY] = false;

    window.dataLayer = window.dataLayer || [];

    if (typeof window.gtag !== "function") {
      window.gtag = function () {
        window.dataLayer.push(arguments);
      };
    }

    window.gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied"
    });

    window.gtag("consent", "update", {
      analytics_storage: "granted"
    });

    window.gtag("js", new Date());
    window.gtag("config", MEASUREMENT_ID);

    var script = document.createElement("script");
    script.async = true;
    script.src =
      "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID;
    document.head.appendChild(script);
  }

  /* Re-enabling in the same page load must not add a second tag or a second
     configuration call. It only lifts the opt-out and restores consent. */
  function reenableAnalytics() {
    window[GA_DISABLE_KEY] = false;

    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", {
        analytics_storage: "granted"
      });
    }
  }

  function disableAnalytics() {
    window[GA_DISABLE_KEY] = true;

    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        analytics_storage: "denied"
      });
    }

    clearAnalyticsCookies();
  }

  /* Best-effort removal of the GA4 cookies for the current host. Browsers
     only delete a cookie when its path and domain match, so both the root and
     current paths, and the bare and dotted host names, are tried. */
  function clearAnalyticsCookies() {
    if (!document.cookie) {
      return;
    }

    var host = window.location.hostname;
    var domains = ["", host, "." + host];
    var paths = ["/", window.location.pathname];
    var expires = "expires=Thu, 01 Jan 1970 00:00:00 GMT";

    document.cookie.split(";").forEach(function (cookie) {
      var name = cookie.split("=")[0].trim();

      if (name !== "_ga" && name.indexOf("_ga_") !== 0) {
        return;
      }

      paths.forEach(function (path) {
        domains.forEach(function (domain) {
          document.cookie =
            name +
            "=; " +
            expires +
            "; Max-Age=0; path=" +
            path +
            (domain ? "; domain=" + domain : "") +
            "; SameSite=Lax";
        });
      });
    });
  }


  /* ------------------------------------------------------------------------
     3. BANNER
     The markup is created once by this file so every page that loads it shares
     exactly the same copy and controls. Allow and Reject use the same styling.
     The copy makes clear that the choice covers Google Analytics only; the
     Cloudflare beacon runs independently of this banner.
     ------------------------------------------------------------------------ */

  function createBanner() {
    banner = document.createElement("div");
    banner.className = "consent-banner";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-labelledby", "consent-title");
    banner.setAttribute("aria-describedby", "consent-text consent-ga-text");
    banner.setAttribute("tabindex", "-1");
    banner.hidden = true;

    banner.innerHTML =
      '<div class="consent-inner">' +
        '<div class="consent-copy">' +
          '<h2 class="consent-title" id="consent-title">Your privacy matters</h2>' +
          '<p class="consent-text" id="consent-text">The Side Path uses Cloudflare Web Analytics to understand general website usage and performance through a privacy-focused analytics approach that does not use analytics cookies.</p>' +
          '<p class="consent-text" id="consent-ga-text">With your permission, we also use Google Analytics to collect additional website usage information and better understand how visitors interact with our content.</p>' +
          '<p class="consent-status" data-consent-status hidden></p>' +
        '</div>' +
        '<div class="consent-actions">' +
          '<button type="button" class="consent-button" data-consent-accept>Allow Google Analytics</button>' +
          '<button type="button" class="consent-button" data-consent-reject>Reject Google Analytics</button>' +
          '<a class="consent-privacy-link" href="/privacy.html">Privacy Policy</a>' +
          '<button type="button" class="consent-close-link" data-consent-close hidden>Close</button>' +
        '</div>' +
      '</div>';

    /* The banner is placed just before the header instead of at the end of
       the body, so a keyboard visitor reaches Allow and Reject early: right
       after the skip link, before the page itself. It stays a non-modal
       region and never takes focus on its own. */
    var header = document.querySelector("body > header");

    if (header) {
      document.body.insertBefore(banner, header);
    } else {
      document.body.appendChild(banner);
    }

    announcer = document.createElement("p");
    announcer.className = "consent-visually-hidden";
    announcer.setAttribute("role", "status");
    announcer.setAttribute("aria-live", "polite");
    document.body.appendChild(announcer);

    banner
      .querySelector("[data-consent-accept]")
      .addEventListener("click", function () {
        choose("granted");
      });

    banner
      .querySelector("[data-consent-reject]")
      .addEventListener("click", function () {
        choose("denied");
      });

    banner
      .querySelector("[data-consent-close]")
      .addEventListener("click", function () {
        hideBanner();
        restoreFocus();
      });

    if (typeof window.ResizeObserver === "function") {
      new window.ResizeObserver(measureBanner).observe(banner);
    }

    window.addEventListener("resize", measureBanner);
  }

  function updateBannerState() {
    var preference = readPreference();
    var status = banner.querySelector("[data-consent-status]");
    var close = banner.querySelector("[data-consent-close]");

    if (preference) {
      status.hidden = false;
      status.textContent =
        preference === "granted"
          ? "Current setting: Google Analytics allowed. This choice does not affect Cloudflare Web Analytics."
          : "Current setting: Google Analytics rejected. Cloudflare Web Analytics still operates on this site.";
      close.hidden = false;
    } else {
      status.hidden = true;
      status.textContent = "";
      close.hidden = true;
    }
  }

  function showBanner(fromSettings) {
    if (!banner) {
      return;
    }

    if (fromSettings) {
      lastFocused = document.activeElement;
    }

    updateBannerState();
    banner.hidden = false;
    document.body.classList.add("consent-banner-open");
    measureBanner();

    if (fromSettings) {
      banner.focus();
    }
  }

  function hideBanner() {
    if (!banner) {
      return;
    }

    banner.hidden = true;
    document.body.classList.remove("consent-banner-open");
    document.documentElement.style.removeProperty("--consent-banner-height");
  }

  function measureBanner() {
    if (!banner || banner.hidden) {
      return;
    }

    document.documentElement.style.setProperty(
      "--consent-banner-height",
      banner.offsetHeight + "px"
    );
  }

  function restoreFocus() {
    if (lastFocused && document.contains(lastFocused)) {
      lastFocused.focus();
    }

    lastFocused = null;
  }

  function announce(message) {
    if (!announcer) {
      return;
    }

    announcer.textContent = "";

    window.setTimeout(function () {
      announcer.textContent = message;
    }, 100);
  }


  /* ------------------------------------------------------------------------
     4. CHOICES
     ------------------------------------------------------------------------ */

  function choose(value) {
    savePreference(value);

    if (value === "granted") {
      loadAnalytics();
    } else {
      disableAnalytics();
    }

    hideBanner();

    announce(
      value === "granted"
        ? "Google Analytics allowed. Cloudflare Web Analytics is not affected."
        : "Google Analytics rejected. Cloudflare Web Analytics is not affected."
    );

    restoreFocus();
  }


  /* ------------------------------------------------------------------------
     5. FOOTER SETTINGS AND CROSS-TAB CHANGES
     ------------------------------------------------------------------------ */

  function wireSettingsButtons() {
    document.querySelectorAll("[data-consent-settings]").forEach(function (button) {
      button.addEventListener("click", function () {
        showBanner(true);
      });
    });
  }

  function handleStorageChange(event) {
    if (event.key !== STORAGE_KEY) {
      return;
    }

    var value =
      event.newValue === "granted" || event.newValue === "denied"
        ? event.newValue
        : null;

    memoryPreference = value;

    /* Keep the session override in step with a change made in another tab. */
    try {
      if (value) {
        window.sessionStorage.setItem(SESSION_KEY, value);
      } else {
        window.sessionStorage.removeItem(SESSION_KEY);
      }
    } catch (error) {
      /* The in-memory value still applies to this page. */
    }

    if (value === "granted") {
      loadAnalytics();
      hideBanner();
    } else if (value === "denied") {
      disableAnalytics();
      hideBanner();
    } else {
      showBanner(false);
    }
  }


  /* ------------------------------------------------------------------------
     6. START
     ------------------------------------------------------------------------ */

  function init() {
    createBanner();
    wireSettingsButtons();

    var preference = readPreference();

    if (preference === "granted") {
      loadAnalytics();
    } else if (preference === "denied") {
      window[GA_DISABLE_KEY] = true;
      clearAnalyticsCookies();
    } else {
      showBanner(false);
    }

    window.addEventListener("storage", handleStorageChange);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
