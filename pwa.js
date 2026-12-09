/* Sudoku Master strick — Stage 9 PWA setup */
"use strict";

(() => {
  const installButton = document.getElementById("installAppButton");
  const updateNotice = document.getElementById("updateNotice");
  const updateButton = document.getElementById("updateAppButton");
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  let deferredInstallPrompt = null;
  let waitingWorker = null;
  let refreshing = false;
  const hadControllerAtStart = Boolean(navigator.serviceWorker && navigator.serviceWorker.controller);

  function updateThemeColor() {
    if (!themeColorMeta) return;
    const isDark = document.documentElement.dataset.theme === "dark";
    themeColorMeta.setAttribute("content", isDark ? "#111827" : "#f4f7ff");
  }

  updateThemeColor();
  if (typeof MutationObserver !== "undefined") {
    const themeObserver = new MutationObserver(updateThemeColor);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installButton) installButton.classList.remove("hidden");
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (installButton) installButton.classList.add("hidden");
  });

  if (installButton) {
    installButton.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try {
        await deferredInstallPrompt.userChoice;
      } catch (error) {
        // The browser may close the prompt; no game data is affected.
      }
      deferredInstallPrompt = null;
      installButton.classList.add("hidden");
    });
  }

  function showUpdate(worker) {
    waitingWorker = worker;
    if (updateNotice) updateNotice.classList.remove("hidden");
  }

  if (updateButton) {
    updateButton.addEventListener("click", () => {
      if (waitingWorker) waitingWorker.postMessage({ type: "SKIP_WAITING" });
    });
  }

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", async () => {
      try {
        const registration = await navigator.serviceWorker.register("./service-worker.js");
        if (registration.waiting && navigator.serviceWorker.controller) {
          showUpdate(registration.waiting);
        }

        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              showUpdate(newWorker);
            }
          });
        });

        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (!hadControllerAtStart || refreshing) return;
          refreshing = true;
          window.location.reload();
        });

        // Ask the browser to check whether a newer service worker is available.
        registration.update().catch(() => {});
      } catch (error) {
        console.warn("Sudoku Master strick: service worker registration failed.", error);
      }
    });
  }
})();
