import { useEffect, useState } from 'react'
import { tc } from '../game/content'
import { useLangStore } from '../game/i18n'
import { useFriendsStore } from '../game/friends'
import { useProfileStore } from '../game/profile'
import { useGameStore } from '../game/store'
import {
  cancelFriendRequest,
  ensurePresenceWs,
  inviteFriendToRoom,
  joinRoom,
  removeFriend,
  respondFriendRequest,
  sendFriendRequest,
  sendPresence,
  syncFriendsHttp,
  useNetStore,
} from '../game/net'

/** 啟動時與角色狀態／暱稱／戰績／對戰狀態變更時自動同步在線狀態與好友資料（WebSocket + HTTPS 雙軌） */
export function useFriendsPresenceSync() {
  const uid = useProfileStore((s) => s.uid)
  const username = useProfileStore((s) => s.username)
  const nickname = useProfileStore((s) => s.nickname)
  const avatarDataUrl = useProfileStore((s) => s.avatarDataUrl)
  const wins = useProfileStore((s) => s.wins)
  const losses = useProfileStore((s) => s.losses)
  const totalKos = useProfileStore((s) => s.totalKos)
  const phase = useGameStore((s) => s.phase)

  useEffect(() => {
    ensurePresenceWs()
    void syncFriendsHttp()
    const t = setTimeout(() => sendPresence(), 150)
    return () => clearTimeout(t)
  }, [uid, username, nickname, avatarDataUrl, wins, losses, totalKos, phase])

  useEffect(() => {
    const refresh = () => {
      ensurePresenceWs()
      void syncFriendsHttp()
    }
    const onVis = () => { if (!document.hidden) refresh() }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', onVis)
    const iv = phase !== 'playing' && !!username && uid !== 'GUEST'
      ? window.setInterval(() => { void syncFriendsHttp() }, 12_000)
      : null
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', onVis)
      if (iv !== null) window.clearInterval(iv)
    }
  }, [uid, username, phase])
}

const FRIENDS_PER_PAGE = 10
type FriendSort = 'online' | 'wins' | 'winRate' | 'kos' | 'name'

const winRateText = (w = 0, l = 0) => (w + l > 0 ? `${Math.round((w / (w + l)) * 100)}%` : '0%')
const friendWinRate = (w = 0, l = 0) => (w + l > 0 ? w / (w + l) : -1)
const onlineRank = (online?: boolean, inMatch?: boolean) => (!online ? 2 : inMatch ? 1 : 0)

const formatLastSeen = (lastSeenAt?: number | null, nowMs = Date.now()): string | null => {
  if (!lastSeenAt || !Number.isFinite(lastSeenAt)) return null
  const diffSec = Math.max(0, Math.floor((nowMs - lastSeenAt) / 1000))
  if (diffSec < 60) return tc('剛剛上線')
  if (diffSec < 3600) return tc('{n} 分鐘前上線', { n: Math.floor(diffSec / 60) })
  if (diffSec < 86400) return tc('{n} 小時前上線', { n: Math.floor(diffSec / 3600) })
  if (diffSec < 86400 * 30) return tc('{n} 天前上線', { n: Math.floor(diffSec / 86400) })
  return tc('{n} 個月前上線', { n: Math.floor(diffSec / (86400 * 30)) })
}

const statusBadgeOf = (u: { online?: boolean; inMatch?: boolean; lastSeenAt?: number | null }, nowMs = Date.now()) => {
  if (u.online) {
    return {
      label: u.inMatch ? tc('戰鬥中') : tc('大廳中'),
      textCls: u.inMatch ? 'text-orange-300' : 'text-emerald-300',
      dotCls: u.inMatch ? 'bg-orange-400' : 'bg-emerald-400',
    }
  }
  const lastSeenText = formatLastSeen(u.lastSeenAt, nowMs)
  return {
    label: lastSeenText ?? tc('離線'),
    textCls: lastSeenText ? 'text-white/50' : 'text-white/40',
    dotCls: 'bg-zinc-500',
  }
}

/** 房間邀請與好友邀請浮動通知（僅在非戰鬥中顯示，點擊即可進房或審核好友） */
export function RoomInviteToast() {
  useLangStore((st) => st.lang)
  const phase = useGameStore((s) => s.phase)
  const myUid = useProfileStore((s) => s.uid)
  const myUsername = useProfileStore((s) => s.username)
  const isLoggedIn = !!myUsername && myUid !== 'GUEST'
  const invites = useFriendsStore((s) => s.roomInvites)
  const incoming = useFriendsStore((s) => s.incoming)
  const dismissedReqUids = useFriendsStore((s) => s.dismissedReqUids)
  const dismiss = useFriendsStore((s) => s.dismissRoomInvite)
  const dismissReq = useFriendsStore((s) => s.dismissIncomingToast)
  const setNotice = useFriendsStore((s) => s.setNotice)

  const pendingReqs = isLoggedIn ? incoming.filter((r) => !dismissedReqUids.includes(r.uid)) : []
  if (phase === 'playing' || (invites.length === 0 && pendingReqs.length === 0)) return null

  return (
    <div className="pointer-events-auto fixed right-4 top-16 z-[75] flex w-80 max-w-[90vw] flex-col gap-2">
      {invites.map((inv) => (
        <div
          key={inv.id}
          className="rounded-2xl border-2 border-yellow-300/75 bg-black/95 p-3 text-white shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-yellow-300/60 bg-zinc-900 text-sm font-black">
              {inv.from.avatar ? (
                <img src={inv.from.avatar} alt="" className="h-full w-full object-cover" />
              ) : (
                inv.from.nickname.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-black text-yellow-300">{tc('房間對戰邀請')}</div>
              <div className="truncate text-xs text-white/90">
                {tc('{name} 邀請你加入房號', { name: inv.from.nickname })}{' '}
                <span className="font-mono font-black text-yellow-300">{inv.roomCode}</span>
              </div>
            </div>
          </div>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                dismiss(inv.id)
                joinRoom(inv.roomCode)
                setNotice(true, tc('正在加入房間 {code}...', { code: inv.roomCode }))
              }}
              className="flex-1 rounded-lg bg-yellow-300 py-1.5 text-xs font-black text-black hover:bg-yellow-200 active:scale-95 transition"
            >
              {tc('接受並進房')}
            </button>
            <button
              type="button"
              onClick={() => dismiss(inv.id)}
              className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white/80 hover:bg-white/25"
            >
              {tc('婉拒')}
            </button>
          </div>
        </div>
      ))}
      {pendingReqs.map((req) => (
        <div
          key={`req-${req.uid}`}
          className="rounded-2xl border-2 border-cyan-300/70 bg-black/95 p-3 text-white shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-cyan-300/60 bg-zinc-900 text-sm font-black">
              {req.avatar ? (
                <img src={req.avatar} alt="" className="h-full w-full object-cover" />
              ) : (
                req.nickname.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-black text-cyan-300">{tc('收到好友邀請')}</div>
              <div className="truncate text-xs text-white/90">
                <span className="font-black">{req.nickname}</span>{' '}
                <span className="font-mono text-[10px] text-white/55">({req.uid})</span>
              </div>
            </div>
          </div>
          <div className="mt-2.5 flex gap-1.5">
            <button
              type="button"
              onClick={() => respondFriendRequest(req.uid, true)}
              className="flex-1 rounded-lg bg-yellow-300 py-1.5 text-xs font-black text-black hover:bg-yellow-200 active:scale-95 transition"
            >
              {tc('接受')}
            </button>
            <button
              type="button"
              onClick={() => respondFriendRequest(req.uid, false)}
              className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white/80 hover:bg-red-500/80"
            >
              {tc('拒絕')}
            </button>
            <button
              type="button"
              onClick={() => dismissReq(req.uid)}
              className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white/55 hover:bg-white/20"
            >
              {tc('稍後')}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

/** 好友系統彈窗（純黑底＋亮黃按鈕，無 emoji） */
export function FriendsModal({ open, onClose, onOpenLogin }: { open: boolean; onClose: () => void; onOpenLogin?: () => void }) {
  useLangStore((st) => st.lang)
  const [inspectUid, setInspectUid] = useState<string | null>(null)
  const [uidInput, setUidInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<FriendSort>('online')
  const [page, setPage] = useState(1)
  const [copied, setCopied] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const myUid = useProfileStore((s) => s.uid)
  const myUsername = useProfileStore((s) => s.username)
  const isLoggedIn = !!myUsername && myUid !== 'GUEST'
  const friends = useFriendsStore((s) => s.friends)
  const incoming = useFriendsStore((s) => s.incoming)
  const outgoing = useFriendsStore((s) => s.outgoing)
  const notice = useFriendsStore((s) => s.notice)
  const clearNotice = useFriendsStore((s) => s.clearNotice)
  const netRole = useNetStore((s) => s.role)
  const roomCode = useNetStore((s) => s.roomCode)

  useEffect(() => {
    if (!open) return
    setNowMs(Date.now())
    ensurePresenceWs()
    sendPresence()
    void syncFriendsHttp()
    const iv = window.setInterval(() => {
      void syncFriendsHttp()
    }, 5_000)
    const clockIv = window.setInterval(() => {
      setNowMs(Date.now())
    }, 30_000)
    return () => {
      window.clearInterval(iv)
      window.clearInterval(clockIv)
    }
  }, [open])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => clearNotice(), 3200)
    return () => clearTimeout(t)
  }, [notice, clearNotice])

  useEffect(() => {
    setPage(1)
  }, [searchQuery, sortBy])

  if (!open) return null

  const submitAdd = () => {
    const clean = uidInput.trim()
    if (!clean) return
    sendFriendRequest(clean)
    setUidInput('')
  }

  const q = searchQuery.trim().toLowerCase()
  const filteredFriends = friends
    .filter((fr) => !q || fr.nickname.toLowerCase().includes(q) || fr.uid.toLowerCase().includes(q))
    .slice()
    .sort((a, b) => {
      if (sortBy === 'online') {
        const od = onlineRank(a.online, a.inMatch) - onlineRank(b.online, b.inMatch)
        if (od !== 0) return od
        const wd = (b.wins ?? 0) - (a.wins ?? 0)
        if (wd !== 0) return wd
        return a.nickname.localeCompare(b.nickname, 'zh-Hant')
      }
      if (sortBy === 'wins') {
        return ((b.wins ?? 0) - (a.wins ?? 0)) || ((b.totalKos ?? 0) - (a.totalKos ?? 0)) || a.nickname.localeCompare(b.nickname, 'zh-Hant')
      }
      if (sortBy === 'winRate') {
        const rd = friendWinRate(b.wins, b.losses) - friendWinRate(a.wins, a.losses)
        if (rd !== 0) return rd
        return ((b.wins ?? 0) - (a.wins ?? 0)) || a.nickname.localeCompare(b.nickname, 'zh-Hant')
      }
      if (sortBy === 'kos') {
        return ((b.totalKos ?? 0) - (a.totalKos ?? 0)) || ((b.wins ?? 0) - (a.wins ?? 0)) || a.nickname.localeCompare(b.nickname, 'zh-Hant')
      }
      return a.nickname.localeCompare(b.nickname, 'zh-Hant')
    })
  const totalPages = Math.max(1, Math.ceil(filteredFriends.length / FRIENDS_PER_PAGE))
  const safePage = Math.min(page, totalPages)
  const pageStart = (safePage - 1) * FRIENDS_PER_PAGE
  const pagedFriends = filteredFriends.slice(pageStart, pageStart + FRIENDS_PER_PAGE)

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-yellow-300/35 bg-black/95 p-5 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 頂部標題與我的 UID */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-lg font-black tracking-wide text-yellow-300">{tc('好友系統')}</h2>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-white/70">
              {isLoggedIn ? (
                <>
                  <span>{tc('我的 UID：')}</span>
                  <span className="rounded bg-yellow-300/15 px-1.5 py-0.5 font-mono font-black text-yellow-200">{myUid}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(myUid).catch(() => { })
                      setCopied(true)
                      setTimeout(() => setCopied(false), 1400)
                    }}
                    className="rounded bg-yellow-300 px-1.5 py-0.5 text-[10px] font-black text-black hover:bg-yellow-200"
                  >
                    {copied ? tc('已複製') : tc('複製')}
                  </button>
                </>
              ) : (
                <span className="text-amber-300">{tc('訪客模式（登入後取得專屬 UID）')}</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-sm font-black text-white/80 hover:bg-yellow-300 hover:text-black"
          >
            ✕
          </button>
        </div>

        {!isLoggedIn ? (
          <div className="mt-4 rounded-2xl border border-yellow-300/35 bg-white/5 p-5 text-center space-y-3">
            <div className="text-sm font-black text-yellow-300">{tc('加入好友前請先登入帳號')}</div>
            <p className="text-xs leading-relaxed text-white/75">
              {tc('登入或註冊帳號取得專屬 8 位數 UID 後，即可加入好友、邀請進房並跨裝置保存好友清單。')}
            </p>
            {onOpenLogin && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="w-full rounded-xl bg-yellow-300 py-2.5 text-xs font-black text-black hover:bg-yellow-200 active:scale-95 transition"
              >
                {tc('前往登入 / 註冊帳號')}
              </button>
            )}
          </div>
        ) : (
          <>
            {/* 輸入 UID 加好友 */}
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={uidInput}
                onChange={(e) => setUidInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') submitAdd() }}
                placeholder={tc('輸入好友的 UID')}
                className="min-w-0 flex-1 rounded-xl border border-white/20 bg-zinc-950 px-3 py-2 font-mono text-xs text-white placeholder-white/40 outline-none focus:border-yellow-300"
              />
              <button
                type="button"
                onClick={submitAdd}
                className="shrink-0 rounded-xl bg-yellow-300 px-3.5 py-2 text-xs font-black text-black hover:bg-yellow-200 active:scale-95 transition"
              >
                {tc('+ 加好友')}
              </button>
            </div>

            {notice && (
              <div className={`mt-2.5 rounded-lg px-3 py-1.5 text-xs font-bold ${notice.ok ? 'bg-yellow-300/15 text-yellow-200 border border-yellow-300/40' : 'bg-red-500/20 text-red-200 border border-red-400/40'}`}>
                {tc(notice.text)}
              </div>
            )}

            <div className="mt-4 max-h-[50vh] space-y-4 overflow-y-auto pr-1">
              {/* 待審核（收到的好友邀請） */}
              {incoming.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-black text-yellow-300">{tc('待審核邀請（{n}）', { n: incoming.length })}</div>
                  <div className="space-y-1.5">
                    {incoming.map((req) => {
                      const st = statusBadgeOf(req, nowMs)
                      return (
                        <div key={req.uid} className="flex items-center justify-between gap-2 rounded-xl border border-yellow-300/35 bg-yellow-300/10 px-3 py-2">
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-yellow-300/40 bg-zinc-900 text-xs font-black">
                              <div className="h-full w-full overflow-hidden rounded-full flex items-center justify-center">
                                {req.avatar ? <img src={req.avatar} alt="" className="h-full w-full object-cover" /> : req.nickname.slice(0, 1).toUpperCase()}
                              </div>
                              <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-black ${st.dotCls}`} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-black text-white">{req.nickname}</span>
                                <span className={`shrink-0 text-[10px] font-bold ${st.textCls}`}>{st.label}</span>
                              </div>
                              <div className="font-mono text-[10px] text-white/55">UID: {req.uid}</div>
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-1.5">
                            <button
                              type="button"
                              onClick={() => respondFriendRequest(req.uid, true)}
                              className="rounded-lg bg-yellow-300 px-2.5 py-1 text-xs font-black text-black hover:bg-yellow-200"
                            >
                              {tc('接受')}
                            </button>
                            <button
                              type="button"
                              onClick={() => respondFriendRequest(req.uid, false)}
                              className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold text-white/80 hover:bg-red-500/80"
                            >
                              {tc('拒絕')}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* 好友清單（含搜尋、排序、每 10 位分頁與戰績查看） */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-black text-white/80">
                  <span>{tc('好友列表（{n}）', { n: friends.length })}</span>
                  {roomCode && <span className="font-mono text-[10px] text-yellow-300">{tc('目前房號：{code}', { code: roomCode })}</span>}
                </div>
                {friends.length > 0 && (
                  <div className="mb-2.5 space-y-1.5">
                    <div className="relative flex items-center">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={tc('搜尋好友暱稱或 UID')}
                        className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-1.5 pr-8 text-xs text-white placeholder-white/40 outline-none focus:border-yellow-300"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label={tc('清除搜尋')}
                          className="absolute right-2 rounded px-1 text-xs font-bold text-white/50 hover:text-white"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="mr-0.5 text-[10px] font-bold text-white/45">{tc('排序：')}</span>
                      {([
                        ['online', '在線優先'],
                        ['wins', '勝場'],
                        ['winRate', '勝率'],
                        ['kos', '總擊墜'],
                        ['name', '名稱'],
                      ] as const).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSortBy(key)}
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-black transition ${sortBy === key ? 'bg-yellow-300 text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
                        >
                          {tc(label)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {friends.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/15 py-6 text-center text-xs text-white/45">
                    {tc('還沒有好友，輸入對方的 UID 送出邀請吧！')}
                  </div>
                ) : filteredFriends.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/15 py-6 text-center text-xs text-white/45">
                    {tc('找不到符合「{q}」的好友', { q: searchQuery.trim() })}
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      {pagedFriends.map((fr) => {
                      const canInvite = !!fr.online && !fr.inMatch && netRole !== 'guest'
                      const st = statusBadgeOf(fr, nowMs)
                      const w = fr.wins ?? 0
                      const l = fr.losses ?? 0
                      const kos = fr.totalKos ?? 0
                      const expanded = inspectUid === fr.uid
                      return (
                        <div key={fr.uid} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-zinc-900 text-xs font-black">
                                <div className="h-full w-full overflow-hidden rounded-full flex items-center justify-center">
                                  {fr.avatar ? <img src={fr.avatar} alt="" className="h-full w-full object-cover" /> : fr.nickname.slice(0, 1).toUpperCase()}
                                </div>
                                <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-black ${st.dotCls}`} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-xs font-black text-white">{fr.nickname}</span>
                                  <span className={`shrink-0 text-[10px] font-bold ${st.textCls}`}>{st.label}</span>
                                </div>
                                <div className="font-mono text-[10px] text-white/55">
                                  {tc('{w}勝 {l}敗 · 勝率 {rate}', { w, l, rate: winRateText(w, l) })}
                                </div>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setInspectUid(expanded ? null : fr.uid)}
                                className={`rounded-lg px-2 py-1 text-[11px] font-black transition ${expanded ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/85 hover:bg-white/25'}`}
                              >
                                {tc('戰績')}
                              </button>
                              <button
                                type="button"
                                disabled={!canInvite}
                                onClick={() => inviteFriendToRoom(fr.uid)}
                                title={!fr.online ? tc('對方離線中') : fr.inMatch ? tc('對方正在戰鬥中，無法邀請') : netRole === 'guest' ? tc('僅房主可邀請進房') : tc('邀請進入你的房間')}
                                className="rounded-lg bg-yellow-300 px-2.5 py-1 text-[11px] font-black text-black hover:bg-yellow-200 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/35 transition"
                              >
                                {fr.inMatch ? tc('戰鬥中') : tc('邀請進房')}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFriend(fr.uid)}
                                title={tc('刪除好友')}
                                className="rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white/70 hover:bg-red-500/80 hover:text-white"
                              >
                                {tc('刪除')}
                              </button>
                            </div>
                          </div>
                          {expanded && (
                            <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-lg border border-yellow-300/25 bg-black/70 p-2 text-center">
                              <div>
                                <div className="text-[10px] text-white/50">{tc('勝場')}</div>
                                <div className="font-mono text-sm font-black text-yellow-300">{w}</div>
                              </div>
                              <div>
                                <div className="text-[10px] text-white/50">{tc('敗場')}</div>
                                <div className="font-mono text-sm font-black text-white/85">{l}</div>
                              </div>
                              <div>
                                <div className="text-[10px] text-white/50">{tc('勝率')}</div>
                                <div className="font-mono text-sm font-black text-emerald-300">{winRateText(w, l)}</div>
                              </div>
                              <div>
                                <div className="text-[10px] text-white/50">{tc('總擊墜')}</div>
                                <div className="font-mono text-sm font-black text-orange-300">{kos}</div>
                              </div>
                              <div className="col-span-4 border-t border-white/10 pt-1 font-mono text-[10px] text-white/45">
                                UID: {fr.uid}
                              </div>
                            </div>
                          )}
                        </div>
                      )
                      })}
                    </div>
                    {totalPages > 1 && (
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px]">
                        <span className="font-mono text-white/55">
                          {tc('第 {p}/{t} 頁 · 共 {n} 位', { p: safePage, t: totalPages, n: filteredFriends.length })}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="rounded-lg bg-white/10 px-2 py-1 font-bold text-white/80 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            {tc('上一頁')}
                          </button>
                          {Array.from({ length: totalPages }, (_, i) => i + 1)
                            .filter((n) => totalPages <= 5 || n === 1 || n === totalPages || Math.abs(n - safePage) <= 1)
                            .map((n, idx, arr) => (
                              <span key={n} className="flex items-center gap-1">
                                {idx > 0 && n - arr[idx - 1] > 1 && <span className="px-0.5 text-white/40">…</span>}
                                <button
                                  type="button"
                                  onClick={() => setPage(n)}
                                  className={`min-w-[1.5rem] rounded-lg px-1.5 py-1 font-mono font-black transition ${n === safePage ? 'bg-yellow-300 text-black' : 'bg-white/10 text-white/75 hover:bg-white/20'}`}
                                >
                                  {n}
                                </button>
                              </span>
                            ))}
                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            className="rounded-lg bg-white/10 px-2 py-1 font-bold text-white/80 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            {tc('下一頁')}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {outgoing.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-black text-white/75">{tc('等待對方審核中（{n}）', { n: outgoing.length })}</div>
                  <div className="space-y-1.5">
                    {outgoing.map((o) => {
                      const st = statusBadgeOf(o, nowMs)
                      return (
                        <div key={o.uid} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-zinc-900 text-xs font-black">
                              <div className="h-full w-full overflow-hidden rounded-full flex items-center justify-center">
                                {o.avatar ? <img src={o.avatar} alt="" className="h-full w-full object-cover" /> : o.nickname.slice(0, 1).toUpperCase()}
                              </div>
                              <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-black ${st.dotCls}`} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-black text-white">{o.nickname}</span>
                                <span className={`shrink-0 text-[10px] font-bold ${st.textCls}`}>{st.label}</span>
                              </div>
                              <div className="font-mono text-[10px] text-white/55">UID: {o.uid}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => cancelFriendRequest(o.uid)}
                            className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/75 hover:bg-red-500/80 hover:text-white transition"
                          >
                            {tc('取消邀請')}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/** 獨立勝場排行榜彈窗 */
export function LeaderboardModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useLangStore((st) => st.lang)
  const [rankScope, setRankScope] = useState<'all' | 'friends'>('all')
  const myUid = useProfileStore((s) => s.uid)
  const myUsername = useProfileStore((s) => s.username)
  const isLoggedIn = !!myUsername && myUid !== 'GUEST'
  const myNick = useProfileStore((s) => s.nickname)
  const myAvatar = useProfileStore((s) => s.avatarDataUrl)
  const myWins = useProfileStore((s) => s.wins)
  const myLosses = useProfileStore((s) => s.losses)
  const myKos = useProfileStore((s) => s.totalKos)
  const friends = useFriendsStore((s) => s.friends)
  const leaderboard = useFriendsStore((s) => s.leaderboard)

  useEffect(() => {
    if (!open) return
    ensurePresenceWs()
    sendPresence()
    void syncFriendsHttp()
    const iv = window.setInterval(() => {
      void syncFriendsHttp()
    }, 5_000)
    return () => window.clearInterval(iv)
  }, [open])

  if (!open) return null

  const friendUidSet = new Set(isLoggedIn ? [myUid, ...friends.map((f) => f.uid)] : [])
  const rawBoard = leaderboard.length > 0
    ? leaderboard
    : isLoggedIn
      ? [{ uid: myUid, nickname: myNick, avatar: myAvatar, wins: myWins, losses: myLosses, totalKos: myKos, online: true }]
      : []
  const rankList = (rankScope === 'friends' ? rawBoard.filter((u) => friendUidSet.has(u.uid)) : rawBoard)
    .slice()
    .sort((a, b) => ((b.wins ?? 0) - (a.wins ?? 0)) || ((b.totalKos ?? 0) - (a.totalKos ?? 0)))

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-yellow-300/35 bg-black/95 p-5 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-lg font-black tracking-wide text-yellow-300">{tc('勝場排行榜')}</h2>
            <div className="mt-0.5 text-xs text-white/65">{tc('依勝場數與總擊墜數排名')}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-sm font-black text-white/80 hover:bg-yellow-300 hover:text-black"
          >
            ✕
          </button>
        </div>

        <div className="mt-3">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-black text-white/75">{tc('依勝場數排名')}</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setRankScope('all')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-black transition ${rankScope === 'all' ? 'bg-yellow-300 text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
              >
                {tc('全服排名')}
              </button>
              <button
                type="button"
                onClick={() => setRankScope('friends')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-black transition ${rankScope === 'friends' ? 'bg-yellow-300 text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
              >
                {tc('好友排名')}
              </button>
            </div>
          </div>
          <div className="max-h-[55vh] space-y-1.5 overflow-y-auto pr-1">
            {rankList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 py-6 text-center text-xs text-white/45">
                {rankScope === 'friends'
                  ? (isLoggedIn ? tc('目前還沒有好友排行紀錄') : tc('登入帳號後即可查看好友排名'))
                  : tc('目前還沒有排行榜資料')}
              </div>
            ) : (
              rankList.map((u, idx) => {
                const isMe = isLoggedIn && u.uid === myUid
                const rankColor = idx === 0 ? 'text-yellow-300' : idx === 1 ? 'text-slate-200' : idx === 2 ? 'text-amber-500' : 'text-white/50'
                const w = u.wins ?? 0
                const l = u.losses ?? 0
                return (
                  <div
                    key={u.uid}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 ${isMe ? 'border-yellow-300/60 bg-yellow-300/12' : 'border-white/10 bg-white/5'}`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span className={`w-6 shrink-0 text-center font-mono text-sm font-black ${rankColor}`}>#{idx + 1}</span>
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-zinc-900 text-xs font-black">
                        {u.avatar ? <img src={u.avatar} alt="" className="h-full w-full object-cover" /> : u.nickname.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-black text-white">{u.nickname}</span>
                          {isMe && <span className="rounded bg-yellow-300 px-1 py-0 text-[9px] font-black text-black">{tc('你')}</span>}
                        </div>
                        <div className="font-mono text-[10px] text-white/50">
                          {tc('勝率 {rate} · {kos} 擊墜', { rate: winRateText(w, l), kos: u.totalKos ?? 0 })}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-base font-black text-yellow-300">{tc('{w} 勝', { w })}</div>
                      <div className="font-mono text-[10px] text-white/45">{tc('{l} 敗', { l })}</div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
