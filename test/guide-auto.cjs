// Walks the Facebook guide with "Click for me" on, on stand-in pages.
const { chromium } = require('playwright-core')
const fs = require('fs')
const { extension: ext, chromium: exe, out } = require('./env.cjs')
const head = '<!doctype html><meta charset="utf-8"><body style="min-height:1500px">'
const log = (name) => `onclick="parent.__log('${name}', event.isTrusted)"`
const btn = (t, attr = '') => `<div role="button" ${attr}>${t}</div>`
const input = (id, label, extra = '') => `<label for="${id}">${label}</label><input id="${id}" ${extra}>`
const perms = ['business_management', 'pages_manage_engagement', 'pages_manage_posts', 'pages_read_engagement', 'pages_show_list', 'read_insights']
const pages = {
  // A slow page: the click works, but the next screen takes 7 seconds.
  '': `<div role="button" onclick="window.clicked=Date.now(); setTimeout(()=>location.href='/apps/',7000)">My Apps</div>`,
  '/apps': '<p>All Apps (2)</p><a href="/apps/creation/">Create App</a>',
  '/apps/creation': `<div id="s"></div><script>
    const s=document.getElementById('s')
    const next=(off,to)=>'<div role="button" id="n" aria-disabled="'+off+'" onclick="if(this.getAttribute(\\'aria-disabled\\')!==\\'true\\')'+to+'()">Next</div>'
    const on=()=>document.getElementById('n').setAttribute('aria-disabled','false')
    window.s1=()=>s.innerHTML='<label for="a">App name</label><input id="a">'+next(false,'s2')
    window.s2=()=>s.innerHTML='<h2>Add use cases</h2><input type="radio" id="r" onclick="card()"><label for="r">Content management (5)</label><div id="c"></div>'+next(true,'s3')
    window.card=()=>document.getElementById('c').innerHTML='<span id="t">Manage everything on your Page</span><div role="button" aria-labelledby="t" onclick="on()">card</div>'
    window.s3=()=>s.innerHTML='<h2>Which business portfolio?</h2><input type="radio" id="b" onclick="on()"><label for="b">I don’t want to connect a business portfolio yet.</label>'+next(true,'s4')
    window.s4=()=>s.innerHTML='<h2>Publishing requirements</h2>'+next(false,'s5')
    window.s5=()=>s.innerHTML='<p>By proceeding, you agree</p><a href="/apps/1/dashboard">Create app</a>'
    s1()
  </script>`,
  '/apps/1/dashboard': '<a href="/apps/1/use_cases/customize/?use_case_enum=PAGES_API"><span>Customize the Manage everything on your Page use case</span></a>',
  '/apps/1/use_cases/customize': '<table>' + perms.map((p) => `<tr><td><span>${p}</span></td><td>${btn('Add', p === 'read_insights'
    ? `onclick="window.tries=(window.tries||0)+1; if(event.isTrusted) this.textContent='Actions'"`
    : `onclick="this.textContent='Actions'"`)}</td></tr>`).join('') + '</table>',
  '/apps/1/business-login/settings': `<div><div id="chips">${''}</div>${input('c', 'Valid OAuth Redirect URIs')}</div>${btn('Save Changes', `onclick="sessionStorage.cb=document.getElementById('chips').textContent"`)}
    <script>const chips=document.getElementById('chips');chips.textContent=sessionStorage.cb||'';document.getElementById('c').addEventListener('keydown',e=>{if(e.key==='Enter'){chips.textContent+=' '+e.target.value;e.target.value=''}})</script>`,
  '/apps/1/settings/basic': `<div>${input('i', 'App ID', 'value="123456" disabled')}</div>
    <div>${input('x', 'App secret', 'value="••••••••" disabled')}${btn('Show', `onclick="window.tries=(window.tries||0)+1; document.getElementById('x').value='0123456789abcdef0123456789abcdef'"`)}</div>
    <div>${input('p', 'Privacy policy URL')}</div>${btn('Save changes')}`,
}
;(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(out + '/profile-'), {
    executablePath: exe, headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  await ctx.route('https://developers.facebook.com/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/\/$/, '')
    r.fulfill({ contentType: 'text/html; charset=utf-8', body: head + (pages[path] ?? 'x') })
  })
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const fb = await ctx.newPage()
  await fb.goto('https://developers.facebook.com/')
  const panel = await ctx.newPage()
  const errors = []
  for (const p of [fb, panel]) p.on('pageerror', (e) => errors.push(e.message))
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
  const expect = async (name, text) => {
    try { await panel.getByText(text).first().waitFor({ timeout: 60000 }); check(true, name) }
    catch { check(false, name, (await panel.innerText('body')).replace(/\n+/g, ' | ') + ' @ ' + fb.url()) }
  }
  await panel.getByRole('button', { name: 'Facebook' }).click()
  // Nothing is clicked by the test until the guide asks the user.
  await fb.waitForFunction(() => window.clicked, null, { timeout: 20000 })
  await fb.waitForTimeout(5500)
  const slow = await panel.innerText('body')
  check(slow.includes('Clicking…') && !slow.includes('Your turn'), 'slow page still reads "Clicking…" after 5.5s')
  await fb.screenshot({ path: out + '/blue.png' })
  await expect('existing apps: offers Stop before Create App', 'Stop')
  await expect('My Apps, Create App clicked by guide; waits at app name', 'Your app name is filled in')
  await fb.waitForTimeout(3500)
  check((await fb.locator('#a').count()) === 1, 'does not click Next on the name screen')
  await fb.getByText('Next', { exact: true }).click()
  await expect('use case, business, requirements done by guide; waits at Create app', 'accepts the Meta Platform Terms')
  await fb.waitForTimeout(5000)
  check(fb.url().includes('/creation'), 'terms not ticked: Create app is left to the user')
  await panel.getByLabel("I accept Meta's terms, create the app for me").check()
  await expect('terms ticked: Stop offered before creating', 'Stop')
  await fb.waitForURL('**/apps/1/**', { timeout: 20000 })
  check(true, 'terms ticked: guide clicks Create app')
  const started = Date.now()
  await expect('guide adds permissions; hands over to the user when a click has no effect', 'The extension tried this step, but the page did not react. Please do it yourself.')
  check((await fb.evaluate(() => window.tries)) === 1, 'no repeated automatic clicking')
  await fb.getByText('Add', { exact: true }).click()
  await expect('callback and privacy done by guide, stops at keys', 'Copy your App ID below')
  await fb.waitForTimeout(4000)
  check((await fb.locator('#x').inputValue()).startsWith('•'), '"Show" is left to the user')
  await fb.goBack(); await fb.waitForTimeout(4000)
  check(fb.url().includes('business-login'), 'browser Back is not undone by the guide', fb.url())
  await fb.goForward()
  await expect('forward again', 'Copy your App ID below')
  await panel.locator('[data-spot="true"] button').click()
  await fb.waitForTimeout(1200)
  await fb.getByText('Show', { exact: true }).click()
  await expect('user clicks Show: final screen', 'Facebook is done')
  await panel.getByRole('button', { name: 'Delete from this computer' }).click()
  await panel.getByRole('button', { name: 'Yes, delete' }).click()
  // Stop: a fresh panel on the app list must leave Create App alone.
  await fb.goto('https://developers.facebook.com/apps/')
  await panel.reload()
  await panel.getByRole('button', { name: 'Facebook' }).click()
  await panel.getByRole('button', { name: 'Stop' }).click()
  await fb.waitForTimeout(5000)
  check(!fb.url().includes('creation'), 'Stop leaves Create App to the user')
  await expect('after Stop it reads "your turn"', 'Show me where')
  await fb.screenshot({ path: out + '/pink.png' })
  console.log('errors:', errors, 'failed:', failed, 'screenshots:', out)
  if (failed || errors.length) process.exitCode = 1
  await ctx.close()
})().catch((e) => { console.error(e.message); process.exit(1) })
