import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { smashRelayPlugin } from './server/wsRelay'
import { smashAccountsPlugin } from './server/accounts'

export default defineConfig({
  plugins: [react(), smashRelayPlugin(), smashAccountsPlugin()],
  server: { host: true, allowedHosts: true },
  preview: { host: true, allowedHosts: true },
})
