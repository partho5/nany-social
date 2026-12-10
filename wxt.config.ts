import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'wxt'
import { config } from './lib/config'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  alias: {
    '@': rootDir,
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: ({ browser }) => ({
    name: config.appName,
    permissions: browser === 'firefox' ? ['storage'] : ['sidePanel', 'storage'],
    ...(browser !== 'firefox' && {
      side_panel: {
        default_path: 'sidepanel.html',
      },
    }),
    host_permissions: [
      '*://developers.facebook.com/*',
      '*://www.facebook.com/*',
      '*://console.cloud.google.com/*',
      '*://accounts.google.com/*',
      '*://www.linkedin.com/*',
      '*://developers.tiktok.com/*',
      '*://www.tiktok.com/*',
      '*://console.x.com/*',
      '*://x.com/*'
    ],
    action: {
      default_title: `Open ${config.appName}`,
    },
  }),
})
