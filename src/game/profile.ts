import { create } from 'zustand';

export interface PlayerProfile {
  nickname: string;
  avatarDataUrl: string | null;
  wins: number;
  losses: number;
  totalKos: number;
  controls?: unknown;
}

export interface AccountRecord {
  uid: string;
  username: string;
  passwordHash: string;
  profile: PlayerProfile;
  createdAt: number;
}

export type AuthResult =
  | { ok: true; uid: string }
  | { ok: false; error: string };

const GUEST_STORAGE_KEY = 'smash_player_profile_v1';
const ACCOUNTS_STORAGE_KEY = 'smash_accounts_v1';
const SESSION_STORAGE_KEY = 'smash_session_uid_v1';
const TOKEN_STORAGE_KEY = 'smash_session_token_v1';

const WEAK_PW_LIST = new Set([
  '12345678', '123456789', '1234567890', 'password', 'password1', 'passw0rd',
  'qwerty123', 'qwertyui', '11111111', '00000000', '88888888', 'abcdefgh',
  'iloveyou', 'admin123', 'letmein1', 'welcome1', 'aaaaaaaa',
]);

export function validatePasswordStrength(
  pw: string,
  username?: string
): { ok: boolean; error?: string; level: 'weak' | 'medium' | 'strong' } {
  if (typeof pw !== 'string' || pw.length < 8) {
    return { ok: false, error: '密碼長度至少需要 8 個字元', level: 'weak' };
  }
  if (pw.length > 128) {
    return { ok: false, error: '密碼長度不可超過 128 個字元', level: 'weak' };
  }
  const low = pw.toLowerCase();
  if (username && username.trim() && low === username.trim().toLowerCase()) {
    return { ok: false, error: '密碼不可與帳號相同', level: 'weak' };
  }
  if (WEAK_PW_LIST.has(low)) {
    return { ok: false, error: '此密碼過於常見，請換一組更安全的密碼', level: 'weak' };
  }
  let kinds = 0;
  if (/[a-z]/.test(pw)) kinds++;
  if (/[A-Z]/.test(pw)) kinds++;
  if (/[0-9]/.test(pw)) kinds++;
  if (/[^a-zA-Z0-9]/.test(pw)) kinds++;
  if (pw.length < 12 && kinds < 2) {
    return { ok: false, error: '密碼需包含至少 2 種字元（例如英文＋數字）或滿 12 字元', level: 'weak' };
  }
  const level = pw.length >= 12 && kinds >= 3 ? 'strong' : 'medium';
  return { ok: true, level };
}

function loadToken(): string | null {
  try { return localStorage.getItem(TOKEN_STORAGE_KEY); } catch { return null; }
}
export function getAuthToken(): string | null {
  return loadToken();
}
function saveToken(t: string | null): void {
  try { if (t) localStorage.setItem(TOKEN_STORAGE_KEY, t); else localStorage.removeItem(TOKEN_STORAGE_KEY); } catch { /* ignore */ }
}

type ServerReply =
  | { ok: true; uid: string; username: string; token?: string; profile: PlayerProfile }
  | { ok: true; token?: string }
  | { ok: false; error: string };

/** 呼叫遊戲伺服器的帳號 API；連不上伺服器（例如純靜態網頁）時丟出例外，由呼叫端退回本機帳號 */
async function callServer(route: string, body: unknown, token?: string | null): Promise<ServerReply> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch('/api/account' + route, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) throw new Error('no account server');
  return (await res.json()) as ServerReply;
}

/** 把伺服器回傳的帳號存一份在本機，之後重新整理可以立刻還原（不用等網路） */
function cacheServerAccount(uid: string, username: string, profile: PlayerProfile): void {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.uid === uid);
  const rec: AccountRecord = { uid, username, passwordHash: '', profile, createdAt: idx >= 0 ? accounts[idx].createdAt : Date.now() };
  if (idx >= 0) accounts[idx] = { ...accounts[idx], username, profile };
  else accounts.push(rec);
  saveAccounts(accounts);
}

const DEFAULT_PROFILE: PlayerProfile = {
  nickname: 'Guest',
  avatarDataUrl: null,
  wins: 0,
  losses: 0,
  totalKos: 0,
};

/** 舊版純 JS 鹽雜湊（僅供無法使用 Web Crypto 的極少數舊本機離線帳號升級相容） */
function legacyHashPassword(password: string, salt: string): string {
  const input = `${salt}::${password}::smash_salt_v1`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i << 5) | (i >>> 2));
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}`;
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function derivePbkdf2(password: string, saltHex: string, iterations = 100_000): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const saltBytes = new Uint8Array(saltHex.length / 2);
  for (let i = 0; i < saltBytes.length; i++) saltBytes[i] = parseInt(saltHex.slice(i * 2, i * 2 + 2), 16) || 0;
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' }, key, 256);
  const hashHex = Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  return `pbkdf2$${iterations}$${saltHex}$${hashHex}`;
}

async function hashLocalPassword(password: string, uid: string): Promise<string> {
  const pbkdf2 = await derivePbkdf2(password, randomHex(16));
  return pbkdf2 ?? legacyHashPassword(password, uid);
}

function constantTimeHexEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyLocalPassword(
  password: string,
  uid: string,
  storedHash: string
): Promise<{ ok: boolean; upgradedHash?: string }> {
  if (storedHash.startsWith('pbkdf2$')) {
    const [, iterStr, saltHex, expectedHex] = storedHash.split('$');
    const iterations = Number(iterStr) || 100_000;
    const derived = await derivePbkdf2(password, saltHex, iterations);
    if (!derived) return { ok: false };
    const gotHex = derived.split('$')[3] ?? '';
    return { ok: constantTimeHexEq(gotHex, expectedHex ?? '') };
  }
  const ok = constantTimeHexEq(storedHash, legacyHashPassword(password, uid));
  if (!ok) return { ok: false };
  const upgraded = await derivePbkdf2(password, randomHex(16));
  return { ok: true, upgradedHash: upgraded ?? undefined };
}

function loadAccounts(): AccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: AccountRecord[]): boolean {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
    return true;
  } catch {
    return false; // 私密瀏覽、儲存空間不足或被封鎖
  }
}

function loadGuestProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_PROFILE, ...parsed, avatarDataUrl: null };
    if (!parsed?.nickname || parsed.nickname === 'PLAYER 1') merged.nickname = 'Guest';
    return merged;
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

function saveGuestProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSessionUid(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveSessionUid(uid: string | null): void {
  try {
    if (uid) {
      localStorage.setItem(SESSION_STORAGE_KEY, uid);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function generateUniqueUid(existing: AccountRecord[]): string {
  const used = new Set(existing.map((a) => a.uid));
  for (let i = 0; i < 64; i++) {
    const num = 10000000 + Math.floor(Math.random() * 90000000);
    const candidate = String(num);
    if (!used.has(candidate)) return candidate;
  }
  return String(Date.now()).slice(-8).padStart(8, '1');
}

function resolveInitialState(): {
  uid: string;
  username: string | null;
  profile: PlayerProfile;
} {
  const sessionUid = loadSessionUid();
  if (sessionUid) {
    const accounts = loadAccounts();
    const account = accounts.find((a) => a.uid === sessionUid);
    if (account) {
      return {
        uid: account.uid,
        username: account.username,
        profile: { ...DEFAULT_PROFILE, ...account.profile },
      };
    }
    saveSessionUid(null);
  }
  return {
    uid: 'GUEST',
    username: null,
    profile: loadGuestProfile(),
  };
}

function persistActiveProfile(
  uid: string,
  profile: PlayerProfile
): void {
  if (uid === 'GUEST') {
    saveGuestProfile(profile);
    return;
  }
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.uid === uid);
  if (idx >= 0) {
    accounts[idx] = { ...accounts[idx], profile };
    saveAccounts(accounts);
  }
  const token = loadToken();
  if (token) {
    // 同步到伺服器（使用 Authorization Bearer，失敗不影響遊戲，下次存檔會再試）
    void callServer('/save', { profile }, token).catch(() => { /* offline */ });
  }
}

let onControlsRestored: ((controls: unknown) => void) | null = null;
export function registerControlsRestoreHandler(fn: (controls: unknown) => void): void {
  onControlsRestored = fn;
}

interface ProfileStore extends PlayerProfile {
  uid: string;
  username: string | null;
  register: (username: string, password: string, nickname?: string) => Promise<AuthResult>;
  login: (username: string, password: string) => Promise<AuthResult>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  logoutAll: () => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  setNickname: (nickname: string) => void;
  setAvatar: (dataUrl: string | null) => void;
  saveControls: (controls: unknown) => void;
  recordMatch: (won: boolean, kos: number) => void;
  resetStats: () => void;
}

const initial = resolveInitialState();

export const useProfileStore = create<ProfileStore>((set, get) => ({
  ...initial.profile,
  uid: initial.uid,
  username: initial.username,

  register: async (rawUsername, password, rawNickname) => {
    const username = rawUsername.trim();
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(username)) {
      return { ok: false, error: '帳號需為 3~16 位英文、數字或底線' };
    }
    const pwCheck = validatePasswordStrength(password, username);
    if (!pwCheck.ok) {
      return { ok: false, error: pwCheck.error! };
    }
    try {
      const r = await callServer('/register', { username, password, nickname: rawNickname?.trim() ?? '' });
      if (!r.ok) return { ok: false, error: r.error };
      if (!('uid' in r)) return { ok: false, error: '伺服器回應格式錯誤' };
      const profile = { ...DEFAULT_PROFILE, ...r.profile };
      cacheServerAccount(r.uid, r.username, profile);
      saveToken(r.token ?? null);
      saveSessionUid(r.uid);
      set({ uid: r.uid, username: r.username, ...profile });
      if (profile.controls) onControlsRestored?.(profile.controls);
      return { ok: true, uid: r.uid };
    } catch { /* 連不上帳號伺服器：退回只存在這個瀏覽器的本機帳號 */ }
    const accounts = loadAccounts();
    if (accounts.some((a) => a.username.toLowerCase() === username.toLowerCase())) {
      return { ok: false, error: '此帳號已被註冊' };
    }
    const uid = generateUniqueUid(accounts);
    const nickname = (rawNickname?.trim() || username).slice(0, 16);
    const profile: PlayerProfile = {
      nickname,
      avatarDataUrl: null,
      wins: 0,
      losses: 0,
      totalKos: 0,
      controls: get().controls,
    };
    const record: AccountRecord = {
      uid,
      username,
      passwordHash: await hashLocalPassword(password, uid),
      profile,
      createdAt: Date.now(),
    };
    if (!saveAccounts([...accounts, record])) {
      return { ok: false, error: '無法儲存帳號：瀏覽器封鎖了儲存空間（請關閉私密瀏覽後再試）' };
    }
    saveToken(null);
    saveSessionUid(uid);
    set({ uid, username, ...profile });
    return { ok: true, uid };
  },

  login: async (rawUsername, password) => {
    const username = rawUsername.trim();
    if (!username || !password) {
      return { ok: false, error: '請輸入帳號與密碼' };
    }
    try {
      const r = await callServer('/login', { username, password });
      if (!r.ok) return { ok: false, error: r.error };
      if (!('uid' in r)) return { ok: false, error: '伺服器回應格式錯誤' };
      const profile = { ...DEFAULT_PROFILE, ...r.profile };
      cacheServerAccount(r.uid, r.username, profile);
      saveToken(r.token ?? null);
      saveSessionUid(r.uid);
      set({ uid: r.uid, username: r.username, ...profile });
      if (profile.controls) onControlsRestored?.(profile.controls);
      return { ok: true, uid: r.uid };
    } catch { /* 連不上帳號伺服器：試試這個瀏覽器裡的本機帳號 */ }
    const accounts = loadAccounts();
    const accountIdx = accounts.findIndex(
      (a) => a.username.toLowerCase() === username.toLowerCase() && a.passwordHash
    );
    if (accountIdx < 0) {
      return { ok: false, error: '帳號或密碼錯誤' };
    }
    const account = accounts[accountIdx];
    const check = await verifyLocalPassword(password, account.uid, account.passwordHash);
    if (!check.ok) {
      return { ok: false, error: '帳號或密碼錯誤' };
    }
    if (check.upgradedHash) {
      accounts[accountIdx] = { ...account, passwordHash: check.upgradedHash };
      saveAccounts(accounts);
    }
    saveToken(null);
    saveSessionUid(account.uid);
    const profile = { ...DEFAULT_PROFILE, ...account.profile };
    set({ uid: account.uid, username: account.username, ...profile });
    if (profile.controls) onControlsRestored?.(profile.controls);
    return { ok: true, uid: account.uid };
  },

  changePassword: async (currentPassword, newPassword) => {
    const st = get();
    if (!st.username || st.uid === 'GUEST') {
      return { ok: false, error: '請先登入帳號' };
    }
    if (!currentPassword || !newPassword) {
      return { ok: false, error: '請輸入目前密碼與新密碼' };
    }
    if (currentPassword === newPassword) {
      return { ok: false, error: '新密碼不可與目前密碼相同' };
    }
    const pwCheck = validatePasswordStrength(newPassword, st.username);
    if (!pwCheck.ok) {
      return { ok: false, error: pwCheck.error! };
    }
    const token = loadToken();
    if (token) {
      try {
        const r = await callServer('/change-password', { currentPassword, newPassword }, token);
        if (!r.ok) return { ok: false, error: r.error };
        if ('token' in r && r.token) saveToken(r.token);
        return { ok: true };
      } catch {
        return { ok: false, error: '無法連線到帳號伺服器，請稍後再試' };
      }
    }
    // 僅本機離線帳號：驗證並以 PBKDF2-SHA256 更新密碼雜湊
    const accounts = loadAccounts();
    const idx = accounts.findIndex((a) => a.uid === st.uid && a.passwordHash);
    if (idx < 0) return { ok: false, error: '登入驗證已失效，請重新登入' };
    const check = await verifyLocalPassword(currentPassword, st.uid, accounts[idx].passwordHash);
    if (!check.ok) return { ok: false, error: '目前密碼錯誤' };
    accounts[idx] = { ...accounts[idx], passwordHash: await hashLocalPassword(newPassword, st.uid) };
    saveAccounts(accounts);
    return { ok: true };
  },

  logoutAll: async () => {
    const token = loadToken();
    if (token) {
      try {
        const r = await callServer('/logout-all', {}, token);
        if (!r.ok) return { ok: false, error: r.error };
      } catch {
        return { ok: false, error: '無法連線到帳號伺服器，請稍後再試' };
      }
    }
    saveToken(null);
    saveSessionUid(null);
    const guest = loadGuestProfile();
    set({ uid: 'GUEST', username: null, ...guest });
    if (guest.controls) onControlsRestored?.(guest.controls);
    return { ok: true };
  },

  logout: () => {
    const token = loadToken();
    if (token) void callServer('/logout', {}, token).catch(() => { /* offline */ });
    saveToken(null);
    saveSessionUid(null);
    const guest = loadGuestProfile();
    set({ uid: 'GUEST', username: null, ...guest });
    if (guest.controls) onControlsRestored?.(guest.controls);
  },

  setNickname: (nickname) => {
    const state = get();
    const clean = nickname.trim().slice(0, 16) || state.username || 'Guest';
    const next: PlayerProfile = {
      nickname: clean,
      avatarDataUrl: state.avatarDataUrl,
      wins: state.wins,
      losses: state.losses,
      totalKos: state.totalKos,
      controls: state.controls,
    };
    persistActiveProfile(state.uid, next);
    set(next);
  },

  setAvatar: (avatarDataUrl) => {
    const state = get();
    if (!state.username || state.uid === 'GUEST') return;
    const next: PlayerProfile = {
      nickname: state.nickname,
      avatarDataUrl,
      wins: state.wins,
      losses: state.losses,
      totalKos: state.totalKos,
      controls: state.controls,
    };
    persistActiveProfile(state.uid, next);
    set(next);
  },

  saveControls: (controls) => {
    const state = get();
    const next: PlayerProfile = {
      nickname: state.nickname,
      avatarDataUrl: state.avatarDataUrl,
      wins: state.wins,
      losses: state.losses,
      totalKos: state.totalKos,
      controls,
    };
    persistActiveProfile(state.uid, next);
    set(next);
  },

  recordMatch: (won, kos) => {
    const state = get();
    const next: PlayerProfile = {
      nickname: state.nickname,
      avatarDataUrl: state.avatarDataUrl,
      wins: state.wins + (won ? 1 : 0),
      losses: state.losses + (won ? 0 : 1),
      totalKos: state.totalKos + kos,
      controls: state.controls,
    };
    persistActiveProfile(state.uid, next);
    set(next);
  },

  resetStats: () => {
    const state = get();
    const next: PlayerProfile = {
      nickname: state.nickname,
      avatarDataUrl: state.avatarDataUrl,
      wins: 0,
      losses: 0,
      totalKos: 0,
      controls: state.controls,
    };
    persistActiveProfile(state.uid, next);
    set(next);
  },
}));

export const MAX_AVATAR_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_AVATAR_DATA_URL_LEN = 60_000;

/** Resize an uploaded image file to a 128x128 square JPEG data URL for localStorage. */
export function resizeAvatarFile(file: File): Promise<string> {
  if (!file.type || !file.type.startsWith('image/')) {
    return Promise.reject(new Error('請選擇圖片檔案（JPG / PNG / WebP）'));
  }
  if (file.size > MAX_AVATAR_FILE_BYTES) {
    return Promise.reject(new Error('頭貼檔案不能超過 2 MB，請選擇較小的圖片'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取圖片失敗'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('圖片格式無效'));
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('無法建立畫布'));
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        let out = canvas.toDataURL('image/jpeg', 0.82);
        if (out.length > MAX_AVATAR_DATA_URL_LEN) out = canvas.toDataURL('image/jpeg', 0.65);
        if (out.length > MAX_AVATAR_DATA_URL_LEN) {
          return reject(new Error('壓縮後頭貼仍過大，請換一張圖片'));
        }
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// 啟動時如果是伺服器帳號，向伺服器拿最新的戰績（可能在別的裝置累積過）
if (typeof window !== 'undefined') {
  const token = loadToken();
  if (token && useProfileStore.getState().uid !== 'GUEST') {
    void callServer('/me', {}, token).then((r) => {
      if (r.ok && 'uid' in r) {
        const profile = { ...DEFAULT_PROFILE, ...r.profile };
        cacheServerAccount(r.uid, r.username, profile);
        useProfileStore.setState({ uid: r.uid, username: r.username, ...profile });
        if (profile.controls) onControlsRestored?.(profile.controls);
      } else {
        // token 失效：保留本機資料，但之後存檔不再同步
        saveToken(null);
      }
    }).catch(() => { /* offline */ });
  }
}
