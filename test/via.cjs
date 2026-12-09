// Instagram uses the Facebook app's keys: its tick follows Facebook's, and without Facebook it points there.
const { chromium } = require('playwright-core')
const fs = require('fs')
const { extension: ext, chromium: exe, out } = require('./env.cjs')

;(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(out + '/profile-'), {
    executablePath: exe, headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const panel = await ctx.newPage()
  await panel.setViewportSize({ width: 400, height: 800 })
  const errors = []
  panel.on('pageerror', (e) => errors.push(e.message))
  await panel.goto(`chrome-extension://${new URL(sw.url()).host}/sidepanel.html`)
  let failed = 0
  const check = (ok, name, extra = '') => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, extra) }
  const text = () => panel.locator('body').innerText()

  check(!(await text()).includes('Keys saved'), 'no ticks before anything is connected')
  await panel.getByRole('button', { name: 'Instagram' }).click()
  const first = await text()
  check(first.includes('Connect Facebook first') && first.includes('connected automatically'), 'Instagram first: asks to connect Facebook')
  check(first.includes('Business or Creator') && first.includes('Facebook Page'), 'reminds that Instagram must be linked to the Facebook Page')
  check((await panel.locator('[data-spot="true"]').count()) === 1, 'the Connect Facebook button glows')
  await panel.screenshot({ path: out + '/instagram-first.png' })
  await panel.getByRole('button', { name: 'Connect Facebook' }).click()
  check((await text()).includes('Facebook setup guide'), 'the button opens the Facebook guide')

  await panel.evaluate(() => chrome.storage.local.set({ 'keys:facebook': { savedAt: Date.now(), data: btoa(JSON.stringify({ appId: '123456789012345', secret: '0123456789abcdef0123456789abcdef' })) } }))
  await panel.reload()
  const list = panel.getByRole('button', { name: /Instagram/ })
  check((await list.innerText()).includes('Keys saved'), 'Facebook connected: Instagram shows the green tick on the first screen')
  await list.click()
  const done = await text()
  check(done.includes('Instagram is done') && done.includes('uses your Facebook keys'), 'Instagram screen says it uses the Facebook keys')
  check(done.includes('123456789012345') && done.includes('0123456789abcdef0123456789abcdef'), 'shows the two keys')
  check(done.includes('Facebook Page') && !done.includes('Delete from this computer') && !done.includes('Set up again'), 'reminder shown; no delete or set-up-again here')
  await panel.screenshot({ path: out + '/instagram-done.png' })
  await panel.getByRole('button', { name: 'All platforms' }).click()
  await panel.getByRole('button', { name: /Facebook/ }).click()
  await panel.getByText('Facebook is done').waitFor({ timeout: 10000 }).catch(() => {})
  const fb = await text()
  if (!fb.includes('Instagram connected too')) console.log(fb.replace(/\n+/g, ' | '))
  check(fb.includes('Facebook is done') && fb.includes('Instagram connected too') && fb.includes('Business or Creator'), 'Facebook final screen says Instagram is connected too')
  await panel.screenshot({ path: out + '/facebook-done.png' })
  console.log('errors:', errors, 'failed:', failed, 'screenshots:', out)
  if (failed || errors.length) process.exitCode = 1
  await ctx.close()
})().catch((e) => { console.error(e.message); process.exit(1) })
