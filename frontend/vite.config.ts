import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    {
      name: 'bundle-license-notices',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          const notices = readFileSync(new URL('./NOTICES.txt', import.meta.url), 'utf8')
          return (
            html +
            '\n<!-- Bundled dependencies and typefaces\n' +
            notices.replace(/-->/g, '-- >') +
            '\n-->'
          )
        },
      },
    },
    ...(mode === 'portable' ? [viteSingleFile()] : []),
  ],
  base: mode === 'portable' ? './' : '/',
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } },
  },
}))
