/* ==========================================================================
   FBA Enterprise ERP — Global Branding / Theme Engine
   --------------------------------------------------------------------------
   super-admin/institution-setup.html writes ONE row to the `institutions`
   table and calls it "the single source of truth ... applied live to every
   module, dashboard, form, printout and login screen". This file is what
   actually makes that true: loaded on every page (right after app.js), it
   reads that row and applies it — brand colors, name, motto, logo,
   favicon, address, maintenance notice — instead of Institution Setup only
   updating its own on-page preview.

   Strategy (plain multi-page site, no build step / no SSR):
     1. Paint instantly from a same-tab sessionStorage cache (if any) so
        repeat page loads never flash default branding while the network
        request is in flight.
     2. Fetch the live row from Supabase in the background, re-apply it,
        and refresh the cache — branding is at most one page-load behind
        reality, and instant on every load after that.
     3. Expose window.FBA.applyInstitutionTheme(row) and
        window.FBA.refreshInstitutionTheme() so institution-setup.html can
        push a freshly-saved row live on ITS OWN page immediately after
        Save & Apply, with no reload required.

   Depends on js/supabase-config.js (window.sb) having already run.
   Safe to include on pages before sign-in (e.g. login.html) — it only
   touches the public `institutions` row, never anything user-specific.
   ========================================================================== */
(function () {
  "use strict";
  window.FBA = window.FBA || {};

  var CACHE_KEY = "fba_institution_theme_v1";
  var STYLE_TAG_ID = "fba-theme-override";
  var INSTITUTION_ID = "00000000-0000-0000-0000-000000000001";

  var DEFAULTS = {
    name: "F. Bambayan Academy",
    short_code: "KPHS",
    motto: "Knowledge is Power",
    address: "Kolba City, Kolahun District, Lofa County",
    logo_url: "",
    favicon_url: "",
    color_primary: "#1575a8",
    color_gold: "#2482d9",
    color_navy: "#0d2130",
    maintenance_mode: false,
    maintenance_message: ""
  };

  // ------------------------------------------------------------------------
  // Color math (same algorithm institution-setup.html uses for its own
  // live preview, so what Super Admin sees while editing is exactly what
  // every other page will render).
  // ------------------------------------------------------------------------
  function shade(hex, percent) {
    try {
      hex = String(hex || "").replace("#", "");
      if (hex.length === 3) hex = hex.split("").map(function (c) { return c + c; }).join("");
      if (!/^[0-9A-Fa-f]{6}$/.test(hex)) return "#" + hex;
      var num = parseInt(hex, 16);
      var r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
      r = Math.max(0, Math.min(255, Math.round(r + (percent < 0 ? r : 255 - r) * percent)));
      g = Math.max(0, Math.min(255, Math.round(g + (percent < 0 ? g : 255 - g) * percent)));
      b = Math.max(0, Math.min(255, Math.round(b + (percent < 0 ? b : 255 - b) * percent)));
      return "#" + [r, g, b].map(function (v) { return v.toString(16).padStart(2, "0"); }).join("");
    } catch (e) {
      return hex;
    }
  }

  function cssVarsFor(row) {
    var primary = row.color_primary || DEFAULTS.color_primary;
    var gold = row.color_gold || DEFAULTS.color_gold;
    var navy = row.color_navy || DEFAULTS.color_navy;
    return {
      "--crimson-deep": shade(primary, -0.32),
      "--crimson": primary,
      "--crimson-bright": shade(primary, 0.22),
      "--gold": gold,
      "--gold-deep": shade(gold, -0.28),
      "--gold-light": shade(gold, 0.42),
      "--navy": navy,
      "--navy-2": shade(navy, 0.18),
      "--navy-3": shade(navy, 0.32)
    };
  }

  /** Injects/updates a <style> tag appended last in <head>, so it wins the
   *  cascade over each page's own inline :root token block without needing
   *  !important or touching 100+ files' CSS. Safe to call before <body>
   *  exists — only touches <head>. */
  function applyStyleOverride(row) {
    var vars = cssVarsFor(row);
    var css = ":root{" + Object.keys(vars).map(function (k) { return k + ":" + vars[k] + ";"; }).join("") + "}";
    var tag = document.getElementById(STYLE_TAG_ID);
    if (!tag) {
      tag = document.createElement("style");
      tag.id = STYLE_TAG_ID;
      document.head.appendChild(tag);
    }
    tag.textContent = css;
  }

  function applyFavicon(url) {
    if (!url) return;
    var link = document.querySelector('link[rel="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = url;
  }

  function applyTitle(name) {
    if (!name || !document.title) return;
    document.title = document.title.replace(/F\.\s?Bambayan Academy/i, name);
  }

  // ------------------------------------------------------------------------
  // DOM-dependent application (name/motto/logo/address text + maintenance
  // banner). Deferred to DOMContentLoaded because this script runs near the
  // top of <body>, before the topbar/sidebar markup below it has parsed.
  // ------------------------------------------------------------------------
  function onReady(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  function setText(selector, value) {
    if (value === undefined || value === null) return;
    document.querySelectorAll(selector).forEach(function (el) { el.textContent = value; });
  }
  function setImgSrc(selector, value) {
    if (!value) return;
    document.querySelectorAll(selector).forEach(function (el) { el.src = value; });
  }

  function applyMaintenanceBanner(row) {
    if (!row || !row.maintenance_mode) {
      var existing = document.getElementById("fbaMaintenanceBanner");
      if (existing) existing.remove();
      return;
    }
    // Super Admins/ICT must always be able to reach the auth flow during
    // maintenance — never gate or banner-spam the sign-in pages themselves.
    if (/\/(login|otp-verification|forgot-password)\.html$/i.test(location.pathname)) return;
    if (document.getElementById("fbaMaintenanceBanner")) return; // already shown

    var slot = document.getElementById("maintenanceBannerSlot");
    var host = slot || document.querySelector(".content") || document.body;

    var bar = document.createElement("div");
    bar.id = "fbaMaintenanceBanner";
    bar.setAttribute("style",
      "display:flex;align-items:center;gap:12px;padding:12px 20px;" +
      "margin:" + (slot ? "0 0 16px" : "0") + ";" +
      "background:#d2e7fb;border:1px solid #a1c7ea;" +
      "border-radius:" + (slot ? "14px" : "0") + ";" +
      "font:600 13px Inter,sans-serif;color:#123047;");
    bar.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'style="flex:none;color:#1a63a8;"><path d="M12 9v4M12 17h.01"/>' +
      '<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>' +
      "<span><b>Maintenance Mode is ON.</b> " +
      (row.maintenance_message ? String(row.maintenance_message) : "Some areas of the system may be temporarily unavailable.") +
      "</span>";

    if (slot) slot.appendChild(bar);
    else host.insertBefore(bar, host.firstChild);
  }

  function applyDomBranding(row) {
    setText(".js-inst-name", row.name);
    setText(".js-inst-motto", row.motto);
    setText(".js-inst-address", row.address);
    setImgSrc(".js-inst-logo", row.logo_url);
    // Common app-shell hooks (topbar/sidebar crest + school name), covering
    // pages that predate the .js-inst-* convention above.
    setText(".school-brand .sb-t2", row.name);
    setText(".brand-text .k2", row.name);
    if (row.logo_url) {
      setImgSrc(".school-brand > img", row.logo_url);
      setImgSrc(".brand > img", row.logo_url);
    }
    applyMaintenanceBanner(row);
  }

  /** Applies a full institution row to the current page: colors immediately
   *  (safe pre-body), everything else once the DOM is ready. Exposed so
   *  institution-setup.html can push a freshly-saved row live instantly. */
  function applyInstitutionTheme(row) {
    row = Object.assign({}, DEFAULTS, row || {});
    applyStyleOverride(row);
    applyFavicon(row.favicon_url || row.logo_url);
    applyTitle(row.name);
    onReady(function () { applyDomBranding(row); });
    window.FBA.institution = row;
  }
  window.FBA.applyInstitutionTheme = applyInstitutionTheme;

  function readCache() {
    try {
      var raw = sessionStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function writeCache(row) {
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(row)); } catch (e) { /* storage unavailable — theme still applies, just re-fetches next load */ }
  }

  /** Re-fetches the live institutions row and re-applies it on THIS page.
   *  Runs automatically on every load; institution-setup.html also calls
   *  this right after a successful save so "Save & Apply" is visibly
   *  instant on the page that just saved it. */
  window.FBA.refreshInstitutionTheme = function refreshInstitutionTheme() {
    if (!window.sb) return Promise.resolve(null);
    return window.sb.from("institutions").select("*").eq("id", INSTITUTION_ID).maybeSingle()
      .then(function (res) {
        if (res.error) throw res.error;
        var row = res.data || DEFAULTS;
        writeCache(row);
        applyInstitutionTheme(row);
        return row;
      })
      .catch(function (err) {
        console.warn("[FBA theme-engine] could not load live institution branding — keeping cached/default", err);
        return null;
      });
  };

  // 1. Paint instantly from cache (or defaults) — no flash on repeat visits.
  applyInstitutionTheme(readCache() || DEFAULTS);
  // 2. Refresh from the database in the background.
  window.FBA.refreshInstitutionTheme();
})();
