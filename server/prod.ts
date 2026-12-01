import { createReadStream, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { handleAccountRequest } from './accounts'
import { attachWsServer, handleFriendsRequest } from './wsRelay'

const DIST_DIR = resolve(process.cwd(), 'dist')
const HOST = process.env.HOST || '0.0.0.0'
const PORT = Number(process.env.PORT || 4173)

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.bin': 'application/octet-stream',
}

function send404(res: ServerResponse) {
  if (res.headersSent) return
  res.statusCode = 404
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.end('Not Found')
}

function serveFile(req: IncomingMessage, res: ServerResponse, filePath: string, urlPath: string) {
  let st
  try {
    st = statSync(filePath)
  } catch {
    return false
  }
  if (!st.isFile()) return false

  const ext = extname(filePath).toLowerCase()
  res.statusCode = 200
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream')
  res.setHeader('Content-Length', st.size)
  if (ext === '.html') {
    res.setHeader('Cache-Control', 'no-cache')
  } else if (urlPath.startsWith('/assets/')) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
  } else {
    res.setHeader('Cache-Control', 'public, max-age=3600')
  }

  if (req.method === 'HEAD') {
    res.end()
    return true
  }

  const stream = createReadStream(filePath)
  stream.on('error', () => {
    if (!res.headersSent) res.statusCode = 500
    res.end()
  })
  stream.pipe(res)
  return true
}

function isAssetOrApiPath(urlPath: string): boolean {
  if (urlPath.startsWith('/models/') || urlPath.startsWith('/assets/') || urlPath.startsWith('/api/')) return true
  return extname(urlPath) !== ''
}

function setSecurityHeaders(res: ServerResponse) {
  if (res.headersSent) return
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
}

const server = createServer((req, res) => {
  setSecurityHeaders(res)
  const rawUrl = req.url || '/'
  const qIdx = rawUrl.indexOf('?')
  const rawPath = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl

  if (rawPath === '/api/account' || rawPath.startsWith('/api/account/')) {
    const subPath = rawPath.slice('/api/account'.length) || '/'
    const query = qIdx >= 0 ? rawUrl.slice(qIdx) : ''
    req.url = `${subPath}${query}`
    void handleAccountRequest(req, res, () => send404(res))
    return
  }

  if (rawPath === '/api/friends' || rawPath.startsWith('/api/friends/')) {
    const subPath = rawPath.slice('/api/friends'.length) || '/'
    const query = qIdx >= 0 ? rawUrl.slice(qIdx) : ''
    req.url = `${subPath}${query}`
    void handleFriendsRequest(req, res, () => send404(res))
    return
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send404(res)
    return
  }

  let decodedPath = '/'
  try {
    decodedPath = decodeURIComponent(rawPath)
  } catch {
    send404(res)
    return
  }

  const rel = decodedPath.replace(/^\/+/, '')
  const candidate = resolve(DIST_DIR, rel || 'index.html')
  if (candidate !== DIST_DIR && !candidate.startsWith(DIST_DIR + sep)) {
    send404(res)
    return
  }

  if (serveFile(req, res, candidate, decodedPath)) return

  if (!rel && serveFile(req, res, resolve(DIST_DIR, 'index.html'), '/index.html')) return

  if (isAssetOrApiPath(decodedPath)) {
    send404(res)
    return
  }

  if (!serveFile(req, res, resolve(DIST_DIR, 'index.html'), '/index.html')) {
    send404(res)
  }
})

attachWsServer(server)

server.listen(PORT, HOST, () => {
  console.log(`[smash] production server listening on http://${HOST}:${PORT}`)
})
