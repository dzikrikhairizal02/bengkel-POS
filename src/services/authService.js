import { db } from '../db/db';
import { getEnvironmentMode } from '../utils/envDetector';
import { requireSupabase } from './supabaseClient';

const LOCAL_SESSION_KEY = 'bengkel-pos-local-session';
const DEMO_ACCOUNTS = [
  { id: 'local-owner', username: 'owner', role: 'owner', displayName: 'Owner', password: 'admin123', pin: '123456' },
  { id: 'local-kasir', username: 'kasir', role: 'kasir', displayName: 'Kasir', password: 'kasir123', pin: '111111' },
];
const MAX_FAILED_ATTEMPTS = 5;
const COOLDOWN_MS = 60_000;
const LOCAL_HASH_ITERATIONS = 210_000;
const LOCAL_HASH_PREFIX = 'pbkdf2-sha256';

export async function hashSecret(value) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Browser ini tidak mendukung SHA-256. Gunakan browser modern melalui HTTPS atau localhost.');
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(hex)) throw new Error('Hash akun lokal tidak valid.');
  return new Uint8Array(hex.match(/.{2}/g).map((byte) => Number.parseInt(byte, 16)));
}

async function hashLocalSecret(value) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Browser ini tidak mendukung PBKDF2. Gunakan browser modern melalui HTTPS atau localhost.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt,
    iterations: LOCAL_HASH_ITERATIONS,
    hash: 'SHA-256',
  }, key, 256);
  return `${LOCAL_HASH_PREFIX}$${LOCAL_HASH_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

async function verifyLocalSecret(value, storedHash) {
  if (!storedHash) return false;
  if (!storedHash.startsWith(`${LOCAL_HASH_PREFIX}$`)) {
    return storedHash === await hashSecret(value);
  }
  const [prefix, iterationText, saltHex, digestHex, ...extra] = storedHash.split('$');
  const iterations = Number(iterationText);
  if (prefix !== LOCAL_HASH_PREFIX || extra.length || !Number.isInteger(iterations) || iterations < 1) {
    throw new Error('Hash akun lokal tidak valid.');
  }
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: hexToBytes(saltHex),
    iterations,
    hash: 'SHA-256',
  }, key, 256);
  return bytesToHex(new Uint8Array(derived)) === digestHex;
}

function isLocalHash(storedHash) {
  return storedHash?.startsWith(`${LOCAL_HASH_PREFIX}$`) || false;
}

async function sessionChecksum(account, session) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Browser ini tidak mendukung pemeriksaan integritas sesi.');
  }
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(account.passwordHash),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const payload = JSON.stringify({ id: session.id, role: session.role });
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return bytesToHex(new Uint8Array(signature));
}

async function storeLocalSession(account) {
  const session = { id: account.id, role: account.role };
  session.checksum = await sessionChecksum(account, session);
  sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
}

export async function initializeLocalAccounts() {
  const records = await Promise.all(DEMO_ACCOUNTS.map(async (account) => {
    if (await db.authAccounts.get(account.id)) return null;
    return {
      id: account.id,
      username: account.username,
      role: account.role,
      displayName: account.displayName,
      passwordHash: await hashLocalSecret(account.password),
      pinHash: await hashLocalSecret(account.pin),
      idleTimeoutMinutes: 3,
    };
  }));
  await db.transaction('rw', db.authAccounts, async () => {
    for (const record of records.filter(Boolean)) {
      if (!(await db.authAccounts.get(record.id))) await db.authAccounts.add(record);
    }
  });
}

function cooldownKey(identifier, mode, kind = 'login') {
  return `bengkel-pos-auth-attempts:${mode}:${kind}:${identifier.trim().toLowerCase()}`;
}

export function getAuthCooldownRemaining(identifier, mode, kind = 'login') {
  if (!identifier) return 0;
  const key = cooldownKey(identifier, mode, kind);
  const state = JSON.parse(localStorage.getItem(key) || '{}');
  const remaining = Number(state.lockedUntil || 0) - Date.now();
  if (remaining <= 0 && state.lockedUntil) localStorage.removeItem(key);
  return Math.max(0, Math.ceil(remaining / 1000));
}

function assertCanAttempt(identifier, mode, kind) {
  const remaining = getAuthCooldownRemaining(identifier, mode, kind);
  if (remaining > 0) throw new Error(`Terlalu banyak percobaan. Coba lagi dalam ${remaining} detik.`);
}

function recordFailedAttempt(identifier, mode, kind = 'login') {
  const key = cooldownKey(identifier, mode, kind);
  const state = JSON.parse(localStorage.getItem(key) || '{}');
  const attempts = (Number(state.attempts) || 0) + 1;
  if (attempts >= MAX_FAILED_ATTEMPTS) {
    localStorage.setItem(key, JSON.stringify({ attempts: 0, lockedUntil: Date.now() + COOLDOWN_MS }));
    throw new Error('5 kali percobaan gagal. Login dikunci selama 60 detik.');
  }
  localStorage.setItem(key, JSON.stringify({ attempts, lockedUntil: 0 }));
}

function clearFailedAttempts(identifier, mode, kind = 'login') {
  if (identifier) localStorage.removeItem(cooldownKey(identifier, mode, kind));
}

function localUser(account) {
  return {
    id: account.id,
    username: account.username,
    role: account.role,
    name: account.displayName,
    idleTimeoutMinutes: account.idleTimeoutMinutes || 3,
    pinConfigured: Boolean(account.pinHash),
  };
}

function onlineUser(authUser, profile) {
  return {
    id: authUser.id,
    email: authUser.email,
    role: profile.role,
    name: profile.display_name || authUser.email,
    idleTimeoutMinutes: profile.idle_timeout_minutes || 3,
    pinHash: profile.pin_hash || '',
    pinConfigured: Boolean(profile.pin_hash),
  };
}

async function getOnlineProfile(userId) {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('role, display_name, pin_hash, idle_timeout_minutes')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return data;
}

export async function loginWithCredentials(identifier, password, mode = getEnvironmentMode()) {
  const normalized = identifier.trim();
  assertCanAttempt(normalized, mode, 'login');
  try {
    let user;
    if (mode === 'LOCAL') {
      await initializeLocalAccounts();
      let account = await db.authAccounts.where('username').equalsIgnoreCase(normalized).first();
      if (!account || !await verifyLocalSecret(password, account.passwordHash)) {
        throw new Error('Username atau password tidak valid.');
      }
      if (!isLocalHash(account.passwordHash)) {
        const changes = { passwordHash: await hashLocalSecret(password) };
        await db.authAccounts.update(account.id, changes);
        account = { ...account, ...changes };
      }
      user = localUser(account);
      await storeLocalSession(account);
    } else {
      const client = requireSupabase();
      const { data, error } = await client.auth.signInWithPassword({ email: normalized, password });
      if (error) throw error;
      try {
        user = onlineUser(data.user, await getOnlineProfile(data.user.id));
      } catch (profileError) {
        await client.auth.signOut();
        throw profileError;
      }
    }
    clearFailedAttempts(normalized, mode);
    return user;
  } catch (error) {
    recordFailedAttempt(normalized, mode);
    throw error;
  }
}

export async function getCurrentUser(mode = getEnvironmentMode()) {
  if (mode === 'LOCAL') {
    let session;
    try {
      session = JSON.parse(sessionStorage.getItem(LOCAL_SESSION_KEY) || 'null');
    } catch {
      sessionStorage.removeItem(LOCAL_SESSION_KEY);
      return null;
    }
    if (!session?.id) return null;
    const account = await db.authAccounts.get(session.id);
    if (!account || session.role !== account.role || !session.checksum
      || session.checksum !== await sessionChecksum(account, session)) {
      sessionStorage.removeItem(LOCAL_SESSION_KEY);
      return null;
    }
    return localUser(account);
  }

  const client = requireSupabase();
  const { data: { session }, error } = await client.auth.getSession();
  if (error) throw error;
  if (!session) return null;
  return onlineUser(session.user, await getOnlineProfile(session.user.id));
}

export async function verifyPin(user, pin, mode = getEnvironmentMode()) {
  if (!/^\d{6}$/.test(pin)) throw new Error('PIN harus terdiri dari 6 digit.');
  const identifier = user.id;
  assertCanAttempt(identifier, mode, 'pin');
  let valid = false;
  if (mode === 'LOCAL') {
    const account = await db.authAccounts.get(user.id);
    valid = Boolean(account && await verifyLocalSecret(pin, account.pinHash));
    if (valid && !isLocalHash(account.pinHash)) {
      const pinHash = await hashLocalSecret(pin);
      await db.authAccounts.update(account.id, { pinHash });
    }
  } else {
    valid = Boolean(user.pinHash && user.pinHash === await hashSecret(pin));
  }
  if (!valid) {
    recordFailedAttempt(identifier, mode, 'pin');
    throw new Error('PIN tidak valid.');
  }
  clearFailedAttempts(identifier, mode, 'pin');
  return true;
}

export async function updateAccountSecurity(user, {
  currentPassword = '',
  newPassword = '',
  currentPin = '',
  newPin = '',
  idleTimeoutMinutes = user.idleTimeoutMinutes || 3,
}, mode = getEnvironmentMode()) {
  if (![1, 3, 5].includes(Number(idleTimeoutMinutes))) {
    throw new Error('Waktu kunci otomatis harus 1, 3, atau 5 menit.');
  }
  if (newPassword && newPassword.length < 8) throw new Error('Password baru minimal 8 karakter.');
  if (newPin && !/^\d{6}$/.test(newPin)) throw new Error('PIN baru harus terdiri dari 6 digit.');

  if (mode === 'LOCAL') {
    const account = await db.authAccounts.get(user.id);
    if (!account) throw new Error('Akun lokal tidak ditemukan.');
    if (newPassword && !await verifyLocalSecret(currentPassword, account.passwordHash)) {
      throw new Error('Password saat ini tidak valid.');
    }
    if (newPin && account.pinHash && !await verifyLocalSecret(currentPin, account.pinHash)) {
      throw new Error('PIN saat ini tidak valid.');
    }
    const changes = { idleTimeoutMinutes: Number(idleTimeoutMinutes) };
    if (newPassword) changes.passwordHash = await hashLocalSecret(newPassword);
    if (newPin) changes.pinHash = await hashLocalSecret(newPin);
    await db.authAccounts.update(user.id, changes);
    const updatedAccount = { ...account, ...changes };
    await storeLocalSession(updatedAccount);
    return localUser(updatedAccount);
  }

  if (newPin && user.pinHash && user.pinHash !== await hashSecret(currentPin)) {
    throw new Error('PIN saat ini tidak valid.');
  }
  const client = requireSupabase();
  if (newPassword) {
    if (!currentPassword) throw new Error('Masukkan password saat ini untuk menggantinya.');
    const { error: reauthError } = await client.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });
    if (reauthError) throw new Error('Password saat ini tidak valid.');
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }
  const pinHash = newPin ? await hashSecret(newPin) : user.pinHash || '';
  const { error } = await client.rpc('update_my_security', {
    new_pin_hash: pinHash,
    new_idle_timeout_minutes: Number(idleTimeoutMinutes),
  });
  if (error) throw error;
  return {
    ...user,
    pinHash,
    pinConfigured: Boolean(pinHash),
    idleTimeoutMinutes: Number(idleTimeoutMinutes),
  };
}

export async function logout(mode = getEnvironmentMode()) {
  if (mode === 'LOCAL') {
    sessionStorage.removeItem(LOCAL_SESSION_KEY);
    return;
  }
  const { error } = await requireSupabase().auth.signOut();
  if (error) throw error;
}
