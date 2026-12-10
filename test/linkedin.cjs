// Walks the LinkedIn guide on stand-in developer pages: apps list, create form, verification,
// products, redirect address and the keys on the Auth tab.
const { chromium } = require('playwright-core')
const fs = require('fs')
const { extension: ext, chromium: exe, out } = require('./env.cjs')

const CLIENT = '86fe4xgqmtl5ko'
const SECRET = 'AbCdEf12GhIjKl34'
const go = (to) => `onclick="location.href='${to}'"`
const tabs = '<nav>Settings Auth Products Analytics Team members</nav>'

const auth = (list) => tabs + `<div><span class="t-bold">Client ID:</span> ${CLIENT}</div><h3>Application credentials</h3>
    <div class="client-secret__field"><label>Client ID:</label><input type="text" value="${CLIENT}"></div>
    <div class="client-secret__field"><label>Primary Client Secret:</label><input type="password" value="${SECRET}"><button><span>Show</span></button><button><span>Copy</span></button></div>
    <div id="blk"><span><button aria-label="Edit OAuth 2.0 scopes" onclick="edit()">pencil</button></span>
      <div><div><h3>Authorized redirect URLs for your app</h3><div id="r"></div></div></div><div id="act"></div></div>
    <script>
      let list = ${JSON.stringify(list)}
      const view = () => { r.innerHTML = list.length ? '<ul>' + list.map(x => '<li>' + x + '</li>').join('') + '</ul>' : ''; act.innerHTML = '' }
      window.edit = () => {
        r.innerHTML = list.map((x) => '<div><input aria-label="redirect URL" placeholder="Begin with http:// or https://" value="' + x + '"><button aria-label="delete redirect URL entry">x</button></div>').join('') + '<div id="more"></div><button onclick="addBox()">Add redirect URL</button>'
        act.innerHTML = '<button onclick="view()">Cancel</button><button onclick="save()">Update</button>'
      }
      window.view = view
      window.addBox = () => { const d = document.createElement('div'); const i = document.createElement('input'); i.setAttribute('aria-label', 'redirect URL'); i.onchange = () => { i.dataset.model = i.value }; i.placeholder = 'Begin with http:// or https://'; d.append(i); more.append(d) }
      window.save = () => { const v = [...document.querySelectorAll('#r input')].map(i => i.dataset.model === undefined ? i.value : i.dataset.model).filter(Boolean); sessionStorage.redirect = v[v.length - 1]; sessionStorage.count = v.length; list = v; view() }
      view()
    </script>`

const pages = {
  '/developers/apps': () => '<h1>My apps</h1><button ' + go('/developers/apps/new') + '>Create app</button>',
  '/developers/apps/new': () => `<h1>Create an app</h1><form onsubmit="return false">
    <label>App name</label><input placeholder="Enter your app name">
    <label>LinkedIn Page</label><input id="c" role="combobox" placeholder="Enter your company’s name or LinkedIn Company Page URL (eg, https://www.linkedin.com/company/...)" oninput="l.innerHTML = this.value ? '<div role=option onclick=pick()>Nany Bot</div>' : ''">
    <div id="l" role="listbox"></div><script>window.pick = () => { c.value = 'Nany Bot'; c.style.display = 'none'; l.innerHTML = '<div id=card>Nany Bot (chosen)</div>' }</script>
    <a href="/company/setup/new">Create a new LinkedIn Page</a>
    <label>Privacy policy URL</label><input placeholder="Begin with http:// or https://">
    <label>App logo</label><button type="button" onclick="document.getElementById('f').click()">Upload a logo</button><input id="f" type="file" style="display:none">
    <h2>Legal agreement</h2><input type="checkbox" id="t" style="opacity:0;width:13px;height:13px"><label for="t">I have read and agree to these terms</label>
    <button type="button">Cancel</button><button type="submit" onclick="sessionStorage.terms = document.getElementById('t').checked ? 1 : 0; location.href='/developers/apps/123/settings'">Create app</button></form>`,
  '/developers/apps/123/settings': () => tabs + `<p>LinkedIn Page</p><div id="v"><button onclick="v.innerHTML='<p>Verified: Jul 19, 2025</p>'">Verify</button></div>`,
  '/developers/apps/123/products': () => tabs + `<script>
    const done = JSON.parse(sessionStorage.added || '[]')
    const names = ['Share on LinkedIn', 'Sign In with LinkedIn using OpenID Connect', 'Advertising API']
    window.add = (n) => { sessionStorage.agreed = (sessionStorage.agreed || '') + (document.getElementById('dc').checked ? 'Y' : 'N'); sessionStorage.added = JSON.stringify([...done, n]); location.reload() }
    window.openDlg = (n) => { document.body.insertAdjacentHTML('beforeend', '<div role=dialog><h2>Request access to ' + n + '</h2><input type=checkbox id=dc ' + (done.length === 0 ? 'checked' : '') + '><label for=dc>I have read and agree to these terms</label><button>Cancel</button><button onclick="add(\\'' + n + '\\')">Request access</button></div>') }
    document.write('<h2>Added products</h2>' + names.filter((n) => done.includes(n)).map((n) => '<div><h3>' + n + '</h3></div>').join(''))
    document.write('<h2>Available products</h2>' + names.filter((n) => !done.includes(n)).map((n) => '<div><h3>' + n + '</h3><button onclick="openDlg(\\'' + n + '\\')">Request access</button></div>').join(''))
  </script>`,
  // 123: a new app (no address saved). 124: an app with the address saved under the main domain only.
  '/developers/apps/123/auth': () => auth([]),
  '/developers/apps/124/auth': () => auth(['https://nanybot.com/integrations/social/linkedin'])
}

;(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(out + '/profile-'), {
    executablePath: exe, headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  await ctx.route('https://www.linkedin.com/**', (r) => {
    const url = new URL(r.request().url())
    const path = url.pathname.replace(/\/$/, '')
    r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><meta charset="utf-8"><title>LinkedIn</title><body style="min-height:1200px">${(pages[path] || (() => '<p>Feed</p>'))()}` })
  })
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const page = await ctx.newPage()
  await page.goto('https://www.linkedin.com/feed')
  const panel = await ctx.newPage()
  const errors = []
  for (const p of [page, panel]) p.on('pageerror', (e) => errors.push(e.message))
  await panel.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs)
    const update = chrome.tabs.update.bind(chrome.tabs)
    const target = async () => (await query({})).filter((t) => t.url?.startsWith('https://www.linkedin.com'))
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
  const TERMS = "I accept LinkedIn's API terms, create the app for me"

  await panel.getByRole('button', { name: 'LinkedIn Personal' }).click()
  check(await panel.getByLabel(TERMS).isChecked(), 'terms box is ticked by default')
  // An app whose address is saved under the main domain only (no subdomain): the wrong one is replaced, not kept beside ours.
  await page.goto('https://www.linkedin.com/developers/apps/124/auth')
  await page.waitForFunction(() => sessionStorage.redirect, null, { timeout: 60000 })
  check((await page.evaluate(() => sessionStorage.redirect)) === 'https://social.nanybot.com/integrations/social/linkedin', 'wrong saved address: ours entered')
  check((await page.evaluate(() => sessionStorage.count)) === '1', 'the wrong saved address (main domain, no subdomain) was replaced, not kept beside ours')
  await expect('keys read from the real-shaped rows', 'LinkedIn Personal is done')
  await page.screenshot({ path: out + '/auth-page.png' })
  await page.evaluate(() => sessionStorage.clear())
  await page.goto('https://www.linkedin.com/feed')
  await panel.getByRole('button', { name: 'Delete from this computer' }).click()
  await panel.getByRole('button', { name: 'Yes, delete' }).click()
  await panel.getByRole('button', { name: 'LinkedIn Personal' }).click()
  await panel.getByLabel(TERMS).uncheck()
  await expect('not on the developer pages: offers the way in', 'Open my apps')
  await page.goto('https://www.linkedin.com/developers/apps')
  await page.waitForURL('**/apps/new', { timeout: 20000 })
  await expect('panel box unticked: the form\'s terms box is the user\'s', 'Tick "I have read and agree to these terms"')
  await page.waitForTimeout(4000)
  check(!(await page.locator('#t').isChecked()), 'form terms box left alone while the panel box is unticked')
  await panel.getByLabel(TERMS).check()
  await page.waitForFunction(() => document.getElementById('t').checked, null, { timeout: 30000 })
  check(true, 'ticked by the extension, first, as soon as the panel box is ticked')
  await expect('create form: app name typed', 'Choose your company page')
  check((await page.getByPlaceholder('Enter your app name').inputValue()) === 'Nany Social auto publishing app', 'app name filled in')
  check(await panel.getByRole('link', { name: 'I have no company page: create one' }).count() + await panel.getByRole('button', { name: 'I have no company page: create one' }).count() > 0, 'offers a way to create a company page')
  await page.getByRole('combobox').fill('N')
  await page.waitForTimeout(3500)
  check(!(await page.getByPlaceholder('Begin with http').inputValue()), 'one typed letter is not a choice: the guide stays on the company page')
  check((await panel.innerText('body')).includes('Choose your company page'), 'still asks for the company page while suggestions are open')
  await page.getByRole('option', { name: 'Nany Bot' }).click()
  await page.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.placeholder.startsWith('Begin') && i.value), null, { timeout: 30000 })
  check(await page.locator('#card').count() === 1, 'the chosen company shows as a card and the guide goes on')
  check((await page.getByPlaceholder('Begin with http').inputValue()) === 'https://nanybot.com/privacy', 'privacy policy typed')
  await page.waitForFunction(() => { const f = document.getElementById('f'); if (f?.files.length) sessionStorage.logo = f.files[0].type + ' ' + f.files[0].size; return !!sessionStorage.logo }, null, { timeout: 30000 })
  check((await page.evaluate(() => sessionStorage.logo)).startsWith('image/png ') && Number((await page.evaluate(() => sessionStorage.logo)).split(' ')[1]) > 10000, 'the extension added its own logo')
  await page.waitForURL('**/123/settings', { timeout: 60000 })
  check(await page.evaluate(() => sessionStorage.terms === '1'), 'terms ticked, then Create app clicked')

  await expect('settings: asks the user to verify', 'Your turn: verify your app')
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.waitForURL('**/123/products', { timeout: 60000 })
  // The guide opens each product's pop-up, ticks the terms box when it is not ticked, and confirms.
  await page.waitForURL('**/123/auth', { timeout: 90000 })
  check(await page.evaluate(() => sessionStorage.agreed === 'YY'), 'both pop-ups confirmed with the terms ticked (one was ticked by LinkedIn, one by the extension)', await page.evaluate(() => sessionStorage.agreed))
  await page.waitForURL('**/123/auth', { timeout: 60000 })
  check(!(await page.evaluate(() => sessionStorage.added)).includes('Advertising API'), 'Advertising API is not requested')

  await page.waitForFunction(() => sessionStorage.redirect, null, { timeout: 60000 })
  check((await page.evaluate(() => sessionStorage.redirect)) === 'https://social.nanybot.com/integrations/social/linkedin', 'redirect address entered and updated')
  check((await page.evaluate(() => sessionStorage.count)) === '1', 'new app (no address saved): the address was added through "Add redirect URL"')
  await expect('keys read', 'LinkedIn Personal is done')
  const done = await panel.locator('body').innerText()
  check(done.includes('Client ID') && done.includes('Primary Client Secret'), 'final screen uses LinkedIn names')
  check(done.includes(CLIENT) && done.includes(SECRET), 'both values shown')

  console.log('errors:', errors, 'failed:', failed, 'screenshots:', out)
  if (failed || errors.length) process.exitCode = 1
  await ctx.close()
})().catch((e) => { console.error(e.message); process.exit(1) })
