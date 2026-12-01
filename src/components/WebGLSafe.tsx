import { Component, type ReactNode } from 'react'

export type WebGLMode = 'hardware' | 'software' | 'none'

let cachedMode: WebGLMode | null = null

/**
 * 偵測目前瀏覽器是否支援 WebGL，並區分硬體 GPU 與軟體繪圖（如雲端無頭瀏覽器的 SwiftShader）。
 * 雲端沙盒常完全停用 WebGL 或僅提供軟體繪圖；此偵測會立即釋放測試用 Context 避免佔用額度。
 */
export function detectWebGLMode(): WebGLMode {
  if (cachedMode !== null) return cachedMode
  if (typeof document === 'undefined') return 'none'
  try {
    const canvas = document.createElement('canvas')
    const opts: WebGLContextAttributes = {
      failIfMajorPerformanceCaveat: false,
      antialias: false,
      alpha: false,
      stencil: false,
    }
    const gl = (canvas.getContext('webgl2', opts) ||
      canvas.getContext('webgl', opts) ||
      canvas.getContext('experimental-webgl', opts)) as WebGLRenderingContext | WebGL2RenderingContext | null
    if (!gl) {
      cachedMode = 'none'
      return cachedMode
    }
    let renderer = ''
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info')
      renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '') : String(gl.getParameter(gl.RENDERER) ?? '')
    } catch {
      renderer = ''
    }
    const isSoft = /swiftshader|llvmpipe|softpipe|software|basic render|mesa offscreen/i.test(renderer)
    try {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      // ignore cleanup failures
    }
    cachedMode = isSoft ? 'software' : 'hardware'
    return cachedMode
  } catch {
    cachedMode = 'none'
    return cachedMode
  }
}

interface BoundaryProps {
  children: ReactNode
  fallback: ReactNode
}

/** 局部隔離 WebGL Canvas 錯誤，避免連帶摧毀標題動畫（IntroSplash）與選單 UI */
export class WebGLCanvasBoundary extends Component<BoundaryProps, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(e: unknown) {
    console.warn('[smash] WebGL Canvas fallback activated:', e)
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}
