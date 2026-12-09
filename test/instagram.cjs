// NOT run by `pnpm test`: the standalone Instagram guide is kept in the code base but not offered (see
// docs/instagram-flow.md); Instagram goes through the Facebook app (test/via.cjs). Re-add it to lib/platforms.ts to use this.
// Walks the Instagram guide on stand-in Meta pages: create the app with the Instagram use case,
// add the Instagram tester, the login settings with the callback address, and the keys.
const { chromium } = require('playwright-core')
const fs = require('fs')
const { extension: ext, chromium: exe, out } = require('./env.cjs')

const CALLBACK = 'https://social.nanybot.com/integrations/social/instagram-standalone'
const SECRET = '0123456789abcdef0123456789abcdef'
const btn = (t, extra = '') => `<div role="button" ${extra}>${t}</div>`
const input = (id, label, extra = '') => `<label for="${id}">${label}</label><input id="${id}" ${extra}>`
const nav = btn('API setup with Instagram login')

const pages = {
  '': () => '<a href="/apps/">My Apps</a>',
  '/apps': () => '<p>All Apps (2)</p><a href="/apps/creation/">Create App</a>',
  '/apps/creation': () => `<div id="s"></div><script>
    const s = document.getElementById('s')
    const next = (off, to) => '<div role="button" id="n" aria-disabled="' + off + '" onclick="if (this.getAttribute(\\'aria-disabled\\') !== \\'true\\') ' + to + '()">Next</div>'
    const on = () => document.getElementById('n').setAttribute('aria-disabled', 'false')
    window.s1 = () => s.innerHTML = '<label for="a">App name</label><input id="a">' + next(false, 's2')
    // The Instagram card is not among the featured ones: it shows only under "All".
    window.s2 = () => s.innerHTML = '<h2>Add use cases</h2><input type="radio" id="f" checked><label for="f">Featured (6)</label><input type="radio" id="r" onclick="card()"><label for="r">All (20)</label><div id="c"></div>' + next(true, 's3')
    window.card = () => document.getElementById('c').innerHTML = '<span id="t">Manage messaging &amp; content on Instagram</span><div role="button" aria-labelledby="t" onclick="on()">card</div>'
    window.s3 = () => s.innerHTML = '<h2>Which business portfolio do you want?</h2><input type="radio" id="b" onclick="on()"><label for="b">I don’t want to connect a business portfolio yet.</label>' + next(true, 's4')
    window.s4 = () => s.innerHTML = '<h2>Publishing requirements</h2>' + next(false, 's5')
    window.s5 = () => s.innerHTML = '<p>By proceeding, you agree</p><a href="/apps/2/dashboard/">Create app</a>'
    s1()
  </script>`,
  '/apps/2/dashboard': () => `<p>Dashboard</p><a href="/apps/2/instagram-business/API-Setup/"><span>Customize the Manage messaging &amp; content on Instagram use case</span></a>`,
  '/apps/2/roles/roles': () => `<p>App roles</p><div id="d"></div>${btn('Add People', 'onclick="openDialog()"')}<script>
    window.openDialog = () => document.getElementById('d').innerHTML = document.getElementById('dlg').innerHTML
    window.addIt = () => sessionStorage.added = document.getElementById('ui').value
  </script><template id="dlg"><div role="dialog"><h2>Add people to your app</h2>
    <input type="radio" name="r" id="r1"><label for="r1">Administrator Can modify all app settings</label>
    <input type="radio" name="r" id="r2"><label for="r2">Instagram Tester Can test all permissions</label>
    ${input('ui', 'Username')}<div role="button" onclick="addIt()">Add</div><div role="button">Cancel</div></div></template>`,
  '/apps/2/instagram-business/API-Setup': () => nav + '<p>Set up Instagram business login</p>' + btn('Business login settings', 'onclick="show()"') + `<div id="f"></div><script>
    window.show = () => { f.innerHTML = '${input('u', 'OAuth redirect URIs')}${btn('Save changes', `onclick="sessionStorage.saved = document.getElementById(\\'u\\').value"`)}' +
      '<div>${input('i', 'Instagram app ID', 'value="1234567890123" disabled')}</div><div>${input('x', 'Instagram app secret', 'value="••••••••" disabled')}${btn('Show', `onclick="document.getElementById(\\'x\\').value=\\'${SECRET}\\'"`)}</div>' }
  </script>`
}

;(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(out + '/profile-'), {
    executablePath: exe, headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  await ctx.route('https://developers.facebook.com/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/\/$/, '')
    r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><body style="min-height:1500px">' + (pages[path] || (() => 'x'))() })
  })
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const page = await ctx.newPage()
  await page.goto('https://developers.facebook.com/')
  const panel = await ctx.newPage()
  const errors = []
  for (const p of [page, panel]) p.on('pageerror', (e) => errors.push(e.message))
  await panel.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs)
    const update = chrome.tabs.update.bind(chrome.tabs)
    const target = async () => (await query({})).filter((t) => t.url?.startsWith('https://developers.facebook.com'))
    chrome.tabs.query = target
    chrome.tabs.update = async (props) => update((await target())[0].id, props)
  })
  await panel.goto(`chrome-extension://${new URL(sw.url()).host}/sidepanel.html`)
  let failed = 0
  const check = (ok, name, extra = '') => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, extra) }
  const expect = async (name, text, timeout = 60000) => {
    try { await panel.getByText(text).first().waitFor({ timeout }); check(true, name) }
    catch { check(false, name, (await panel.innerText('body')).replace(/\n+/g, ' | ') + ' @ ' + page.url()) }
  }

  await panel.getByRole('button', { name: 'Instagram' }).click()
  check(await panel.getByLabel("I accept Meta's terms, create the app for me").isChecked(), "Meta's terms box starts ticked for Instagram")
  await panel.getByLabel("I accept Meta's terms, create the app for me").uncheck()
  await expect('app name typed; waits for the user to check it', 'Your app name is filled in')
  check((await page.locator('#a').inputValue()).startsWith('Nany Social'), 'app name filled in')
  await page.getByText('Next', { exact: true }).click()
  await expect('Instagram card found under "All" and ticked; waits at Create app', 'accepts the Meta Platform Terms')
  await page.waitForTimeout(5000)
  check(page.url().includes('creation'), 'terms not ticked: Create app is left to the user')
  await panel.getByLabel("I accept Meta's terms, create the app for me").check()
  await page.waitForURL('**/apps/2/roles/**', { timeout: 60000 })
  check(true, 'after creation the guide opens app roles (testers first)')
  await expect('tells the user to add the Instagram tester', 'choose "Instagram Tester"')
  await page.waitForTimeout(3500)
  check(!(await page.evaluate(() => document.querySelector('[role=dialog]'))), 'Add People is left to the user')
  await page.getByText('Add People', { exact: true }).click()
  await expect('dialog: guide says exactly what to type', 'without the @ sign')
  await expect('and that it is not the Facebook name', 'not your Facebook name')
  check(await page.locator('#r2').isChecked(), 'the Instagram Tester role was chosen by the guide')
  check(!(await page.locator('#r1').isChecked()), 'no other role chosen')
  await page.waitForTimeout(3000)
  check(!(await page.evaluate(() => sessionStorage.added)), 'nothing added before the user types the username')
  await page.locator('#ui').fill('my_account')
  await page.waitForFunction(() => sessionStorage.added === 'my_account', null, { timeout: 20000 })
  check(true, 'guide clicks Add once the username is typed')
  await panel.getByRole('button', { name: 'Done: continue' }).click()
  await page.waitForURL('**/instagram-business/**', { timeout: 60000 })
  await expect('login settings opened by the guide; callback and keys come next', 'Copy your Instagram App ID below')
  check((await page.locator('#u').inputValue()) === CALLBACK, 'callback address entered (instagram-standalone)', await page.locator('#u').inputValue())
  check((await page.evaluate(() => sessionStorage.saved)) === CALLBACK, 'saved')
  check((await page.locator('#x').inputValue()).startsWith('•'), '"Show" is left to the user')
  await panel.locator('[data-spot="true"] button').click()
  await page.waitForTimeout(1200)
  await page.getByText('Show', { exact: true }).click()
  await expect('user clicks Show: final screen', 'Instagram is done')
  const text = await panel.locator('body').innerText()
  check(text.includes('Instagram App ID') && text.includes('Instagram App Secret') && text.includes('1234567890123') && text.includes(SECRET), 'both values shown with Instagram labels')
  console.log('errors:', errors, 'failed:', failed, 'screenshots:', out)
  if (failed || errors.length) process.exitCode = 1
  await ctx.close()
})().catch((e) => { console.error(e.message); process.exit(1) })
