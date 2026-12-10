// On hold, not run by `pnpm test` (see PINTEREST.md).
// The Pinterest guide on stand-ins of the screens seen so far: personal account, then "My apps".
const { chromium } = require('playwright-core')
const fs = require('fs')
const { extension: ext, chromium: exe, out } = require('./env.cjs')

const pages = {
  '/account-setup': '<h1>Create your new developer account</h1><h3>Oops, this is your personal account</h3><a href="#">Log in</a><h3>Verify your account</h3><h3>Agree to the Developer Terms</h3>',
  '/apps': '<h1>My apps</h1><button onclick="sessionStorage.pressed = 1">Connect app</button>'
}

;(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(out + '/profile-'), {
    executablePath: exe, headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  await ctx.route('https://developers.pinterest.com/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/\/$/, '')
    r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><meta charset="utf-8"><body>${pages[path] || 'blank'}` })
  })
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const page = await ctx.newPage()
  await page.goto('https://developers.pinterest.com/blank')
  await page.goto('https://developers.pinterest.com/account-setup/')
  const panel = await ctx.newPage()
  await panel.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs)
    chrome.tabs.query = async () => (await query({})).filter((t) => t.url?.startsWith('https://developers.pinterest.com'))
  })
  await panel.goto(`chrome-extension://${new URL(sw.url()).host}/sidepanel.html`)
  let failed = 0
  const check = (ok, name, extra = '') => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, extra) }
  const expect = async (name, text) => {
    try { await panel.getByText(text).first().waitFor({ timeout: 20000 }); check(true, name) }
    catch { check(false, name, (await panel.innerText('body')).replace(/\n+/g, ' | ')) }
  }

  await panel.getByRole('button', { name: 'Pinterest', exact: true }).click()
  await expect('personal account: asks for a business one', 'get a business account')
  await page.goto('https://developers.pinterest.com/apps/')
  await expect('apps: points at Connect app', 'Click "Connect app"')
  await page.waitForTimeout(4000)
  check(!(await page.evaluate(() => sessionStorage.pressed)), 'the request is the user\'s own click')

  console.log('failed:', failed)
  if (failed) process.exitCode = 1
  await ctx.close()
})().catch((e) => { console.error(e.message); process.exit(1) })
