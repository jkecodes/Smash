import { useEffect, useState } from 'react'
import { tc } from '../game/content'
import { useLangStore } from '../game/i18n'
import { useFriendsStore } from '../game/friends'
import { useProfileStore } from '../game/profile'
import { useGameStore } from '../game/store'
import {
  ensurePresenceWs,
  inviteFriendToRoom,
  joinRoom,
  removeFriend,
  respondFriendRequest,
  sendFriendRequest,
  sendPresence,
  useNetStore,
} from '../game/net'

/** 啟動時與角色狀態／暱稱／戰績／對戰狀態變更時自動同步在線狀態 */
export function useFriendsPresenceSync() {
  const uid = useProfileStore((s) => s.uid)
  const nickname = useProfileStore((s) => s.nickname)
  const avatarDataUrl = useProfileStore((s) => s.avatarDataUrl)
  const wins = useProfileStore((s) => s.wins)
  const losses = useProfileStore((s) => s.losses)
  const totalKos = useProfileStore((s) => s.totalKos)
  const phase = useGameStore((s) => s.phase)

  useEffect(() => {
    ensurePresenceWs()
    const t = setTimeout(() => sendPresence(), 150)
    return () => clearTimeout(t)
  }, [uid, nickname, avatarDataUrl, wins, losses, totalKos, phase])
}

const winRateText = (w = 0, l = 0) => (w + l > 0 ? `${Math.round((w / (w + l)) * 100)}%` : '0%')

/** 房間邀請浮動通知（僅在非戰鬥中顯示，點擊即可直接進房） */
export function RoomInviteToast() {
  useLangStore((st) => st.lang)
  const phase = useGameStore((s) => s.phase)
  const invites = useFriendsStore((s) => s.roomInvites)
  const dismiss = useFriendsStore((s) => s.dismissRoomInvite)
  const setNotice = useFriendsStore((s) => s.setNotice)

  if (phase === 'playing' || invites.length === 0) return null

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
    </div>
  )
}

/** 好友系統與勝場排行榜彈窗（純黑底＋亮黃按鈕，無 emoji） */
export function FriendsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useLangStore((st) => st.lang)
  const [tab, setTab] = useState<'friends' | 'rank'>('friends')
  const [rankScope, setRankScope] = useState<'all' | 'friends'>('all')
  const [inspectUid, setInspectUid] = useState<string | null>(null)
  const [uidInput, setUidInput] = useState('')
  const [copied, setCopied] = useState(false)
  const myUid = useProfileStore((s) => s.uid)
  const myNick = useProfileStore((s) => s.nickname)
  const myAvatar = useProfileStore((s) => s.avatarDataUrl)
  const myWins = useProfileStore((s) => s.wins)
  const myLosses = useProfileStore((s) => s.losses)
  const myKos = useProfileStore((s) => s.totalKos)
  const friends = useFriendsStore((s) => s.friends)
  const incoming = useFriendsStore((s) => s.incoming)
  const outgoing = useFriendsStore((s) => s.outgoing)
  const leaderboard = useFriendsStore((s) => s.leaderboard)
  const notice = useFriendsStore((s) => s.notice)
  const clearNotice = useFriendsStore((s) => s.clearNotice)
  const netRole = useNetStore((s) => s.role)
  const roomCode = useNetStore((s) => s.roomCode)

  useEffect(() => {
    if (!open) return
    ensurePresenceWs()
    sendPresence()
  }, [open])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => clearNotice(), 3200)
    return () => clearTimeout(t)
  }, [notice, clearNotice])

  if (!open) return null

  const submitAdd = () => {
    const clean = uidInput.trim()
    if (!clean) return
    sendFriendRequest(clean)
    setUidInput('')
  }

  const friendUidSet = new Set([myUid, ...friends.map((f) => f.uid)])
  const rawBoard = leaderboard.length > 0
    ? leaderboard
    : [{ uid: myUid, nickname: myNick, avatar: myAvatar, wins: myWins, losses: myLosses, totalKos: myKos, online: true }]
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
        {/* 頂部標題與我的 UID */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-lg font-black tracking-wide text-yellow-300">{tc('好友系統')}</h2>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-white/70">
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

        {/* 分頁切換：好友列表 / 勝場排行榜 */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`rounded-xl py-1.5 text-xs font-black transition ${tab === 'friends' ? 'bg-yellow-300 text-black' : 'border border-white/15 bg-white/5 text-white/75 hover:bg-white/15'}`}
          >
            {tc('好友列表')}{incoming.length > 0 ? ` (${incoming.length})` : ''}
          </button>
          <button
            type="button"
            onClick={() => { setTab('rank'); sendPresence() }}
            className={`rounded-xl py-1.5 text-xs font-black transition ${tab === 'rank' ? 'bg-yellow-300 text-black' : 'border border-white/15 bg-white/5 text-white/75 hover:bg-white/15'}`}
          >
            {tc('勝場排行榜')}
          </button>
        </div>

        {tab === 'friends' ? (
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
              {/* 待處理好友邀請 */}
              {incoming.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-black text-yellow-300">{tc('好友邀請（{n}）', { n: incoming.length })}</div>
                  <div className="space-y-1.5">
                    {incoming.map((req) => (
                      <div key={req.uid} className="flex items-center justify-between gap-2 rounded-xl border border-yellow-300/35 bg-yellow-300/10 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-black text-white">{req.nickname}</div>
                          <div className="font-mono text-[10px] text-white/60">UID: {req.uid}</div>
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
                    ))}
                  </div>
                </div>
              )}

              {/* 好友清單（含戰績查看） */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-black text-white/80">
                  <span>{tc('好友列表（{n}）', { n: friends.length })}</span>
                  {roomCode && <span className="font-mono text-[10px] text-yellow-300">{tc('目前房號：{code}', { code: roomCode })}</span>}
                </div>
                {friends.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/15 py-6 text-center text-xs text-white/45">
                    {tc('還沒有好友，輸入對方的 UID 送出邀請吧！')}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {friends.map((fr) => {
                      const canInvite = !!fr.online && !fr.inMatch && netRole !== 'guest'
                      const statusLabel = !fr.online ? tc('離線') : fr.inMatch ? tc('戰鬥中') : tc('大廳中')
                      const statusCls = !fr.online ? 'text-white/40' : fr.inMatch ? 'text-orange-300' : 'text-emerald-300'
                      const w = fr.wins ?? 0
                      const l = fr.losses ?? 0
                      const kos = fr.totalKos ?? 0
                      const expanded = inspectUid === fr.uid
                      return (
                        <div key={fr.uid} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-zinc-900 text-xs font-black">
                                {fr.avatar ? <img src={fr.avatar} alt="" className="h-full w-full object-cover" /> : fr.nickname.slice(0, 1).toUpperCase()}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-xs font-black text-white">{fr.nickname}</span>
                                  <span className={`shrink-0 text-[10px] font-bold ${statusCls}`}>{statusLabel}</span>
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
                                title={tc('移除好友')}
                                className="rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white/60 hover:bg-red-500/80 hover:text-white"
                              >
                                ✕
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
                )}
              </div>

              {outgoing.length > 0 && (
                <div>
                  <div className="mb-1 text-[11px] font-bold text-white/50">{tc('已送出等待對方確認（{n}）', { n: outgoing.length })}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {outgoing.map((o) => (
                      <span key={o.uid} className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-white/65">
                        {o.nickname} ({o.uid})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          /* 勝場排行榜 */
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
            <div className="max-h-[52vh] space-y-1.5 overflow-y-auto pr-1">
              {rankList.map((u, idx) => {
                const isMe = u.uid === myUid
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
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
