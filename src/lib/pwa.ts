// Service-worker registration. Updates are announced, then applied between sessions.

import { app } from './app.svelte';

let updateSW: ((reload?: boolean) => Promise<void>) | null = null;

export async function setupPwa(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { registerSW } = await import('virtual:pwa-register');
  let lastCheck = Date.now();
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      app.updateReady = true;
    },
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
  if (updateSW) await updateSW(true);
  else location.reload();
}

export async function checkForUpdates(): Promise<void> {
  const reg = await navigator.serviceWorker?.getRegistration();
  await reg?.update();
}
