import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { groundSegments, STAGES, type StageDef, type StageId } from '../game/stages'
import { DEVICE } from '../game/quality'
import { ultTimelineClock } from '../game/ai/UltTimelineClock'
import { useGameStore } from '../game/store'
import { StageBackdrop, StageBasePedestal, UpgradedAnimeDecor } from './StageSceneryExtras'

const _artObj = new THREE.Object3D()
const _artCol = new THREE.Color()

function makeCanvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  draw(g, w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** 為 11 位角色各自專屬的場地程序化繪製頂面紋理 (512x256) */
export function useStageSurfaceTexture(stageId: StageId): THREE.CanvasTexture {
  const tex = useMemo(() => {
    return makeCanvasTex(512, 256, (g, w, h) => {
      if (stageId === 'reimu') {
        g.fillStyle = '#5c4448'
        g.fillRect(0, 0, w, h)
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 8; c++) {
            g.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,240,235,0.08)' : 'rgba(0,0,0,0.14)'
            g.fillRect(c * 64 + (r % 2 ? 16 : 0), r * 64, 62, 62)
          }
        }
        // 中央陰陽太極紋飾
        g.fillStyle = '#fef2f2'
        g.beginPath(); g.arc(w / 2, h / 2, 56, 0, Math.PI * 2); g.fill()
        g.fillStyle = '#dc2626'
        g.beginPath(); g.arc(w / 2, h / 2, 56, -Math.PI / 2, Math.PI / 2); g.fill()
        g.beginPath(); g.arc(w / 2, h / 2 - 28, 28, 0, Math.PI * 2); g.fill()
        g.fillStyle = '#fef2f2'
        g.beginPath(); g.arc(w / 2, h / 2 + 28, 28, 0, Math.PI * 2); g.fill()
        g.fillStyle = '#dc2626'; g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h)
      } else if (stageId === 'marisa') {
        g.fillStyle = '#1d193d'
        g.fillRect(0, 0, w, h)
        // 金色八卦法陣與星芒
        g.strokeStyle = 'rgba(250, 204, 21, 0.7)'
        g.lineWidth = 3
        g.beginPath(); g.ellipse(w / 2, h / 2, 102, 70, 0, 0, Math.PI * 2); g.stroke()
        g.beginPath(); g.ellipse(w / 2, h / 2, 72, 50, 0, 0, Math.PI * 2); g.stroke()
        g.beginPath()
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2
          const r = i % 2 === 0 ? 58 : 24
          const px = w / 2 + Math.cos(a) * r
          const py = h / 2 + Math.sin(a) * (r * 0.72)
          if (i === 0) g.moveTo(px, py)
          else g.lineTo(px, py)
        }
        g.closePath(); g.stroke()
        g.fillStyle = 'rgba(250, 204, 21, 0.45)'
        g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h)
      } else if (stageId === 'tetro') {
        g.fillStyle = '#0f172a'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(0, 240, 240, 0.28)'
        g.lineWidth = 2
        for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
        for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
        const blocks: [number, number, string][] = [
          [64, 32, '#00f0f0'], [96, 32, '#00f0f0'], [128, 32, '#00f0f0'],
          [352, 64, '#b84dff'], [384, 64, '#b84dff'], [384, 32, '#b84dff'],
          [224, 160, '#f0f000'], [256, 160, '#f0f000'], [224, 192, '#f0f000'], [256, 192, '#f0f000'],
        ]
        for (const [bx, by, col] of blocks) {
          g.fillStyle = col + '55'
          g.fillRect(bx + 2, by + 2, 28, 28)
        }
      } else if (stageId === 'pacman') {
        g.fillStyle = '#070e22'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#3b82f6'
        g.lineWidth = 4
        g.strokeRect(10, 12, w - 20, h - 24)
        g.strokeRect(48, 42, w - 96, h - 84)
        // 能量豆圓點
        g.fillStyle = '#fde047'
        for (let x = 32; x < w - 20; x += 40) {
          g.beginPath(); g.arc(x, 27, 4, 0, Math.PI * 2); g.fill()
          g.beginPath(); g.arc(x, h - 27, 4, 0, Math.PI * 2); g.fill()
        }
        g.fillStyle = '#fef08a'
        g.beginPath(); g.arc(30, h / 2, 10, 0, Math.PI * 2); g.fill()
        g.beginPath(); g.arc(w - 30, h / 2, 10, 0, Math.PI * 2); g.fill()
      } else if (stageId === 'mario') {
        g.fillStyle = '#9a3412'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#22c55e'
        g.fillRect(0, 0, w, 46)
        g.fillRect(0, h - 46, w, 46)
        g.strokeStyle = '#451a03'
        g.lineWidth = 3
        for (let row = 0; row < 4; row++) {
          const y = 48 + row * 40
          for (let col = 0; col < 8; col++) {
            g.strokeRect(col * 64 + (row % 2 ? 32 : 0), y, 64, 40)
          }
        }
      } else if (stageId === 'invader') {
        g.fillStyle = '#071a0e'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(34, 197, 94, 0.35)'
        g.lineWidth = 2
        for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
        for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
        g.strokeStyle = '#4ade80'
        g.lineWidth = 4
        g.beginPath(); g.ellipse(w / 2, h / 2, 85, 58, 0, 0, Math.PI * 2); g.stroke()
        g.fillStyle = '#22c55e'
        g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h)
      } else if (stageId === 'bomber') {
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 8; c++) {
            g.fillStyle = (r + c) % 2 === 0 ? '#16a34a' : '#15803d'
            g.fillRect(c * 64, r * 64, 64, 64)
          }
        }
        g.strokeStyle = 'rgba(251, 146, 60, 0.8)'
        g.lineWidth = 5
        g.strokeRect(8, 8, w - 16, h - 16)
      } else if (stageId === 'snake') {
        g.fillStyle = '#183a22'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(74, 222, 128, 0.25)'
        g.lineWidth = 2
        for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
        for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
        // LCD 紅蘋果像素
        g.fillStyle = '#ef4444'
        g.fillRect(w / 2 - 14, h / 2 - 14, 28, 28)
      } else if (stageId === 'frogger') {
        g.fillStyle = '#1e293b'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#0369a1'
        g.fillRect(0, 0, w, 40)
        g.fillStyle = '#4ade80'
        g.fillRect(0, h - 38, w, 38)
        g.fillStyle = '#fde047'
        for (let x = 16; x < w; x += 56) g.fillRect(x, h / 2 - 4, 32, 8)
      } else if (stageId === 'kong') {
        g.fillStyle = '#701a3c'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#f472b6'
        g.lineWidth = 4
        for (let x = 0; x < w; x += 48) {
          g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 24, h); g.lineTo(x + 48, 0); g.stroke()
        }
        g.fillStyle = '#facc15'
        g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12)
      } else if (stageId === 'pong') {
        // pong：極簡向量黑白球場＋中線
        g.fillStyle = '#090d16'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#f8fafc'
        g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10)
        for (let y = 16; y < h - 16; y += 28) g.fillRect(w / 2 - 4, y, 8, 16)
        g.fillStyle = '#38bdf8'
        g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h)
      } else if (stageId === 'ryu') {
        // 朱雀城木造道場地板＋紅日徽
        g.fillStyle = '#78350f'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(28, 12, 5, 0.5)'
        g.lineWidth = 2
        for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
        for (let x = 0; x <= w; x += 96) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
        g.fillStyle = 'rgba(220, 38, 38, 0.45)'
        g.beginPath(); g.arc(w / 2, h / 2, 48, 0, Math.PI * 2); g.fill()
      } else if (stageId === 'chunli') {
        // 香港夜市磚紋＋金龍邊框
        g.fillStyle = '#1e293b'
        g.fillRect(0, 0, w, h)
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 8; c++) {
            g.fillStyle = (r + c) % 2 === 0 ? '#1e3a8a' : '#0f172a'
            g.fillRect(c * 64 + 2, r * 64 + 2, 60, 60)
          }
        }
        g.strokeStyle = '#facc15'
        g.lineWidth = 5
        g.strokeRect(8, 8, w - 16, h - 16)
      } else if (stageId === 'yugi') {
        // 決鬥盤魔法・陷阱格線＋黃金千年眼
        g.fillStyle = '#2e1065'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#fde047'
        g.lineWidth = 3
        for (let i = 0; i < 5; i++) {
          g.strokeRect(36 + i * 92, 34, 72, 84)
          g.strokeRect(36 + i * 92, 138, 72, 84)
        }
        g.beginPath(); g.ellipse(w / 2, h / 2, 40, 24, 0, 0, Math.PI * 2); g.stroke()
        g.fillStyle = '#fde047'
        g.beginPath(); g.arc(w / 2, h / 2, 10, 0, Math.PI * 2); g.fill()
      } else if (stageId === 'kaiba') {
        // kaiba：海馬企業六角全息決鬥台
        g.fillStyle = '#0f172a'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(56, 189, 248, 0.45)'
        g.lineWidth = 2
        for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
        for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
        g.strokeStyle = '#67e8f9'
        g.lineWidth = 4
        g.beginPath(); g.arc(w / 2, h / 2, 64, 0, Math.PI * 2); g.stroke()
        g.fillStyle = '#38bdf8'
        g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h)
      } else if (stageId === 'omnom') {
        // 糖果盒實驗室：牛皮紙盒＋紅白漩渦糖果圖騰
        g.fillStyle = '#b45309'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#78350f'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16)
        g.fillStyle = '#f43f5e'; g.beginPath(); g.arc(w / 2, h / 2, 42, 0, Math.PI * 2); g.fill()
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, h / 2, 24, 0, Math.PI * 2); g.fill()
        g.fillStyle = '#4ade80'; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h)
      } else if (stageId === 'tom' || stageId === 'ben') {
        // 湯姆客廳／阿班實驗室：木紋拼接地板
        g.fillStyle = stageId === 'tom' ? '#64748b' : '#78350f'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 2
        for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
        g.fillStyle = stageId === 'tom' ? '#38bdf8' : '#22c55e'
        g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h)
      } else if (stageId === 'crossy') {
        // 天天過馬路：柏油斑馬線＋草地邊緣
        g.fillStyle = '#334155'; g.fillRect(0, 0, w, h)
        g.fillStyle = '#16a34a'; g.fillRect(0, 0, w, 34); g.fillRect(0, h - 34, w, 34)
        g.fillStyle = '#f8fafc'
        for (let x = 24; x < w; x += 64) g.fillRect(x, h / 2 - 14, 34, 28)
      } else if (stageId === 'red' || stageId === 'steve') {
        // 綠豬堡壘 / Minecraft 平原草地像素塊
        g.fillStyle = '#22c55e'; g.fillRect(0, 0, w, h)
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 8; c++) {
            g.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)'
            g.fillRect(c * 64, r * 64, 64, 64)
          }
        }
        g.fillStyle = stageId === 'red' ? '#ef4444' : '#38bdf8'
        g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h)
      } else if (stageId === 'arisa') {
        // arisa：精靈聖樹翡翠法陣
        g.fillStyle = '#064e3b'; g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(110, 231, 183, 0.55)'; g.lineWidth = 3
        g.beginPath(); g.ellipse(w / 2, h / 2, 95, 62, 0, 0, Math.PI * 2); g.stroke()
        g.beginPath(); g.ellipse(w / 2, h / 2, 55, 36, 0, 0, Math.PI * 2); g.stroke()
      } else if (['chihiro', 'yodaka', 'hutao', 'youmu', 'seija', 'rover', 'jinhsi'].includes(stageId)) {
        const th = (STAGES[stageId] ?? STAGES.reimu)!.theme
        g.fillStyle = th.surfaceColor; g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 8; c++) {
            g.strokeRect(c * 64 + (r % 2 ? 20 : 0), r * 64, 62, 62)
          }
        }
        g.strokeStyle = th.edgeColor + 'cc'; g.lineWidth = 4
        g.strokeRect(10, 10, w - 20, h - 20)
        g.beginPath(); g.arc(w / 2, h / 2, 52, 0, Math.PI * 2); g.stroke()
        g.beginPath(); g.arc(w / 2, h / 2, 28, 0, Math.PI * 2); g.stroke()
        g.fillStyle = th.edgeColor; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h)
      } else if (['ruri', 'kaoruko', 'akira'].includes(stageId)) {
        const th = (STAGES[stageId] ?? STAGES.reimu)!.theme
        g.fillStyle = th.surfaceColor; g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 2
        for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
        for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
        g.strokeStyle = th.edgeColor; g.lineWidth = 4
        g.strokeRect(8, 12, w - 16, h - 24)
        g.fillStyle = th.edgeColor; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h)
      } else if (stageId === 'saki' || stageId === 'kotone') {
        const th = (STAGES[stageId] ?? STAGES.reimu)!.theme
        g.fillStyle = '#0f172a'; g.fillRect(0, 0, w, h)
        for (let i = 0; i < 8; i++) {
          g.fillStyle = i % 2 === 0 ? th.accentColor + '55' : th.edgeColor + '55'
          g.fillRect(i * 64 + 6, 8, 52, 16)
          g.fillRect(i * 64 + 6, h - 24, 52, 16)
        }
        g.strokeStyle = th.edgeColor; g.lineWidth = 3
        g.beginPath()
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2
          const rad = i % 2 === 0 ? 54 : 24
          const px = w / 2 + Math.cos(a) * rad
          const py = h / 2 + Math.sin(a) * rad * 0.72
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py)
        }
        g.closePath(); g.stroke()
        g.fillStyle = th.edgeColor; g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h)
      } else if (stageId === 'spe' || stageId === 'suzuka') {
        for (let c = 0; c < 8; c++) {
          g.fillStyle = c % 2 === 0 ? '#16a34a' : '#15803d'
          g.fillRect(c * 64, 0, 64, h)
        }
        g.fillStyle = '#ffffff'; g.fillRect(0, 14, w, 6); g.fillRect(0, h - 20, w, 6)
        for (let r = 0; r < 8; r++) {
          g.fillStyle = r % 2 === 0 ? '#ffffff' : '#111827'
          g.fillRect(w / 2 - 12, r * 32, 12, 32)
          g.fillStyle = r % 2 === 0 ? '#111827' : '#ffffff'
          g.fillRect(w / 2, r * 32, 12, 32)
        }
      } else if (stageId === 'gojo') {
        g.fillStyle = '#1e1b4b'; g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(129, 140, 248, 0.25)'; g.lineWidth = 2
        for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
        g.fillStyle = '#facc15'
        g.fillRect(0, 10, w, 16); g.fillRect(0, h - 26, w, 16)
        g.strokeStyle = '#a855f7'; g.lineWidth = 3
        g.beginPath(); g.ellipse(w / 2, h / 2, 76, 48, 0, 0, Math.PI * 2); g.stroke()
      } else if (stageId === 'deku' || stageId === 'rapi' || stageId === 'anis') {
        const th = (STAGES[stageId] ?? STAGES.reimu)!.theme
        g.fillStyle = th.surfaceColor; g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 3
        for (let x = 0; x <= w; x += 64) g.strokeRect(x + 4, 24, 56, h - 48)
        for (let x = 0; x < w; x += 32) {
          g.fillStyle = (x / 32) % 2 === 0 ? th.edgeColor : '#18181b'
          g.fillRect(x, 0, 32, 16); g.fillRect(x, h - 16, 32, 16)
        }
      } else if (['stelle', 'firefly', 'miyabi', 'ellen', 'vaus', 'blinky'].includes(stageId)) {
        const th = (STAGES[stageId] ?? STAGES.reimu)!.theme
        g.fillStyle = th.surfaceColor; g.fillRect(0, 0, w, h)
        g.strokeStyle = th.accentColor + '66'; g.lineWidth = 2
        for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
        g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke()
        g.strokeStyle = th.edgeColor; g.lineWidth = 3
        g.beginPath(); g.ellipse(w / 2, h / 2, 82, 48, 0, 0, Math.PI * 2); g.stroke()
        g.fillStyle = th.edgeColor; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h)
      } else if (['ichi', 'nona', 'luigi', 'erika'].includes(stageId)) {
        const th = (STAGES[stageId] ?? STAGES.reimu)!.theme
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 8; c++) {
            g.fillStyle = (r + c) % 2 === 0 ? th.surfaceColor : th.mainColor
            g.fillRect(c * 64, r * 64, 64, 64)
          }
        }
        g.strokeStyle = th.edgeColor; g.lineWidth = 4
        g.strokeRect(10, 10, w - 20, h - 20)
        g.beginPath(); g.ellipse(w / 2, h / 2, 74, 48, 0, 0, Math.PI * 2); g.stroke()
      } else if (stageId === 'diddy') {
        g.fillStyle = '#451a03'; g.fillRect(0, 0, w, h)
        g.fillStyle = '#92400e'
        for (let x = 12; x < w; x += 48) g.fillRect(x, 12, 22, h - 24)
        g.fillStyle = '#cbd5e1'
        g.fillRect(0, 42, w, 12); g.fillRect(0, h - 54, w, 12)
      } else if (stageId === 'creeper') {
        g.fillStyle = '#334155'; g.fillRect(0, 0, w, h)
        g.fillStyle = '#16a34a'; g.fillRect(0, 0, w, 34); g.fillRect(0, h - 34, w, 34)
        for (let i = 0; i < 10; i++) {
          g.fillStyle = i % 2 === 0 ? '#4ade80' : '#38bdf8'
          g.fillRect(40 + i * 46, (i % 3) * 48 + 56, 18, 18)
        }
      } else if (stageId === 'chuck') {
        g.fillStyle = '#16a34a'; g.fillRect(0, 0, w, h)
        g.fillStyle = '#92400e'; g.fillRect(0, 44, w, h - 88)
        g.strokeStyle = '#451a03'; g.lineWidth = 3
        for (let y = 44; y <= h - 44; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
      } else {
        const th = (STAGES[stageId] ?? STAGES.reimu)!.theme
        g.fillStyle = th.surfaceColor; g.fillRect(0, 0, w, h)
        g.strokeStyle = th.accentColor + '44'; g.lineWidth = 2
        for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
        for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
        g.strokeStyle = th.edgeColor; g.lineWidth = 3
        g.beginPath(); g.ellipse(w / 2, h / 2, 80, 52, 0, 0, Math.PI * 2); g.stroke()
        g.fillStyle = th.edgeColor; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h)
      }
    })
  }, [stageId])

  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

/** 各場地環境漂浮粒子（涵蓋全地圖水平跨度與深淺景深） */
export function StageParticles({ stage }: { stage: StageDef }) {
  const isMobile = DEVICE.touch
  const count = isMobile ? 36 : 260
  const ptsRef = useRef<THREE.Points>(null)
  const touchFrameAcc = useRef({ frames: 0, dtSum: 0 })
  const spanX = Math.max(116, stage.blast.x * 2.9)
  const halfSpanX = spanX / 2
  const minY = Math.min(-18, stage.blast.minY)
  const maxY = Math.max(30, stage.blast.maxY)
  const spanY = maxY - minY

  const data = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    const phases = new Float32Array(count)
    const c1 = new THREE.Color(stage.theme.accentColor)
    const c2 = new THREE.Color(stage.theme.edgeColor)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spanX
      pos[i * 3 + 1] = minY + Math.random() * spanY
      pos[i * 3 + 2] = -26 + Math.random() * 38
      speeds[i] = 0.35 + Math.random() * 0.9
      phases[i] = Math.random() * Math.PI * 2
      const c = i % 2 === 0 ? c1 : c2
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b
    }
    return { pos, colors, speeds, phases }
  }, [stage.id, spanX, minY, spanY, stage.theme.accentColor, stage.theme.edgeColor])

  const FALL_IDS = new Set(['reimu', 'youmu', 'kaoruko', 'akira', 'ichi', 'jinhsi'])
  const EMBER_IDS = new Set(['chihiro', 'firefly', 'hutao', 'rapi', 'bomber'])
  const falling = FALL_IDS.has(stage.id)
  const risingEmber = EMBER_IDS.has(stage.id)

  useFrame(({ clock }, rawDt) => {
    const pts = ptsRef.current
    if (!pts) return
    let dt = rawDt
    if (isMobile) {
      touchFrameAcc.current.frames++
      touchFrameAcc.current.dtSum += rawDt
      if (touchFrameAcc.current.frames < 2) return
      dt = touchFrameAcc.current.dtSum
      touchFrameAcc.current.frames = 0
      touchFrameAcc.current.dtSum = 0
    }
    const worldScale = ultTimelineClock.getWorldTimeScale(performance.now(), useGameStore.getState().paused)
    dt *= worldScale
    const t = clock.elapsedTime
    const arr = data.pos
    const dir = falling ? -0.55 : risingEmber ? 1.35 : 0.65
    const sway = falling ? 0.55 : 0.25
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] += data.speeds[i] * dt * dir
      arr[i * 3] += Math.sin(t * 0.8 + data.phases[i]) * sway * dt
      if (arr[i * 3] > halfSpanX) arr[i * 3] -= spanX
      else if (arr[i * 3] < -halfSpanX) arr[i * 3] += spanX
      if (dir > 0 && arr[i * 3 + 1] > maxY) {
        arr[i * 3 + 1] = minY; arr[i * 3] = (Math.random() - 0.5) * spanX
      } else if (dir < 0 && arr[i * 3 + 1] < minY) {
        arr[i * 3 + 1] = maxY; arr[i * 3] = (Math.random() - 0.5) * spanX
      }
    }
    const attr = pts.geometry.attributes.position as THREE.BufferAttribute
    attr.needsUpdate = true
  })

  return (
    <points ref={ptsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" array={data.pos} count={count} itemSize={3} />
        <bufferAttribute attach="attributes-color" array={data.colors} count={count} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        size={falling ? 0.24 : 0.18}
        vertexColors
        transparent
        opacity={0.78}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  )
}

/** 1. 靈夢主場：博麗神社（朱紅大鳥居 ＋ 社殿大屋頂 ＋ 漂浮巨型陰陽玉） */
function ReimuDecor({ stage }: { stage: StageDef }) {
  const orb = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (orb.current) {
      orb.current.rotation.z = clock.elapsedTime * 0.6
      orb.current.position.y = 8.5 + Math.sin(clock.elapsedTime * 1.4) * 0.4
    }
  })
  return (
    <>
      <StageBasePedestal stage={stage} color="#3d282c" trimColor="#ffd76a" />
      {/* 朱紅大鳥居 */}
      <group position={[0, 2.5, -8.5]}>
        <mesh position={[-5.2, 1.8, 0]}><cylinderGeometry args={[0.45, 0.55, 11, 14]} /><meshStandardMaterial color="#dc2626" /></mesh>
        <mesh position={[5.2, 1.8, 0]}><cylinderGeometry args={[0.45, 0.55, 11, 14]} /><meshStandardMaterial color="#dc2626" /></mesh>
        <mesh position={[0, 5.2, 0]}><boxGeometry args={[12.8, 0.7, 0.8]} /><meshStandardMaterial color="#b91c1c" /></mesh>
        <mesh position={[0, 7.2, 0]}><boxGeometry args={[14.6, 0.9, 1.0]} /><meshStandardMaterial color="#dc2626" /></mesh>
        <mesh position={[0, 7.75, 0]}><boxGeometry args={[15.2, 0.35, 1.1]} /><meshStandardMaterial color="#1f2937" /></mesh>
        <mesh position={[0, 6.2, 0.3]}><boxGeometry args={[1.6, 1.8, 0.3]} /><meshStandardMaterial color="#111827" /></mesh>
      </group>
      {/* 雙側賽錢箱 / 石燈籠 */}
      {[-9.5, 9.5].map((lx, i) => (
        <group key={i} position={[lx, 0.8, -5.5]}>
          <mesh><boxGeometry args={[1.2, 3.2, 1.2]} /><meshStandardMaterial color="#57534e" /></mesh>
          <mesh position={[0, 2.0, 0]}><sphereGeometry args={[0.45, 10, 10]} /><meshBasicMaterial color="#fef08a" /></mesh>
        </group>
      ))}
      {/* 巨型漂浮陰陽玉 */}
      <group ref={orb} position={[0, 8.5, -16]}>
        <mesh><torusGeometry args={[3.2, 0.14, 12, 48]} /><meshBasicMaterial color="#fda4af" transparent opacity={0.45} /></mesh>
        <mesh position={[0, 0, -0.2]}><circleGeometry args={[2.6, 32]} /><meshBasicMaterial color="#dc2626" transparent opacity={0.22} /></mesh>
      </group>
    </>
  )
}

/** 2. 魔理沙主場：魔法森林（發光巨大蘑菇群 ＋ 旋轉金色八卦星環） */
function MarisaDecor({ stage }: { stage: StageDef }) {
  const ring = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => { if (ring.current) ring.current.rotation.z += dt * 0.4 })
  return (
    <>
      <StageBasePedestal stage={stage} color="#1e1b38" shape="taper" />
      {[[-10, -1, -7, '#a855f7'], [10.5, 0, -8, '#38bdf8'], [-15, 2, -14, '#eab308'], [16, 1.5, -15, '#c084fc']].map(([x, y, z, col], i) => (
        <group key={i} position={[x as number, y as number, z as number]}>
          <mesh position={[0, -2, 0]}><cylinderGeometry args={[0.6, 0.9, 5, 10]} /><meshStandardMaterial color="#fef3c7" /></mesh>
          <mesh position={[0, 1, 0]}><sphereGeometry args={[2.3, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} /><meshStandardMaterial color={col as string} emissive={col as string} emissiveIntensity={0.35} /></mesh>
        </group>
      ))}
      <mesh ref={ring} position={[0, 5.5, -14]}>
        <ringGeometry args={[5.5, 6.0, 8]} />
        <meshBasicMaterial color="#fde047" transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>
    </>
  )
}

/** 3. 方塊使主場：俄羅斯矩陣（霓虹疊塊高塔） */
function TetroDecor({ stage }: { stage: StageDef }) {
  const cols = ['#00f0f0', '#f0f000', '#b84dff', '#00e850', '#ff3040', '#3080ff', '#ff9000']
  return (
    <>
      <StageBasePedestal stage={stage} color="#0f172a" trimColor="#00f0f0" />
      {[-12, -8, 8, 12].map((bx, i) => (
        <group key={i} position={[bx, -2, -10 - (i % 2) * 4]}>
          {[0, 1, 2, 3, 4].map((row) => (
            <mesh key={row} position={[(row % 2) * 1.1, row * 1.25, 0]}>
              <boxGeometry args={[1.1, 1.1, 1.1]} />
              <meshStandardMaterial color={cols[(i + row) % cols.length]} emissive={cols[(i + row) % cols.length]} emissiveIntensity={0.45} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  )
}

/** 4. 吃豆人主場：霓虹迷宮（背景潛行四色幽靈 ＋ 藍光迷宮拱門） */
function PacmanDecor({ stage }: { stage: StageDef }) {
  const ghosts = useRef<THREE.Group>(null)
  const gColors = ['#ef4444', '#f472b6', '#22d3ee', '#fb923c']
  useFrame(({ clock }) => {
    ghosts.current?.children.forEach((g, idx) => {
      g.position.y = 4 + Math.sin(clock.elapsedTime * 2.5 + idx) * 0.7
      g.position.x = -9 + idx * 6 + Math.sin(clock.elapsedTime * 0.7 + idx) * 2
    })
  })
  return (
    <>
      <StageBasePedestal stage={stage} color="#0f1c3f" trimColor="#3b82f6" />
      <group ref={ghosts}>
        {gColors.map((col, i) => (
          <group key={i} position={[-9 + i * 6, 4, -12]}>
            <mesh><sphereGeometry args={[1.1, 14, 14]} /><meshBasicMaterial color={col} /></mesh>
            <mesh position={[0, -0.5, 0]}><cylinderGeometry args={[1.1, 1.1, 1.0, 14]} /><meshBasicMaterial color={col} /></mesh>
            <mesh position={[-0.38, 0.25, 0.98]}><sphereGeometry args={[0.25, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh position={[0.38, 0.25, 0.98]}><sphereGeometry args={[0.25, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </group>
        ))}
      </group>
    </>
  )
}

/** 5. 水管工主場：蘑菇王國 1-1（綠色傳送水管 ＋ 旋轉金幣 ＋ 問號磚） */
function MarioDecor({ stage }: { stage: StageDef }) {
  const coins = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    coins.current?.children.forEach((c) => { c.rotation.y += dt * 3.2 })
  })
  return (
    <>
      <StageBasePedestal stage={stage} color="#7c2d12" subColor="#451a03" shape="rock" />
      {/* 外側雙島後景經典綠色水管 */}
      {[-12.0, 12.0].map((px, i) => (
        <group key={i} position={[px, -0.4, -4.4]}>
          <mesh><cylinderGeometry args={[0.9, 0.9, 3.6, 16]} /><meshStandardMaterial color="#16a34a" /></mesh>
          <mesh position={[0, 1.9, 0]}><cylinderGeometry args={[1.12, 1.12, 0.65, 16]} /><meshStandardMaterial color="#22c55e" /></mesh>
        </group>
      ))}
      <group ref={coins}>
        {[-6, -2, 2, 6].map((cx, i) => (
          <mesh key={i} position={[cx, 6.8, -8]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.55, 0.55, 0.16, 14]} />
            <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.45} />
          </mesh>
        ))}
      </group>
    </>
  )
}

/** 6. 太空侵略者主場：太空防線（空中遊走的像素艦隊 ＋ 紅飛碟） */
function InvaderDecor({ stage }: { stage: StageDef }) {
  const fleet = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (fleet.current) fleet.current.position.x = Math.sin(clock.elapsedTime * 0.9) * 5.5
  })
  return (
    <>
      <StageBasePedestal stage={stage} color="#0b2012" />
      <group ref={fleet} position={[0, 7.5, -14]}>
        {[-8, -4, 0, 4, 8].map((ix, i) => (
          <group key={i} position={[ix, (i % 2) * 1.8, 0]}>
            <mesh><boxGeometry args={[1.6, 1.0, 0.5]} /><meshBasicMaterial color="#22c55e" /></mesh>
            <mesh position={[0, 0.7, 0]}><boxGeometry args={[0.9, 0.4, 0.5]} /><meshBasicMaterial color="#4ade80" /></mesh>
          </group>
        ))}
        <group position={[0, 3.6, 0]}>
          <mesh><cylinderGeometry args={[1.5, 2.1, 0.48, 16]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.45} /></mesh>
          <mesh position={[0, 0.2, 0]}><sphereGeometry args={[1.05, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} /><meshBasicMaterial color="#fde047" /></mesh>
        </group>
      </group>
    </>
  )
}

/** 7. 炸彈人主場：爆風競技場（鋼磚棋盤座 ＋ 巨大炸彈裝飾） */
function BomberDecor({ stage }: { stage: StageDef }) {
  return (
    <>
      <StageBasePedestal stage={stage} color="#334155" />
      {[-11, 11].map((bx, i) => (
        <group key={i} position={[bx, 2.5, -9]}>
          <mesh><sphereGeometry args={[2.2, 16, 16]} /><meshStandardMaterial color="#0f172a" roughness={0.35} /></mesh>
          <mesh position={[0, 2.4, 0]}><sphereGeometry args={[0.55, 10, 10]} /><meshBasicMaterial color="#fb923c" /></mesh>
        </group>
      ))}
    </>
  )
}

/** 8. 貪食蛇主場：Nokia LCD 螢幕（巨型像素綠蛇盤繞 ＋ 大紅蘋果） */
function SnakeDecor({ stage }: { stage: StageDef }) {
  const segs = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    segs.current?.children.forEach((s, i) => {
      s.position.y = 4.5 + Math.sin(clock.elapsedTime * 2.2 - i * 0.6) * 1.2
    })
  })
  return (
    <>
      <StageBasePedestal stage={stage} color="#14301d" />
      <group ref={segs} position={[0, 0, -14]}>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i} position={[-11 + i * 2.4, 4.5, 0]}>
            <boxGeometry args={[1.8, 1.8, 1.2]} />
            <meshStandardMaterial color={i === 9 ? '#86efac' : '#22c55e'} emissive="#15803d" emissiveIntensity={0.4} />
          </mesh>
        ))}
      </group>
      <SnakeApples />
    </>
  )
}

/** 立體紅蘋果（球體＋蘋果柄＋綠葉），貪食蛇場地的醒目目標物 */
function Apple({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow>
        <sphereGeometry args={[0.7, 20, 16]} />
        <meshStandardMaterial color="#ef4444" emissive="#991b1b" emissiveIntensity={0.45} roughness={0.25} metalness={0.1} />
      </mesh>
      <mesh position={[0.22, 0.28, 0.5]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshBasicMaterial color="#fecaca" transparent opacity={0.7} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <cylinderGeometry args={[0.05, 0.06, 0.38, 8]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      <mesh position={[0.24, 0.84, 0]} rotation={[0, 0, -0.7]} scale={[1, 0.45, 0.25]}>
        <sphereGeometry args={[0.28, 10, 8]} />
        <meshStandardMaterial color="#22c55e" emissive="#15803d" emissiveIntensity={0.35} />
      </mesh>
    </group>
  )
}

function SnakeApples() {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    g.current?.children.forEach((c, i) => {
      c.position.y = [7.2, 5.0, 5.4][i] + Math.sin(clock.elapsedTime * 2 + i * 1.7) * 0.35
      c.rotation.y = clock.elapsedTime * 0.9 + i
    })
  })
  return (
    <group ref={g}>
      <Apple position={[0, 7.2, -6]} scale={1.5} />
      <Apple position={[-8.5, 5.0, -5]} scale={1.1} />
      <Apple position={[8.5, 5.4, -5]} scale={1.1} />
    </group>
  )
}

/** 9. 青蛙過河主場：湍流大河（移動玩具車流 ＋ 大蓮葉） */
function FroggerDecor({ stage }: { stage: StageDef }) {
  const cars = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    cars.current?.children.forEach((c, idx) => {
      const span = 42
      c.position.x = (((clock.elapsedTime * (idx % 2 === 0 ? 5 : -6) + idx * 10) % span) + span) % span - 21
    })
  })
  return (
    <>
      <StageBasePedestal stage={stage} color="#1e293b" trimColor="#38bdf8" />
      <group ref={cars} position={[0, -0.2, -5.5]}>
        {['#ef4444', '#facc15', '#38bdf8'].map((col, i) => (
          <mesh key={i} position={[0, 0, -i * 2.2]}>
            <boxGeometry args={[2.6, 1.1, 1.4]} />
            <meshStandardMaterial color={col} />
          </mesh>
        ))}
      </group>
      {[-12, 12].map((lx, i) => (
        <mesh key={i} position={[lx, -1.2, -10]} rotation={[0.1, 0, 0]}>
          <cylinderGeometry args={[2.8, 2.8, 0.3, 18]} />
          <meshStandardMaterial color="#22c55e" />
        </mesh>
      ))}
    </>
  )
}

/** 10. 大金剛主場：25m 鋼樑工地（藍油桶群 ＋ 桃紅鋼架背景） */
function KongDecor({ stage }: { stage: StageDef }) {
  return (
    <>
      <StageBasePedestal stage={stage} color="#701a3c" />
      {[-9.5, 9.5].map((x, i) => (
        <group key={i} position={[x, 0.5, -7]}>
          <mesh position={[0, 0, 0]}><cylinderGeometry args={[1.1, 1.1, 2.4, 14]} /><meshStandardMaterial color="#2563eb" /></mesh>
          <mesh position={[0, 2.4, 0]}><cylinderGeometry args={[1.1, 1.1, 2.4, 14]} /><meshStandardMaterial color="#1d4ed8" /></mesh>
          <mesh position={[0, 4.0, 0]}><sphereGeometry args={[0.7, 10, 10]} /><meshBasicMaterial color="#fb923c" /></mesh>
        </group>
      ))}
      {/* 工地梯架 */}
      {[-4.5, 4.5].map((lx, i) => (
        <mesh key={i} position={[lx, 4.5, -12]}><boxGeometry args={[0.8, 12, 0.3]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.35} /></mesh>
      ))}
    </>
  )
}

/** 11. 打磚塊主場：雅達利球場（背景超大雙球拍互相對打的發光向量球） */
function PongDecor({ stage }: { stage: StageDef }) {
  const ball = useRef<THREE.Mesh>(null)
  const lp = useRef<THREE.Mesh>(null)
  const rp = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const bx = Math.sin(t * 2.1) * 10.5
    const by = 6.0 + Math.cos(t * 3.1) * 2.4
    if (ball.current) ball.current.position.set(bx, by, -14)
    if (lp.current) lp.current.position.y = by * 0.9
    if (rp.current) rp.current.position.y = by * 0.9
  })
  return (
    <>
      <StageBasePedestal stage={stage} color="#0f172a" />
      <mesh ref={lp} position={[-12, 6, -14]}><boxGeometry args={[0.8, 4.4, 0.8]} /><meshBasicMaterial color="#f8fafc" /></mesh>
      <mesh ref={rp} position={[12, 6, -14]}><boxGeometry args={[0.8, 4.4, 0.8]} /><meshBasicMaterial color="#f8fafc" /></mesh>
      <mesh ref={ball} position={[0, 6, -14]}><boxGeometry args={[0.9, 0.9, 0.9]} /><meshBasicMaterial color="#38bdf8" /></mesh>
    </>
  )
}

/** 12. 隆主場：朱雀城道場（夕陽紅日 ＋ 天守閣層簷 ＋ 木燈籠） */
function RyuDecor({ stage }: { stage: StageDef }) {
  return (
    <>
      <StageBasePedestal stage={stage} color="#451a03" />
      <mesh position={[0, 7.5, -24]}><circleGeometry args={[6.2, 32]} /><meshBasicMaterial color="#dc2626" transparent opacity={0.45} /></mesh>
      <group position={[0, 1.5, -11]}>
        <mesh><boxGeometry args={[12, 5.5, 2.5]} /><meshStandardMaterial color="#27170e" /></mesh>
        <mesh position={[0, 3.6, 0]}><boxGeometry args={[15.5, 1.1, 3.2]} /><meshStandardMaterial color="#1f2937" /></mesh>
        <mesh position={[0, 5.2, 0]}><boxGeometry args={[11, 1.0, 2.6]} /><meshStandardMaterial color="#991b1b" /></mesh>
      </group>
    </>
  )
}

/** 13. 春麗主場：香港霓虹街市（懸掛紅燈籠 ＋ 閃亮霓虹招牌樓房） */
function ChunliDecor({ stage }: { stage: StageDef }) {
  const lanterns = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    lanterns.current?.children.forEach((l, i) => { l.rotation.z = Math.sin(clock.elapsedTime * 2 + i) * 0.12 })
  })
  return (
    <>
      <StageBasePedestal stage={stage} color="#1e293b" />
      <group ref={lanterns} position={[0, 7.5, -9]}>
        {[-7.5, -2.5, 2.5, 7.5].map((lx, i) => (
          <group key={i} position={[lx, 0, 0]}>
            <mesh><sphereGeometry args={[0.85, 12, 12]} /><meshBasicMaterial color="#ef4444" /></mesh>
            <mesh position={[0, -1.2, 0]}><boxGeometry args={[0.25, 0.8, 0.25]} /><meshBasicMaterial color="#fde047" /></mesh>
          </group>
        ))}
      </group>
      {[[-11, '#38bdf8'], [11, '#ec4899']].map(([x, col], i) => (
        <mesh key={i} position={[x as number, 3.5, -13]}>
          <boxGeometry args={[3.2, 7.5, 1.2]} />
          <meshStandardMaterial color="#0f172a" emissive={col as string} emissiveIntensity={0.45} />
        </mesh>
      ))}
    </>
  )
}

/** 14. 武藤遊戲主場：決鬥者王國擂台（懸浮巨型千年積木金字塔 ＋ 魔導法陣） */
function YugiDecor({ stage }: { stage: StageDef }) {
  const puzzle = useRef<THREE.Mesh>(null)
  useFrame(({ clock }, dt) => {
    if (puzzle.current) {
      puzzle.current.rotation.y += dt * 0.7
      puzzle.current.position.y = 7.2 + Math.sin(clock.elapsedTime * 1.6) * 0.45
    }
  })
  return (
    <>
      <StageBasePedestal stage={stage} color="#2e1065" />
      <mesh ref={puzzle} position={[0, 7.2, -14]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[3.2, 4.4, 4]} />
        <meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.5} metalness={0.6} roughness={0.25} />
      </mesh>
      {[-9, 9].map((cx, i) => (
        <mesh key={i} position={[cx, 3.5, -11]} rotation={[0, i === 0 ? 0.25 : -0.25, 0]}>
          <boxGeometry args={[2.6, 3.8, 0.2]} />
          <meshStandardMaterial color="#4c1d95" emissive="#a855f7" emissiveIntensity={0.45} />
        </mesh>
      ))}
    </>
  )
}

/** 15. 海馬瀨人主場：海馬巨蛋決鬥塔（巨型全息 KC 雙塔 ＋ 盤旋光環） */
function KaibaDecor({ stage }: { stage: StageDef }) {
  const halo = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => { if (halo.current) halo.current.rotation.z -= dt * 0.5 })
  return (
    <>
      <StageBasePedestal stage={stage} color="#0f172a" />
      {[-12, 12].map((kx, i) => (
        <mesh key={i} position={[kx, 3.5, -15]}>
          <boxGeometry args={[3.0, 14, 2.4]} />
          <meshStandardMaterial color="#0c4a6e" emissive="#38bdf8" emissiveIntensity={0.45} />
        </mesh>
      ))}
      <mesh ref={halo} position={[0, 6.5, -16]}>
        <torusGeometry args={[5.4, 0.16, 12, 48]} />
        <meshBasicMaterial color="#67e8f9" transparent opacity={0.55} />
      </mesh>
    </>
  )
}

/** 16. Cut the Rope / Talking Tom & Ben / Crossy / Angry Birds / Minecraft / Shadowverse 裝飾 */
function OmnomDecor({ stage }: { stage: StageDef }) {
  return (
    <>
      <StageBasePedestal stage={stage} color="#78350f" />
      {[-8, 8].map((x, i) => (
        <group key={i} position={[x, 6.5, -10]}>
          <mesh position={[0, 3, 0]}><cylinderGeometry args={[0.1, 0.1, 7, 6]} /><meshStandardMaterial color="#fde68a" /></mesh>
          <mesh><sphereGeometry args={[1.4, 14, 14]} /><meshStandardMaterial color={i === 0 ? '#f43f5e' : '#facc15'} /></mesh>
        </group>
      ))}
    </>
  )
}
function TomBenDecor({ stage, lab }: { stage: StageDef; lab?: boolean }) {
  return (
    <>
      <StageBasePedestal stage={stage} color={lab ? '#451a03' : '#334155'} />
      {[-10, 10].map((x, i) => (
        <mesh key={i} position={[x, 3.2, -11]}>
          <cylinderGeometry args={[1.2, 1.4, 4.5, 12]} />
          <meshStandardMaterial color={lab ? (i === 0 ? '#22c55e' : '#a855f7') : '#ca8a04'} emissive={lab ? (i === 0 ? '#22c55e' : '#a855f7') : '#000000'} emissiveIntensity={0.45} />
        </mesh>
      ))}
    </>
  )
}
function CrossyDecor({ stage }: { stage: StageDef }) {
  return (
    <>
      <StageBasePedestal stage={stage} color="#1e293b" />
      {[-9, 0, 9].map((x, i) => (
        <mesh key={i} position={[x, 4.5 + (i % 2) * 2, -13]}>
          <boxGeometry args={[3.2, 1.8, 1.8]} />
          <meshStandardMaterial color={['#ef4444', '#facc15', '#3b82f6'][i]} />
        </mesh>
      ))}
    </>
  )
}
function RedDecor({ stage }: { stage: StageDef }) {
  return (
    <>
      <StageBasePedestal stage={stage} color="#15803d" />
      {[-10, 10].map((x, i) => (
        <group key={i} position={[x, 2.5, -11]}>
          <mesh><boxGeometry args={[2.6, 5.0, 2.2]} /><meshStandardMaterial color="#b45309" /></mesh>
          <mesh position={[0, 3.4, 0]}><sphereGeometry args={[1.1, 12, 12]} /><meshStandardMaterial color="#4ade80" /></mesh>
        </group>
      ))}
    </>
  )
}

/** 各場地獨特風格、3D 紋理立體底座與遠景建築 */

/** 千鳥高校（左）＆桔梗女學院（右）：依實際地形區段繪製兩棟校舍屋頂，中間深淵絕不相連 */
function SchoolsDecor({ stage }: { stage: StageDef }) {
  const h = stage.half
  const segs = groundSegments(stage)
  const left = segs.length > 1 ? segs[0]! : { x0: -h.x, x1: 0 }
  const right = segs.length > 1 ? segs[segs.length - 1]! : { x0: 0, x1: h.x }
  const lw = left.x1 - left.x0, lcx = (left.x0 + left.x1) / 2
  const rw = right.x1 - right.x0, rcx = (right.x0 + right.x1) / 2
  const sign = (text: string, bg: string, fg: string) => useMemo(() => makeCanvasTex(512, 96, (g, w, hh) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, hh)
    g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, hh - 10)
    g.fillStyle = fg; g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(text, w / 2, hh / 2 + 3)
  }), [text, bg, fg])
  const chidoriSign = sign('千鳥高校', '#1e3a5f', '#e0f2fe')
  const kikyoSign = sign('桔梗女學院', '#7f1d3f', '#fde7f0')
  const clockHand = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => { if (clockHand.current) clockHand.current.rotation.z = -clock.elapsedTime * 0.5 })
  const DEPTH = h.z * 2 - 0.15, BOT = -30
  const lCols = Math.max(4, Math.floor(lw / 1.5))
  const rCols = Math.max(4, Math.floor(rw / 1.5))
  const winTotal = 7 * (lCols + rCols)
  const lfCount = Math.max(10, Math.floor(lw * 1.4))
  const rfCount = Math.max(10, Math.floor(rw * 1.4))
  const winMeshRef = useRef<THREE.InstancedMesh>(null)
  const lfMeshRef = useRef<THREE.InstancedMesh>(null)
  const rfMeshRef = useRef<THREE.InstancedMesh>(null)
  const farMeshRef = useRef<THREE.InstancedMesh>(null)

  useEffect(() => {
    const wm = winMeshRef.current
    if (wm) {
      let idx = 0
      const fillSchool = (cx: number, bw: number, cols: number, offHex: string, onHex: string) => {
        const step = (bw - 1.4) / Math.max(1, cols - 1)
        const cOff = new THREE.Color(offHex).multiplyScalar(0.32)
        const cOn = new THREE.Color(onHex)
        for (let r = 0; r < 7; r++) {
          for (let c = 0; c < cols; c++) {
            _artObj.position.set(cx - bw / 2 + 0.7 + c * step, -2.4 - r * 1.9, h.z - 0.06)
            _artObj.rotation.set(0, 0, 0)
            _artObj.scale.set(1, 1, 1)
            _artObj.updateMatrix()
            wm.setMatrixAt(idx, _artObj.matrix)
            wm.setColorAt(idx, (r * 3 + c * 7) % 5 === 0 ? cOff : cOn)
            idx++
          }
        }
      }
      fillSchool(lcx, lw, lCols, '#7dd3fc', '#bae6fd')
      fillSchool(rcx, rw, rCols, '#fde68a', '#fcd34d')
      wm.instanceMatrix.needsUpdate = true
      if (wm.instanceColor) wm.instanceColor.needsUpdate = true
    }
    const lfm = lfMeshRef.current
    if (lfm) {
      for (let i = 0; i < lfCount; i++) {
        _artObj.position.set(left.x0 + 0.35 + (i * (lw - 0.7)) / (lfCount - 1), 0.8, -h.z + 0.25)
        _artObj.rotation.set(0, 0, 0)
        _artObj.scale.set(1, 1, 1)
        _artObj.updateMatrix()
        lfm.setMatrixAt(i, _artObj.matrix)
      }
      lfm.instanceMatrix.needsUpdate = true
    }
    const rfm = rfMeshRef.current
    if (rfm) {
      for (let i = 0; i < rfCount; i++) {
        _artObj.position.set(right.x0 + 0.35 + (i * (rw - 0.7)) / (rfCount - 1), 0.42, -h.z + 0.3)
        _artObj.rotation.set(0, 0, 0)
        _artObj.scale.set(1, 1, 1)
        _artObj.updateMatrix()
        rfm.setMatrixAt(i, _artObj.matrix)
      }
      rfm.instanceMatrix.needsUpdate = true
    }
    const fm = farMeshRef.current
    if (fm) {
      const farXs = [-52, -38, -26, -16, 16, 26, 38, 52]
      for (let i = 0; i < farXs.length; i++) {
        _artObj.position.set(farXs[i], -20 + (i % 3) * 2.5, -34 - (i % 2) * 5)
        _artObj.rotation.set(0, 0, 0)
        _artObj.scale.set(7 + (i % 3), 48 + (i % 4) * 5, 3)
        _artObj.updateMatrix()
        fm.setMatrixAt(i, _artObj.matrix)
        _artCol.set(i % 2 ? '#3b1d36' : '#2a1530')
        fm.setColorAt(i, _artCol)
      }
      fm.instanceMatrix.needsUpdate = true
      if (fm.instanceColor) fm.instanceColor.needsUpdate = true
    }
  }, [lcx, lw, lCols, rcx, rw, rCols, lfCount, rfCount, h.z, left.x0, right.x0])

  return (
    <>
      <instancedMesh ref={winMeshRef} args={[undefined, undefined, winTotal]}>
        <boxGeometry args={[0.92, 1.05, 0.06]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      {/* 左：千鳥高校（現代混凝土校舍） */}
      <mesh position={[lcx, BOT / 2 - 0.6, -0.07]}><boxGeometry args={[lw, -BOT, DEPTH]} /><meshStandardMaterial color="#cbd5e1" roughness={0.8} /></mesh>
      <mesh position={[lcx, -1.0, h.z - 0.02]}><boxGeometry args={[lw + 0.16, 0.28, 0.2]} /><meshStandardMaterial color="#64748b" /></mesh>
      <mesh position={[lcx, -1.75, h.z + 0.03]} renderOrder={5}><planeGeometry args={[Math.min(5.2, lw * 0.65), 0.9]} /><meshBasicMaterial map={chidoriSign} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
      {/* 千鳥：頂樓圍網、水塔、樓梯間、旗桿 */}
      <instancedMesh ref={lfMeshRef} args={[undefined, undefined, lfCount]}>
        <boxGeometry args={[0.07, 1.6, 0.07]} />
        <meshStandardMaterial color="#94a3b8" />
      </instancedMesh>
      <mesh position={[lcx, 1.55, -h.z + 0.25]}><boxGeometry args={[lw - 0.2, 0.06, 0.06]} /><meshStandardMaterial color="#94a3b8" /></mesh>
      <mesh position={[lcx, 0.8, -h.z + 0.25]}><boxGeometry args={[lw - 0.2, 1.6, 0.02]} /><meshStandardMaterial color="#cbd5e1" transparent opacity={0.22} /></mesh>
      <mesh position={[-11.4, 1.95, -1.15]}><cylinderGeometry args={[0.58, 0.58, 1.9, 14]} /><meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.4} /></mesh>
      <mesh position={[-11.4, 3.0, -1.15]}><coneGeometry args={[0.66, 0.4, 14]} /><meshStandardMaterial color="#94a3b8" /></mesh>
      <mesh position={[lcx - lw * 0.26, 2.2, -1.5]}><boxGeometry args={[1.9, 2.4, 1.8]} /><meshStandardMaterial color="#b6c2d1" /></mesh>
      <mesh position={[lcx - lw * 0.26, 1.55, -0.58]}><boxGeometry args={[0.7, 1.2, 0.06]} /><meshStandardMaterial color="#475569" /></mesh>
      <mesh position={[left.x1 - 1.1, 3.2, -1.6]}><cylinderGeometry args={[0.04, 0.04, 6.4, 6]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
      <mesh position={[left.x1 - 0.55, 5.6, -1.6]}><boxGeometry args={[1.1, 0.7, 0.03]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.3} /></mesh>

      {/* 右：桔梗女學院（紅磚歐式校舍＋鐘塔） */}
      <mesh position={[rcx, BOT / 2 - 0.6, -0.07]}><boxGeometry args={[rw, -BOT, DEPTH]} /><meshStandardMaterial color="#9f4a58" roughness={0.85} /></mesh>
      <mesh position={[rcx, -1.0, h.z - 0.02]}><boxGeometry args={[rw + 0.16, 0.28, 0.2]} /><meshStandardMaterial color="#fbcfe8" /></mesh>
      <mesh position={[rcx, -1.75, h.z + 0.03]} renderOrder={5}><planeGeometry args={[Math.min(5.2, rw * 0.65), 0.9]} /><meshBasicMaterial map={kikyoSign} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
      {/* 桔梗：石欄杆、鐘塔、花拱 */}
      <instancedMesh ref={rfMeshRef} args={[undefined, undefined, rfCount]}>
        <cylinderGeometry args={[0.1, 0.13, 0.84, 8]} />
        <meshStandardMaterial color="#fde7f0" />
      </instancedMesh>
      <mesh position={[rcx, 0.9, -h.z + 0.3]}><boxGeometry args={[rw - 0.2, 0.14, 0.26]} /><meshStandardMaterial color="#fbcfe8" /></mesh>
      <mesh position={[11.4, 2.2, -1.15]}><boxGeometry args={[1.5, 2.4, 1.6]} /><meshStandardMaterial color="#f9a8d4" /></mesh>
      <mesh position={[rcx + rw * 0.24, 4.6, -1.6]}><boxGeometry args={[2.0, 7.4, 1.8]} /><meshStandardMaterial color="#a8445a" /></mesh>
      <mesh position={[rcx + rw * 0.24, 8.9, -1.6]}><coneGeometry args={[1.5, 2.2, 4]} /><meshStandardMaterial color="#f472b6" /></mesh>
      <mesh position={[rcx + rw * 0.24, 6.0, -0.68]}><circleGeometry args={[0.7, 28]} /><meshBasicMaterial color="#fff7ed" /></mesh>
      <mesh ref={clockHand} position={[rcx + rw * 0.24, 6.0, -0.66]}><boxGeometry args={[0.07, 0.55, 0.02]} /><meshBasicMaterial color="#7f1d3f" /></mesh>
      <mesh position={[rcx + rw * 0.1, 3.4, -1.0]}><torusGeometry args={[0.55, 0.12, 8, 18, Math.PI]} /><meshStandardMaterial color="#fb7185" /></mesh>

      {/* 兩校之間的深淵：遠處延伸至視野外的城鎮剪影 */}
      <instancedMesh ref={farMeshRef} args={[undefined, undefined, 8]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
    </>
  )
}

export function StageDecor({ stage }: { stage: StageDef }) {
  return (
    <>
      <StageBackdrop stage={stage} />
      {stage.id === 'reimu' ? <ReimuDecor stage={stage} />
        : stage.id === 'marisa' ? <MarisaDecor stage={stage} />
          : stage.id === 'tetro' ? <TetroDecor stage={stage} />
            : stage.id === 'pacman' ? <PacmanDecor stage={stage} />
              : stage.id === 'mario' ? <MarioDecor stage={stage} />
                : stage.id === 'invader' ? <InvaderDecor stage={stage} />
                  : stage.id === 'bomber' ? <BomberDecor stage={stage} />
                    : stage.id === 'snake' ? <SnakeDecor stage={stage} />
                      : stage.id === 'frogger' ? <FroggerDecor stage={stage} />
                        : stage.id === 'kong' ? <KongDecor stage={stage} />
                          : stage.id === 'pong' ? <PongDecor stage={stage} />
                            : stage.id === 'ryu' ? <RyuDecor stage={stage} />
                              : stage.id === 'chunli' ? <ChunliDecor stage={stage} />
                                : stage.id === 'yugi' ? <YugiDecor stage={stage} />
                                  : stage.id === 'kaiba' ? <KaibaDecor stage={stage} />
                                    : stage.id === 'omnom' ? <OmnomDecor stage={stage} />
                                      : stage.id === 'tom' ? <TomBenDecor stage={stage} />
                                        : stage.id === 'ben' ? <TomBenDecor stage={stage} lab />
                                          : stage.id === 'crossy' ? <CrossyDecor stage={stage} />
                                            : stage.id === 'red' ? <RedDecor stage={stage} />
                                              : stage.id === 'kaoruko' ? <SchoolsDecor stage={stage} />
                                                : <UpgradedAnimeDecor stage={stage} />}
    </>
  )
}
