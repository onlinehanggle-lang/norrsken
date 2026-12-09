// Service-worker registration. Updates are announced, then applied between sessions.

import { app } from './app.svelte';

let reloading = false;
function reload(): void {
  if (reloading) return;
  reloading = true;
  location.reload();
}

export async function setupPwa(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { registerSW } = await import('virtual:pwa-register');
  let lastCheck = Date.now();
  registerSW({
    immediate: true,
    onNeedRefresh() {
      app.updateReady = true;
    },
    // The plugin also reloads on 'controllerchange'; share the guard so the page reloads once.
    onNeedReload: reload,
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      setInterval(() => void reg.update(), 60 * 60_000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - lastCheck > 30 * 60_000) {
          lastCheck = Date.now();
          void reg.update();
        }
      });
    },
  });
}

/** Reload into the new version (only call when no session is running). */
export async function applyUpdate(): Promise<void> {
  const sw = navigator.serviceWorker;
  const waiting = (await sw?.getRegistration().catch(() => undefined))?.waiting;
  // Only a controlled page can be switched over: an uncontrolled one (the first visit) never gets
  // 'controllerchange'. With nothing waiting, the new version is already active.
  if (!waiting || !sw.controller) return reload();
  sw.addEventListener('controllerchange', reload);
  waiting.postMessage({ type: 'SKIP_WAITING' });
  setTimeout(reload, 3000); // still reload if the switch never happens
}

/** True if a new version was found (it may still be downloading). Throws when offline. */
export async function checkForUpdates(): Promise<boolean> {
  const reg = await navigator.serviceWorker?.getRegistration();
  await reg?.update();
  return !!(reg?.installing || reg?.waiting);
}
