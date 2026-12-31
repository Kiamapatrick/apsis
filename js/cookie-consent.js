/* ============================================================
   APSIS Business Consulting – cookie-consent.js
   Lightweight cookie consent and Google Analytics control.

   Features:
   - First-visit banner at bottom of screen (no consent yet)
   - Choices: Accept all, Reject optional, Cookie settings
   - Persistent preference stored in localStorage (key: apsis_cookie_consent)
   - GA4 only loads after explicit analytics consent
   - Settings modal reopenable from footer link
   - Consent withdrawal stops GA4 and removes accessible GA4 cookies
   ============================================================ */

(function () {
    'use strict';

    /* ── Configuration ───────────────────────────────────── */

    var STORAGE_KEY = 'apsis_cookie_consent';
    var CONSENT_VERSION = 1;
    var GA_MEASUREMENT_ID = 'G-0XYDE82RS6';

    var CONSENT_KEYS = {
        hasConsented: 'hasConsented',
        analytics: 'analytics',
        version: 'version',
        timestamp: 'timestamp'
    };

    /* ── State ───────────────────────────────────────────── */

    var consent = {
        hasConsented: false,
        analytics: false,
        version: CONSENT_VERSION,
        timestamp: null
    };

    var bannerEl = null;
    var settingsModalEl = null;
    var settingsOverlayEl = null;
    var settingsWired = false;

    /* ── Storage helpers ─────────────────────────────────── */

    function storageAvailable(type) {
        try {
            var storage = window[type];
            var x = '__storage_test__';
            storage.setItem(x, x);
            storage.removeItem(x);
            return true;
        } catch (e) {
            return false;
        }
    }

    var canUseLocalStorage = storageAvailable('localStorage');

    function loadConsent() {
        if (!canUseLocalStorage) return false;
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return false;
            var parsed = JSON.parse(raw);
            if (!parsed || parsed.version !== CONSENT_VERSION || parsed.hasConsented !== true) return false;
            consent = {
                hasConsented: true,
                analytics: parsed.analytics === true,
                version: parsed.version,
                timestamp: parsed.timestamp || null
            };
            return true;
        } catch (e) {
            return false;
        }
    }

    function saveConsent() {
        if (!canUseLocalStorage) return;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
        } catch (e) {
            // Storage quota exceeded or similar – silently ignore
        }
    }

    /* ── GA4 cookie cleanup ────────────────────────────────

       When a visitor withdraws analytics consent, we attempt to
       remove first-party cookies that GA4 may have set. GA4 cookie
       names start with _ga or _ga_ (e.g. _ga, _ga_XXXXXXXXXX).
       We cannot know the exact container suffix in advance, so we
       scan document.cookie for anything starting with _ga.
    ── */

    function removeGACookies() {
        var cookies = document.cookie.split(';');
        cookies.forEach(function (cookie) {
            var trimmed = cookie.trim();
            var eqIndex = trimmed.indexOf('=');
            if (eqIndex === -1) return;
            var name = trimmed.slice(0, eqIndex);
            if (name === '_ga' || name.slice(0, 4) === '_ga_') {
                // Remove for current path and domain root
                document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
                document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=' + window.location.hostname;
            }
        });
    }

    /* ── GA4 disable flag ────────────────────────────────────

       Google's documented mechanism to stop an already-loaded
       Google tag from sending analytics data:

         window['ga-disable-G-0XYDE82RS6'] = true;

       We set this whenever analytics consent is denied or
       withdrawn, and clear it when analytics is accepted.
    ── */

    var GA_DISABLE_KEY = 'ga-disable-' + GA_MEASUREMENT_ID;

    function setGADisable(disable) {
        window[GA_DISABLE_KEY] = disable === true;
    }

    /* ── GA4 loading ─────────────────────────────────────── */

    function loadGA4() {
        // Prevent duplicate initialisation on repeat calls
        if (window.__apsis_ga4_loaded) return;
        window.__apsis_ga4_loaded = true;

        var script = document.createElement('script');
        script.async = true;
        script.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_MEASUREMENT_ID;
        document.head.appendChild(script);

        script.onload = function () {
            window.dataLayer = window.dataLayer || [];
            function gtag() { window.dataLayer.push(arguments); }
            gtag('js', new Date());
            gtag('config', GA_MEASUREMENT_ID);
        };
    }

    function isGA4Loaded() {
        return window.__apsis_ga4_loaded === true;
    }

    /* ── Banner / Modal DOM ──────────────────────────────── */

    function createBanner() {
        if (bannerEl) return bannerEl;

        var html =
            '<div class="apsis-cookie-banner" role="dialog" aria-label="Cookie preferences" hidden>' +
            '<div class="apsis-cookie-banner__inner">' +
            '<div class="apsis-cookie-banner__copy">' +
            '<h3 class="apsis-cookie-banner__title">Your privacy matters</h3>' +
            '<p class="apsis-cookie-banner__text">' +
            'APSIS uses analytics cookies to understand how visitors use our website and improve our services. ' +
            'You can accept analytics cookies, reject optional cookies or customise your preferences.' +
            '</p>' +
            '<div class="apsis-cookie-banner__links">' +
            '<a href="/privacy.html" class="apsis-cookie-banner__privacy-link">Privacy Policy</a>' +
            '</div>' +
            '</div>' +
            '<div class="apsis-cookie-banner__actions">' +
            '<button type="button" class="apsis-btn apsis-btn--primary apsis-cookie-banner__btn apsis-cookie-accept">Accept all</button>' +
            '<button type="button" class="apsis-btn apsis-btn--outline apsis-cookie-banner__btn apsis-cookie-reject">Reject optional</button>' +
            '<button type="button" class="apsis-btn apsis-btn--outline apsis-cookie-banner__btn apsis-cookie-settings">Cookie settings</button>' +
            '</div>' +
            '</div>' +
            '</div>';

        var div = document.createElement('div');
        div.innerHTML = html;
        bannerEl = div.firstElementChild;
        document.body.appendChild(bannerEl);
        return bannerEl;
    }

    function createSettingsModal() {
        if (settingsModalEl) return settingsModalEl;

        var modalHtml =
            '<div class="apsis-cookie-overlay" id="apsis-cookie-overlay" hidden>' +
            '<div class="apsis-cookie-modal" role="dialog" aria-modal="true" aria-label="Cookie settings">' +
            '<button type="button" class="apsis-cookie-modal__close" aria-label="Close settings">&times;</button>' +
            '<h2 class="apsis-cookie-modal__title">Cookie settings</h2>' +
            '<p class="apsis-cookie-modal__intro">Choose which optional cookies you allow. Essential cookies ' +
            'needed for the website to operate are always on.</p>' +

            '<div class="apsis-cookie-modal__category">' +
            '<div class="apsis-cookie-modal__category-head">' +
            '<strong class="apsis-cookie-modal__category-name">Essential functionality</strong>' +
            '<span class="apsis-cookie-modal__category-state">Always on</span>' +
            '</div>' +
            '<p class="apsis-cookie-modal__category-desc">' +
            'Necessary browser storage is used to make the website work and to remember your cookie preferences. ' +
            'This cannot be turned off.</p>' +
            '</div>' +

            '<div class="apsis-cookie-modal__category">' +
            '<div class="apsis-cookie-modal__category-head">' +
            '<strong class="apsis-cookie-modal__category-name">Analytics</strong>' +
            '<label class="apsis-cookie-modal__toggle">' +
            '<input type="checkbox" id="apsis-cookie-analytics" class="apsis-cookie-modal__toggle-input">' +
            '<span class="apsis-cookie-modal__toggle-slider" aria-hidden="true"></span>' +
            '</label>' +
            '</div>' +
            '<p class="apsis-cookie-modal__category-desc">' +
            'Google Analytics helps APSIS understand how visitors use the website – which pages are visited ' +
            'and how long visitors stay. This information is used to improve the site. ' +
            'Your preference is saved in your browser; no personal information is stored.</p>' +
            '</div>' +

            '<div class="apsis-cookie-modal__footer">' +
            '<button type="button" class="apsis-btn apsis-btn--outline apsis-cookie-modal__btn-cancel">Cancel</button>' +
            '<button type="button" class="apsis-btn apsis-btn--primary apsis-cookie-modal__btn-save">Save preferences</button>' +
            '</div>' +
            '</div>' +
            '</div>';

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        settingsOverlayEl = document.getElementById('apsis-cookie-overlay');
        settingsModalEl = settingsOverlayEl.querySelector('.apsis-cookie-modal');
        wireSettings();
        return { overlay: settingsOverlayEl, modal: settingsModalEl };
    }

    function openSettings() {
        createSettingsModal();
        var toggle = document.getElementById('apsis-cookie-analytics');
        if (toggle) toggle.checked = consent.analytics;
        settingsOverlayEl.hidden = false;
        document.body.style.overflow = 'hidden';
    }

    function closeSettings() {
        if (settingsOverlayEl) settingsOverlayEl.hidden = true;
        document.body.style.overflow = '';
    }

    /* ── Event wiring ────────────────────────────────────── */

    function wireBanner() {
        var banner = createBanner();
        banner.removeAttribute('hidden');

        banner.querySelector('.apsis-cookie-accept').addEventListener('click', function () {
            consent.hasConsented = true;
            consent.analytics = true;
            consent.timestamp = new Date().toISOString();
            saveConsent();
            setGADisable(false);
            banner.remove();
            bannerEl = null;
            loadGA4();
        });

        banner.querySelector('.apsis-cookie-reject').addEventListener('click', function () {
            consent.hasConsented = true;
            consent.analytics = false;
            consent.timestamp = new Date().toISOString();
            saveConsent();
            setGADisable(true);
            removeGACookies();
            banner.remove();
            bannerEl = null;
        });

        banner.querySelector('.apsis-cookie-settings').addEventListener('click', function () {
            openSettings();
        });
    }

    function wireSettings() {
        if (settingsWired) return;
        settingsWired = true;

        var saveBtn = settingsModalEl.querySelector('.apsis-cookie-modal__btn-save');
        var cancelBtn = settingsModalEl.querySelector('.apsis-cookie-modal__btn-cancel');
        var closeBtn = settingsModalEl.querySelector('.apsis-cookie-modal__close');
        var toggle = document.getElementById('apsis-cookie-analytics');

        saveBtn.addEventListener('click', function () {
            consent.hasConsented = true;
            consent.analytics = toggle.checked;
            consent.timestamp = new Date().toISOString();
            saveConsent();
            closeSettings();

            if (bannerEl) {
                bannerEl.remove();
                bannerEl = null;
            }

            setGADisable(!consent.analytics);

            if (consent.analytics && !isGA4Loaded()) {
                loadGA4();
            }
            if (!consent.analytics) {
                removeGACookies();
            }
        });

        cancelBtn.addEventListener('click', function () {
            closeSettings();
        });

        closeBtn.addEventListener('click', function () {
            closeSettings();
        });

        settingsOverlayEl.addEventListener('click', function (e) {
            if (e.target === settingsOverlayEl) closeSettings();
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && settingsOverlayEl && !settingsOverlayEl.hidden) {
                closeSettings();
            }
        });
    }

    /* ── Expose public API for footer links ──────────────── */

    window.openCookieSettings = function () {
        openSettings();
    };

    /* ── Initialisation ──────────────────────────────────── */

    function init() {
        try {
            var hasSaved = loadConsent();

            if (!hasSaved || consent.version !== CONSENT_VERSION) {
                // No valid consent yet – keep GA4 disabled and show banner after DOM ready
                setGADisable(true);
                if (document.readyState === 'loading') {
                    document.addEventListener('DOMContentLoaded', function () {
                        wireBanner();
                    });
                } else {
                    wireBanner();
                }
            } else {
                // Valid consent exists – honour it silently
                setGADisable(!consent.analytics);
                if (consent.analytics && !isGA4Loaded()) {
                    loadGA4();
                }
            }
        } catch (e) {
            if (window.console && typeof window.console.error === 'function') {
                window.console.error('APSIS cookie consent initialisation failed:', e);
            }
        }
    }

    init();

})();
