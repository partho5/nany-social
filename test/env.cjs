// Shared setup: the built extension, a Chromium to load it in, and a temp folder
// for browser profiles and screenshots.
const fs = require('fs')
const os = require('os')
const path = require('path')

const extension = path.resolve(__dirname, '../.output/chrome-mv3')

// Branded Chrome ignores --load-extension, so use Playwright's Chromium.
function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH
  const cache = path.join(os.homedir(), '.cache/ms-playwright')
  const builds = fs.existsSync(cache) ? fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)) : []
  for (const build of builds.sort().reverse()) {
    for (const dir of ['chrome-linux64', 'chrome-linux']) {
      const exe = path.join(cache, build, dir, 'chrome')
      if (fs.existsSync(exe)) return exe
    }
  }
  throw new Error('No Chromium found. Run "npx playwright install chromium" or set CHROMIUM_PATH.')
}

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'nany-test-'))

module.exports = { extension, chromium: findChromium(), out }
