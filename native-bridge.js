/* NATIVE APP BRIDGE (v38)
   Turns Tasky into a first-class native Android/iOS app (Capacitor + FocusBridge) with:
   - Native platform detection (disables browser PWA prompts & service worker)
   - Native Android hardware Back button handling (closes sheets -> returns to Home -> double-tap exit)
   - Automatic StatusBar theme color sync (light/dark mode)
   - Native Haptic feedback hook */
(function () {
  const cap = window.Capacitor;
  const isCapNative = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  const hasAndroidBridge = !!(window.TaskyNative && typeof window.TaskyNative.getPermissions === 'function');
  const isNative = isCapNative || hasAndroidBridge;

  window.TaskyApp = {
    isNative,
    platform: isCapNative ? cap.getPlatform() : (hasAndroidBridge ? 'android' : 'web'),
    haptic(ms) {
      try {
        if (window.TaskyNative && typeof window.TaskyNative.haptic === 'function') {
          window.TaskyNative.haptic(ms || 15);
          return;
        }
        if (navigator.vibrate) navigator.vibrate(ms || 15);
      } catch (e) {}
    },
    syncStatusBar() {
      try {
        // Android 15+ draws the page behind a see-through status bar, so match what sits under it:
        // the blue top bar on the main screens, otherwise the page itself.
        const top = document.querySelector('.tbar') ? '--h1' : '--bg';
        const css = getComputedStyle(document.documentElement).getPropertyValue(top).trim();
        const bg = /^#[0-9a-f]{6}$/i.test(css) ? css : '#27348B';
        const n = parseInt(bg.slice(1), 16);
        const dark = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 128;
        if (window.TaskyNative && typeof window.TaskyNative.setStatusBarColor === 'function') {
          window.TaskyNative.setStatusBarColor(bg, dark); // second value: white icons
        }
        const SB = cap && cap.Plugins && cap.Plugins.StatusBar;
        if (SB) {
          SB.setBackgroundColor({ color: bg }).catch(() => {});
          SB.setStyle({ style: dark ? 'DARK' : 'LIGHT' }).catch(() => {});
        }
      } catch (e) {}
    }
  };

  if (isNative) {
    document.documentElement.classList.add('native-app');
  }

  // Sync status bar whenever theme attribute/class changes
  try {
    const mo = new MutationObserver(() => window.TaskyApp.syncStatusBar());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => window.TaskyApp.syncStatusBar());
  } catch (e) {}

  // Native Android hardware Back button (like YouTube: closes modal -> returns to Home -> double-tap to exit)
  let lastBack = 0;
  function wireBackButton() {
    const AppPlugin = cap && cap.Plugins && cap.Plugins.App;
    if (!AppPlugin || typeof AppPlugin.addListener !== 'function') return;
    AppPlugin.addListener('backButton', () => {
      try {
        if (typeof sheetOpen === 'function' && sheetOpen() && typeof closeSheet === 'function') {
          closeSheet();
          return;
        }
        if (typeof V !== 'undefined' && V.tab && V.tab !== 'home' && typeof render === 'function') {
          V.tab = 'home';
          render();
          return;
        }
        const now = Date.now();
        if (now - lastBack < 2200) {
          AppPlugin.exitApp();
        } else {
          lastBack = now;
          if (typeof toast === 'function') toast('Press back again to exit Tasky');
        }
      } catch (e) {
        AppPlugin.exitApp();
      }
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.TaskyApp.syncStatusBar();
    wireBackButton();
    const app = document.getElementById('app');
    if (isNative && app) new MutationObserver(() => window.TaskyApp.syncStatusBar()).observe(app, { childList: true });
    window.addEventListener('resize', () => setTimeout(() => window.TaskyApp.syncStatusBar(), 300));
  });
})();
