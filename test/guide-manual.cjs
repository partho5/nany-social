// Walks the whole Facebook guide with "Click for me" off, on stand-in pages.
const { chromium } = require('playwright-core')
const fs = require('fs')
const { extension: ext, chromium: exe, out } = require('./env.cjs')
const btn = (t, extra = '') => `<div role="button" ${extra} style="display:inline-block;padding:8px;border:1px solid">${t}</div>`
const input = (id, label, extra = '') => `<label for="${id}">${label}</label><input id="${id}" ${extra}>`
const head = '<body style="min-height:1600px">'
const pages = {
  '': head + '<a href="/apps/">My Apps</a>',
  '/apps': head + btn('Create App'),
  '/apps/creation': head + `<div id="s"></div><script>
    const s=document.getElementById('s'); const next=(d)=>'<div role="button" id="n" aria-disabled="'+d+'">Next</div>'
    s.innerHTML=${JSON.stringify(input('a', 'App name'))}+next(false)
    window.screen2=()=>{s.innerHTML='<h2>Add use cases</h2><input type="radio" id="r"><label for="r">Content management (5)</label>'+next(true)}
    window.screen3=()=>{s.innerHTML='<h2>Which business portfolio do you want?</h2><input type="radio" id="b"><label for="b">I don’t want to connect a business portfolio yet.</label>'+next(true)}
    window.screen6=()=>{s.innerHTML='<p>By proceeding, you agree</p><div role="button">Create app</div>'}
  </script>`,
  '/apps/1/dashboard': head + '<div role="button"><span>Customize the Manage everything on your Page use case</span></div>',
  '/apps/1/use_cases/customize': head + '<div style="height:900px"></div><table>' +
    ['business_management'].map((p) => `<tr><td><span>${p}</span></td><td><div role="button">Actions</div></td></tr>`).join('') +
    ['pages_manage_engagement', 'pages_manage_posts', 'pages_read_engagement'].map((p) => `<tr><td><span>${p}</span></td><td><div role="button" onclick="this.textContent='Actions'">Add</div></td></tr>`).join('') +
    '<tr><td><span>pages_show_list</span></td><td><div role="button">Actions</div></td></tr>' +
    '<tr><td><span>read_insights</span></td><td><div role="button" onclick="this.textContent=\'Actions\'">Add</div></td></tr></table>',
  '/apps/1/business-login/settings': head + `<div><div id="chips"></div>${input('c', 'Valid OAuth Redirect URIs')}</div><div role="button">Save Changes</div>
    <script>document.getElementById('c').addEventListener('keydown',e=>{if(e.key==='Enter'){document.getElementById('chips').textContent+=' '+e.target.value;e.target.value=''}})</script>`,
  '/apps/1/settings/basic': head + `<div>${input('i', 'App ID', 'value="123456" disabled')}</div>
    <div>${input('x', 'App secret', 'value="••••••••" disabled')}<div role="button" onclick="document.getElementById('x').value=location.search ? 'Odd-Secret.Format_0123456789' : '0123456789abcdef0123456789abcdef'">Show</div></div>
    <div>${input('p', 'Privacy policy URL')}</div><div role="button">Save changes</div>`,
}
;(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(out + '/profile-'), {
    executablePath: exe, headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  await ctx.route('https://developers.facebook.com/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/\/$/, '')
    r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8">' + (pages[path] || 'x') })
  })
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const id = new URL(sw.url()).host
  let fb = await ctx.newPage()
  const panel = await ctx.newPage()
  const errors = []
  for (const p of [fb, panel]) p.on('pageerror', (e) => errors.push(e.message))
  await panel.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs)
    chrome.tabs.query = async () => (await query({})).filter((t) => t.url?.startsWith('https://developers.facebook.com'))
  })
  await panel.setViewportSize({ width: 380, height: 760 })
  await panel.goto(`chrome-extension://${id}/sidepanel.html`)
  let failed = 0
  const check = (ok, name, extra = '') => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, extra) }
  const expect = async (name, text) => {
    try { await panel.getByText(text, { exact: false }).first().waitFor({ timeout: 5000 }); console.log('PASS', name) }
    catch { failed++; console.log('FAIL', name, '|', (await panel.innerText('body')).replace(/\n+/g, ' | ')) }
  }
  const fill = () => panel.getByRole('button', { name: 'Fill this for me' }).click()
  // Exactly one thing should glow: a panel control, or the highlight on the page.
  const glow = async (name, panelText, onPage) => {
    await panel.waitForTimeout(900)
    const spots = await panel.locator('[data-spot="true"]').allInnerTexts()
    const page = await fb.evaluate(() => document.documentElement.children.length > 2)
    const ok = page === onPage && spots.length === (panelText ? 1 : 0) && (!panelText || spots[0].includes(panelText))
    if (!ok) failed++
    console.log(ok ? 'PASS' : 'FAIL', ' glow:', name, ok ? '' : JSON.stringify({ spots, page }))
  }
  const copy = async () => {
    await panel.locator('[data-spot="true"] button').click()
    await panel.waitForTimeout(400)
  }
  const go = (p) => fb.goto('https://developers.facebook.com' + p)

  await expect('first screen asks where to start', 'Where do you want to start?')
  console.log('  platforms:', (await panel.locator('main button').allInnerTexts()).map((t) => t.replace(/\n+/g, ' ')).join(' / '))
  await panel.screenshot({ path: out + '/picker.png' })
  await panel.getByRole('button', { name: 'Facebook' }).click()
  await panel.getByLabel('Click for me').uncheck()
  await expect('elsewhere: address shown', 'https://developers.facebook.com/')
  const opened = ctx.waitForEvent('page')
  await panel.locator('[data-spot="true"] button').click()
  fb = await opened
  fb.on('pageerror', (e) => errors.push(e.message))
  await fb.waitForLoadState()
  // The first load of a tab opened by the extension skips the stand-in pages.
  await fb.reload()
  await expect('home: My Apps step', 'Click "My Apps".'); await glow('My Apps link', null, true)
  await fb.evaluate(() => { document.querySelector('a').textContent = 'Login' })
  await expect('signed out: log in yourself', 'sign in yourself'); await glow('Login link', null, true)
  await fb.reload()
  await expect('signed in again', 'Click "My Apps".')
  await fb.getByText('My Apps').click()
  await expect('start', 'Click "Create App".'); await glow('create button', null, true)
  await go('/apps/creation/'); await expect('app name filled by itself', 'Your app name is filled in')
  const typed = await fb.locator('#a').inputValue()
  if (typed !== 'Nany Social auto publishing') failed++
  console.log('  name on the page:', typed)
  await glow('next button', null, true)
  await fb.locator('#a').fill('')
  await expect('cleared: user types own', 'Type a name for your app')
  await fb.waitForTimeout(1200)
  console.log('  stays empty:', (await fb.locator('#a').inputValue()) === '')
  await glow('name box', null, true)
  await panel.getByRole('button', { name: 'All platforms' }).click()
  await expect('back to list', 'Where do you want to start?')
  await panel.getByRole('button', { name: 'Facebook' }).click()
  await fb.evaluate(() => screen2()); await expect('use case filter', 'Click "Content management".')
  await fb.evaluate(() => screen3()); await expect('business (curly apostrophe)', 'want to connect a business portfolio yet')
  await fb.evaluate(() => screen6()); await expect('create', 'accepts the Meta Platform Terms')
  await fb.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div>Please re-enter your password <input type="password"></div>'))
  await expect('password pause', 'never reads or types your password')
  await go('/apps/1/dashboard'); await expect('dashboard', 'Customize the Manage everything')
  await go('/apps/1/use_cases/customize/?use_case_enum=PAGES_API'); await expect('add pages_manage_engagement', 'next to pages_manage_engagement'); await expect('count', '4 left to add')
  await fb.waitForTimeout(1200)
  console.log('  scrolled into view, scrollY =', await fb.evaluate(() => Math.round(scrollY)))
  await fb.screenshot({ path: out + '/highlight.png' })
  for (const [done, next] of [[1, 'pages_manage_posts'], [2, 'pages_read_engagement'], [3, 'read_insights']]) {
    await fb.getByText('Add', { exact: true }).first().click(); await expect('add ' + next, 'next to ' + next)
  }
  await fb.getByText('Add', { exact: true }).first().click(); await expect('permissions done', 'All permissions are added')
  await glow('next: connect', 'connect to Nany', false)
  await go('/apps/1/business-login/settings/'); await expect('callback', 'Add the Nany Social address')
  await glow('callback copy', 'Copy', false); await copy(); await glow('callback box', null, true)
  await fill(); await expect('Instagram address comes next (same Facebook app)', 'Add the Nany Social Instagram address')
  await glow('Instagram address copy', 'Copy', false); await copy(); await glow('Instagram address box', null, true)
  await fill(); await expect('callback unsaved', 'Click "Save Changes".')
  await fb.getByText('Save Changes').click(); await expect('callback saved', 'The address is saved'); await glow('next: keys', 'get your keys', false)
  await go('/apps/1/settings/basic/'); await expect('privacy', 'privacy policy link')
  await glow('privacy copy', 'Copy', false); await copy(); await glow('privacy box', null, true)
  await fill(); await expect('privacy unsaved', 'Click "Save changes" at the bottom.')
  await fb.getByText('Save changes').click(); await expect('show secret', 'click "Show" next to App secret')
  await fb.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await glow('app id copy', 'Copy', false); await copy(); await glow('show button', null, true)
  await fb.waitForTimeout(1000)
  const top = await fb.locator('#x').evaluate((el) => el.getBoundingClientRect().top)
  check(top > 0 && top < 720, 'page scrolled up to Show after copying the App ID', Math.round(top))

  const stored = () => panel.evaluate(async () => (await chrome.storage.local.get('keys:facebook'))['keys:facebook'])
  await fb.getByText('Show', { exact: true }).click()
  await expect('final screen', 'Facebook is done'); await expect('says where to put them', 'Copy these two into Nany Social')
  await panel.waitForTimeout(1200)
  await panel.screenshot({ path: out + '/finished.png' })
  const record = await stored()
  check(!JSON.stringify(record).includes('0123456789abcdef'), 'saved copy is not plain text')
  check(JSON.parse(Buffer.from(record.data, 'base64')).secret === '0123456789abcdef0123456789abcdef', 'saved copy decodes')
  await fb.waitForTimeout(3500)
  check(!(await fb.evaluate(() => document.documentElement.children.length > 2)), 'no highlight left on the page')
  const spot = () => panel.locator('[data-spot="true"] button').getAttribute('aria-label')
  check((await spot()) === 'Copy App ID', 'App ID Copy glows'); await copy()
  check((await spot()) === 'Copy App Secret', 'then App Secret Copy glows'); await copy()
  check((await panel.locator('[data-spot="true"]').count()) === 0, 'nothing glows after both')

  await panel.reload()
  await expect('first screen marks saved keys', 'Keys saved')
  await panel.screenshot({ path: out + '/picker-saved.png' })
  await panel.getByRole('button', { name: 'Facebook' }).click()
  await expect('opens straight to the final screen', 'Facebook is done')

  // The stand-in for "the active tab" is this one, so leave the keys page first.
  await go('/apps/')
  const again = ctx.waitForEvent('page')
  await panel.getByRole('button', { name: 'Set up again' }).click()
  await (await again).close()
  await expect('set up again returns to the guide', 'Click for me')
  await panel.reload()
  await panel.getByRole('button', { name: 'Facebook' }).click()
  await panel.getByRole('button', { name: 'Delete from this computer' }).click()
  await expect('delete asks first', 'Delete your Facebook keys from this computer?')
  check((await stored()) !== undefined, 'nothing deleted before the user confirms')
  await panel.getByRole('button', { name: 'Keep them' }).click()
  check((await stored()) !== undefined && (await panel.getByRole('button', { name: 'Delete from this computer' }).count()) === 1, '"Keep them" keeps the keys')
  await panel.getByRole('button', { name: 'Delete from this computer' }).click()
  await panel.getByRole('button', { name: 'Yes, delete' }).click()
  await expect('delete returns to the list', 'Where do you want to start?')
  check((await stored()) === undefined && !(await panel.innerText('body')).includes('Keys saved'), 'keys deleted')

  // A Secret in a form the guide cannot read.
  await go('/apps/1/settings/basic/?odd=1')
  await fb.locator('#p').fill('https://example.com/privacy'); await fb.getByText('Save changes').click()
  await panel.getByRole('button', { name: 'Facebook' }).click()
  await panel.getByLabel('Click for me').uncheck()
  await expect('odd: show secret', 'click "Show" next to App secret')
  await copy(); await fb.getByText('Show', { exact: true }).click()
  await expect('asks the user to copy it', 'then paste it in the box below'); await glow('secret on the page', null, true)
  await fb.evaluate(() => document.dispatchEvent(new Event('copy')))
  await glow('after copying: paste box', 'paste here', false)
  await panel.getByLabel('App Secret').fill('123456'); await panel.getByRole('button', { name: 'Save' }).click()
  await expect('pasting the App ID is refused', 'That is not the App Secret')
  await panel.getByLabel('App Secret').fill('Odd-Secret.Format_0123456789'); await panel.getByRole('button', { name: 'Save' }).click()
  await expect('pasted secret finishes', 'Facebook is done')

  await panel.evaluate(async () => {
    const { 'keys:facebook': r } = await chrome.storage.local.get('keys:facebook')
    await chrome.storage.local.set({ 'keys:facebook': { ...r, savedAt: Date.now() - 8 * 86400000 } })
  })
  await panel.reload(); await panel.waitForTimeout(1500)
  check((await stored()) === undefined, 'removed after 7 days')
  console.log('errors:', errors, 'failed:', failed, 'screenshots:', out)
  if (failed || errors.length) process.exitCode = 1
  await ctx.close()
})().catch((e) => { console.error(e.message); process.exit(1) })
