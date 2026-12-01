import { create } from 'zustand'

export interface FriendUser {
  uid: string
  nickname: string
  avatar?: string | null
  online?: boolean
  inMatch?: boolean
  lastSeenAt?: number | null
  wins?: number
  losses?: number
  totalKos?: number
}

export interface RoomInvite {
  id: string
  from: FriendUser
  roomCode: string
  at: number
}

interface FriendsState {
  friends: FriendUser[]
  incoming: FriendUser[]
  outgoing: FriendUser[]
  leaderboard: FriendUser[]
  roomInvites: RoomInvite[]
  dismissedReqUids: string[]
  notice: { ok: boolean; text: string; at: number } | null
  setSync: (d: { friends: FriendUser[]; incoming: FriendUser[]; outgoing: FriendUser[]; leaderboard?: FriendUser[] }) => void
  updateStatus: (uid: string, patch: Partial<FriendUser>) => void
  pushIncoming: (from: FriendUser) => void
  dismissIncomingToast: (uid: string) => void
  pushRoomInvite: (from: FriendUser, roomCode: string) => void
  dismissRoomInvite: (id: string) => void
  setNotice: (ok: boolean, text: string) => void
  clearNotice: () => void
}

export const useFriendsStore = create<FriendsState>((set) => ({
  friends: [],
  incoming: [],
  outgoing: [],
  leaderboard: [],
  roomInvites: [],
  dismissedReqUids: [],
  notice: null,
  setSync: ({ friends, incoming, outgoing, leaderboard }) => set((s) => {
    const incomingSet = new Set(incoming.map((x) => x.uid))
    return {
      friends,
      incoming,
      outgoing,
      leaderboard: leaderboard ?? s.leaderboard,
      dismissedReqUids: s.dismissedReqUids.filter((u) => incomingSet.has(u)),
    }
  }),
  updateStatus: (uid, patch) => set((s) => ({
    friends: s.friends.map((f) => (f.uid === uid ? { ...f, ...patch } : f)),
    incoming: s.incoming.map((f) => (f.uid === uid ? { ...f, ...patch } : f)),
    outgoing: s.outgoing.map((f) => (f.uid === uid ? { ...f, ...patch } : f)),
  })),
  pushIncoming: (from) => set((s) => ({
    incoming: s.incoming.some((x) => x.uid === from.uid) ? s.incoming : [from, ...s.incoming],
    dismissedReqUids: s.dismissedReqUids.filter((u) => u !== from.uid),
  })),
  dismissIncomingToast: (uid) => set((s) => ({
    dismissedReqUids: s.dismissedReqUids.includes(uid) ? s.dismissedReqUids : [...s.dismissedReqUids, uid],
  })),
  pushRoomInvite: (from, roomCode) => set((s) => {
    const id = `${from.uid}:${roomCode}`
    const next = s.roomInvites.filter((r) => r.id !== id)
    return { roomInvites: [{ id, from, roomCode, at: Date.now() }, ...next].slice(0, 5) }
  }),
  dismissRoomInvite: (id) => set((s) => ({
    roomInvites: s.roomInvites.filter((r) => r.id !== id),
  })),
  setNotice: (ok, text) => set({ notice: { ok, text, at: Date.now() } }),
  clearNotice: () => set({ notice: null }),
}))

export function handleFriendMessage(msg: any): boolean {
  const st = useFriendsStore.getState()
  if (msg.type === 'friendsSync') {
    st.setSync({
      friends: Array.isArray(msg.friends) ? msg.friends : [],
      incoming: Array.isArray(msg.incoming) ? msg.incoming : [],
      outgoing: Array.isArray(msg.outgoing) ? msg.outgoing : [],
      leaderboard: Array.isArray(msg.leaderboard) ? msg.leaderboard : undefined,
    })
    return true
  }
  if (msg.type === 'friendStatus' && msg.uid) {
    st.updateStatus(String(msg.uid), {
      online: !!msg.online,
      inMatch: !!msg.inMatch,
      ...(typeof msg.lastSeenAt === 'number' || msg.lastSeenAt === null ? { lastSeenAt: msg.lastSeenAt } : {}),
      ...(msg.nickname ? { nickname: msg.nickname } : {}),
      ...(msg.avatar !== undefined ? { avatar: msg.avatar } : {}),
      ...(typeof msg.wins === 'number' ? { wins: msg.wins } : {}),
      ...(typeof msg.losses === 'number' ? { losses: msg.losses } : {}),
      ...(typeof msg.totalKos === 'number' ? { totalKos: msg.totalKos } : {}),
    })
    return true
  }
  if (msg.type === 'friendRequestReceived' && msg.from?.uid) {
    st.pushIncoming(msg.from)
    st.setNotice(true, `收到來自 ${msg.from.nickname || msg.from.uid} 的好友邀請！`)
    return true
  }
  if (msg.type === 'roomInviteReceived' && msg.from?.uid && msg.roomCode) {
    st.pushRoomInvite(msg.from, String(msg.roomCode))
    return true
  }
  if (msg.type === 'friendNotice' || msg.type === 'inviteResult') {
    st.setNotice(!!msg.ok, String(msg.message ?? ''))
    return true
  }
  return false
}
