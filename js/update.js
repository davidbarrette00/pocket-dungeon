// Keeps an installed copy current. A home screen app is often resumed from memory without ever
// loading its page again, so it also has to look for updates each time it is brought back.
import { RELEASE } from './version.js';
const sw = (() => { try { return navigator.serviceWorker; } catch { return undefined; } })();

// canSwitch: whether the page may reload right now without getting in the player's way
export function keepCurrent(canSwitch) {
  if (!sw) return () => {};
  let reg = null, ready = false, last = Date.now();
  const go = () => { if (ready && canSwitch()) location.reload(); };
  if (sw.controller) sw.addEventListener('controllerchange', () => { ready = true; go(); });
  sw.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; }).catch(() => {});
  const back = () => {
    if (document.visibilityState !== 'visible') return;
    go();
    if (Date.now() - last > 5000) { last = Date.now(); reg?.update().catch(() => {}); }
  };
  document.addEventListener('visibilitychange', back); addEventListener('pageshow', back); addEventListener('online', back);
  return go;
}
// The button in Options. Returns 'current', 'offline' or 'later', or reloads into the new version.
export async function updateNow() {
  let n; try { n = +(await (await fetch('sw.js', { cache: 'no-store' })).text()).match(/RELEASE = (\d+)/)[1]; } catch { return 'offline'; }
  if (n <= RELEASE) return 'current';
  const reg = await sw?.getRegistration(); if (!reg) return 'later';
  return new Promise(done => {
    sw.addEventListener('controllerchange', () => location.reload(), { once: true });
    reg.update().catch(() => {}); setTimeout(() => done('later'), 15000);
  });
}
