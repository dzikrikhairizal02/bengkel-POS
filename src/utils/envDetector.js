const MODE_LOCAL = 'LOCAL';
const MODE_ONLINE = 'ONLINE';

let currentMode = MODE_LOCAL;
let initialized = false;
const listeners = new Set();

async function refreshEnvironment() {
  notifyMode(await detectEnvironment());
}

function notifyMode(mode) {
  if (currentMode === mode) return;
  currentMode = mode;
  listeners.forEach((listener) => listener(mode));
}

export async function detectEnvironment() {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
  return supabaseUrl && navigator.onLine ? MODE_ONLINE : MODE_LOCAL;
}

export async function initializeEnvironment() {
  if (!initialized) {
    initialized = true;
    window.addEventListener('offline', () => notifyMode(MODE_LOCAL));
    window.addEventListener('online', refreshEnvironment);
    window.addEventListener('focus', refreshEnvironment);
    window.setInterval(refreshEnvironment, 30000);
  }
  await refreshEnvironment();
  return currentMode;
}

export function getEnvironmentMode() {
  return currentMode;
}

export function subscribeToEnvironment(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
