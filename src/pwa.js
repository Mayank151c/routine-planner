export const registerPwa = ({ onNeedRefresh, onOfflineReady }) => {
  if (!import.meta.env.PROD) return null;
  if (!("serviceWorker" in navigator)) return null;

  navigator.serviceWorker.register("/sw.js").then(async registration => {
    await navigator.serviceWorker.ready;
    if (registration.active) onOfflineReady?.();

    const promptForUpdate = () => onNeedRefresh?.();
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) promptForUpdate();
      });
    });

    if (registration.waiting) promptForUpdate();
    setInterval(() => registration.update(), 60 * 60 * 1000);
  }).catch(() => {});

  return async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const waiting = registration?.waiting;
    if (waiting) waiting.postMessage({ type: "SKIP_WAITING" });
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
  };
};
