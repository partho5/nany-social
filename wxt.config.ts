import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'wxt'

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
    name: 'Nany Social',
    permissions: browser === 'firefox' ? [] : ['sidePanel'],
    ...(browser !== 'firefox' && {
      side_panel: {
        default_path: 'sidepanel.html',
      },
    }),
    host_permissions: ['*://developers.facebook.com/*', '*://www.facebook.com/*'],
    action: {
      default_title: 'Open Nany Social',
    },
  }),
})
