import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// 本地开发、Netlify、Vercel 都展示「联系作者」；正式打包在其它环境默认不带
export default defineConfig(({ command }) => {
  const contactHost =
    command === 'serve' ||
    Boolean(process.env.NETLIFY) ||
    process.env.VERCEL === '1' ||
    process.env.CONTACT_PREVIEW === '1'

  return {
    base: './',
    resolve: {
      alias: {
        '@contact': fileURLToPath(
          new URL(contactHost ? './src/ui/ContactPanel.tsx' : './src/ui/ContactPanelEmpty.tsx', import.meta.url),
        ),
      },
    },
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      target: 'es2020',
      emptyOutDir: true,
    },
  }
})
