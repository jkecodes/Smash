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

function loadToken(): string | null {
  try { return localStorage.getItem(TOKEN_STORAGE_KEY); } catch { return null; }
}
function saveToken(t: string | null): void {
  try { if (t) localStorage.setItem(TOKEN_STORAGE_KEY, t); else localStorage.removeItem(TOKEN_STORAGE_KEY); } catch { /* ignore */ }
}

type ServerReply = { ok: true; uid: string; username: string; token?: string; profile: PlayerProfile } | { ok: false; error: string };
/** 呼叫遊戲伺服器的帳號 API；連不上伺服器（例如純靜態網頁）時丟出例外，由呼叫端退回本機帳號 */
async function callServer(route: string, body: unknown): Promise<ServerReply> {
  const res = await fetch('/api/account' + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  nickname: 'PLAYER 1',
  avatarDataUrl: null,
  wins: 0,
  losses: 0,
  totalKos: 0,
};

/** Pure-JS salted password hash (works on non-HTTPS LAN origins where crypto.subtle is unavailable). */
function hashPassword(password: string, salt: string): string {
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
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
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
    // 同步到伺服器（失敗不影響遊戲，下次存檔會再試）
    void callServer('/save', { token, profile }).catch(() => { /* offline */ });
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
    if (password.length < 4) {
      return { ok: false, error: '密碼長度至少需要 4 個字元' };
    }
    try {
      const r = await callServer('/register', { username, password, nickname: rawNickname?.trim() ?? '' });
      if (!r.ok) return { ok: false, error: r.error };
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
      passwordHash: hashPassword(password, uid),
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
      const profile = { ...DEFAULT_PROFILE, ...r.profile };
      cacheServerAccount(r.uid, r.username, profile);
      saveToken(r.token ?? null);
      saveSessionUid(r.uid);
      set({ uid: r.uid, username: r.username, ...profile });
      if (profile.controls) onControlsRestored?.(profile.controls);
      return { ok: true, uid: r.uid };
    } catch { /* 連不上帳號伺服器：試試這個瀏覽器裡的本機帳號 */ }
    const accounts = loadAccounts();
    const account = accounts.find(
      (a) => a.username.toLowerCase() === username.toLowerCase() && a.passwordHash
    );
    if (!account) {
      return { ok: false, error: '找不到此帳號' };
    }
    if (account.passwordHash !== hashPassword(password, account.uid)) {
      return { ok: false, error: '密碼錯誤' };
    }
    saveToken(null);
    saveSessionUid(account.uid);
    const profile = { ...DEFAULT_PROFILE, ...account.profile };
    set({ uid: account.uid, username: account.username, ...profile });
    if (profile.controls) onControlsRestored?.(profile.controls);
    return { ok: true, uid: account.uid };
  },

  logout: () => {
    const token = loadToken();
    if (token) void callServer('/logout', { token }).catch(() => { /* offline */ });
    saveToken(null);
    saveSessionUid(null);
    const guest = loadGuestProfile();
    set({ uid: 'GUEST', username: null, ...guest });
    if (guest.controls) onControlsRestored?.(guest.controls);
  },

  setNickname: (nickname) => {
    const clean = nickname.trim().slice(0, 16) || 'PLAYER 1';
    const state = get();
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

/** Resize an uploaded image file to a 128x128 square JPEG data URL for localStorage. */
export function resizeAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('No canvas context'));
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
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
    void callServer('/me', { token }).then((r) => {
      if (r.ok) {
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
