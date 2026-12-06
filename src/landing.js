import { $, OS, isPhone, isTauri } from "./platform.js";

const BASE = import.meta.env.BASE_URL;

// --- landing page vs app, install as an app (PWA), offline support ---
// In a plain browser tab we show a landing page that leads to installing;
// the tool itself is shown once it runs as an installed app (or in the desktop build).
// isWorking: 画面に作業中のもの (読み取り中・画像・本文) があるか。あるときは更新の前に聞く
export function initLanding({ isWorking }) {
  const landing = $("landing");
  const appEl = $("app");
  const standalone = () =>
    isTauri ||
    matchMedia("(display-mode: standalone)").matches ||
    matchMedia("(display-mode: window-controls-overlay)").matches ||
    navigator.standalone === true ||
    new URLSearchParams(location.search).get("source") === "pwa";

  function showApp(on) {
    appEl.hidden = !on;
    landing.hidden = on;
  }
  showApp(standalone());

  if (!isTauri) {
    const installBtn = $("install-btn");
    const headerInstall = $("header-install");
    const help = $("install-help");
    let installEvent = null;
    let installed = false;

    const isIOS = OS === "ios";
    // where an installed app shows up on this device
    const HOME = { windows: "your Start menu", mac: "Launchpad or the Dock", android: "your home screen", ios: "your Home Screen", other: "your apps menu" }[OS];
    const SHARE_ICON =
      '<svg class="icon inline" viewBox="0 0 24 24"><path d="M12 15V3"/><path d="m8 7 4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';

    const helpText = () => {
      const ua = navigator.userAgent;
      if (isIOS) {
        return `<strong>On iPhone and iPad, install from the Share menu</strong><ol><li>Tap the Share button ${SHARE_ICON} in the browser toolbar.</li><li>Scroll down and tap “Add to Home Screen”.</li><li>Tap “Add”. OCR Magic appears on your Home Screen.</li></ol>Apple does not let a web page do this for you, so the button above cannot install it directly.`;
      }
      if ("onbeforeinstallprompt" in window) {
        return `<strong>Already installed?</strong>Open OCR Magic from ${HOME}. Otherwise use the install icon at the right end of the address bar, or the browser menu and then “Install OCR Magic”.`;
      }
      if (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua) && /Macintosh/.test(ua)) {
        return "<strong>Installing from Safari</strong>Choose File, then “Add to Dock”. Or open this page in Chrome or Edge and press Install.";
      }
      return "<strong>Open this page in Chrome or Edge</strong>This browser cannot install web apps. Chrome and Edge can, on both Windows and Mac.";
    };

    function showHelp(draw) {
      $("install-help-text").innerHTML = helpText();
      help.hidden = false;
      if (!draw) return;
      // make it obvious that the press did something
      help.scrollIntoView({ block: "center", behavior: "smooth" });
      help.classList.remove("flash");
      void help.offsetWidth;
      help.classList.add("flash");
    }

    async function install() {
      if (!installEvent) {
        showHelp(true);
        return;
      }
      installEvent.prompt();
      const { outcome } = await installEvent.userChoice;
      installEvent = null;
      if (outcome === "accepted") onInstalled();
    }

    function onInstalled() {
      installed = true;
      headerInstall.hidden = true;
      help.hidden = true;
      $("install-done").hidden = false;
      $("install-label").textContent = "Installed";
      installBtn.disabled = true;
      $("install-note").hidden = true;
    }

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      if (installed) return;
      installEvent = e;
      help.hidden = true;
      headerInstall.hidden = false;
    });
    window.addEventListener("appinstalled", onInstalled);
    // --- wording for this device only ---
    $("install-note").textContent = {
      windows: "Installs in seconds from Chrome or Edge on Windows",
      mac: "Installs in seconds from Chrome or Edge on Mac",
      android: "Installs in seconds from Chrome on Android",
      other: "Installs in seconds from Chrome or Edge",
    }[OS] || "";
    $("install-done-text").textContent = isPhone
      ? `It has been added to ${HOME}. You can close this tab.`
      : `It has opened in its own window, and from now on you will find it in ${HOME}. You can close this tab.`;
    if (isPhone) {
      $("lead-where").textContent = "device";
      $("feat-offline").textContent = "Once installed it opens from your home screen like any other app, with or without an internet connection.";
      $("step-install").textContent = isIOS
        ? "Tap the Share button, then “Add to Home Screen”."
        : "Press the button above. The app is added to your home screen.";
    }
    if (isIOS) {
      // there is no one-tap install on iOS: show the steps straight away
      $("install-label").textContent = "How to install";
      $("install-note").textContent = "On iPhone and iPad you add the app from the Share menu";
      showHelp(false);
    }
    installBtn.addEventListener("click", install);
    headerInstall.addEventListener("click", install);
    $("use-in-browser").addEventListener("click", () => showApp(true));
    matchMedia("(display-mode: standalone)").addEventListener("change", (e) => e.matches && showApp(true));

    // --- automatic updates ---
    // A new deploy ships a new service worker. We look for one on launch, whenever the
    // window comes back into view and every 30 minutes. When it has taken over we
    // switch to the new version straight away, unless there is work on screen: then
    // we ask first, so nothing is lost.
    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      const sw = navigator.serviceWorker;
      let controlled = !!sw.controller;
      let reloading = false;
      const applyUpdate = () => {
        if (reloading) return;
        reloading = true;
        location.reload();
      };
      const working = isWorking;
      sw.addEventListener("controllerchange", () => {
        if (!controlled) {
          controlled = true; // first install on this device, nothing to update
          return;
        }
        if (!working()) return applyUpdate();
        $("update-text").textContent = "A new version of OCR Magic is ready";
        $("update-btn").onclick = applyUpdate;
        $("update-dismiss").onclick = () => ($("update-banner").hidden = true);
        $("update-banner").hidden = false;
      });

      sw.register(`${BASE}sw.js`)
        .then((reg) => {
          let last = Date.now();
          const look = () => {
            if (Date.now() - last < 60_000) return;
            last = Date.now();
            reg.update().catch(() => {});
          };
          setInterval(look, 30 * 60_000);
          window.addEventListener("focus", look);
          document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && look());
          return sw.ready;
        })
        // warm the cache so the installed app can read English text offline right away
        .then((reg) => reg.active?.postMessage({ type: "warm" }))
        .catch((e) => console.warn("offline support unavailable", e));
    }
  }
}
