// Facebook with Threads on one app, and the Threads tile for an app made without it. Stand-ins built from
// the real Meta pages: two use cases at creation, Threads permissions, redirect chips, tester, "Show".
const { chromium } = require('playwright-core')
const fs = require('fs')
const { extension: ext, chromium: exe, out } = require('./env.cjs')

const FB_SECRET = '0123456789abcdef0123456789abcdef'
const TH_SECRET = 'fedcba9876543210fedcba9876543210'
const pagePerms = ['business_management', 'pages_manage_engagement', 'pages_manage_posts', 'pages_read_engagement', 'pages_show_list', 'read_insights']
const threadsPerms = ['threads_content_publish', 'threads_manage_insights', 'threads_manage_replies']

const btn = (t, attr = '') => `<div role="button" ${attr}>${t}</div>`
const input = (id, label, extra = '') => `<label for="${id}">${label}</label><input type="text" id="${id}" ${extra}>`
const rows = (names, has = []) => '<table>' + names.map((p) => `<tr><td><span>${p}</span></td><td>${has.includes(p) ? btn('Actions') : btn('Add', `onclick="this.textContent='Actions'"`)}</td></tr>`).join('') + '</table>'
// A box that turns entered addresses into chips, kept after "Save".
const chips = (key, label, save) => `<div><div id="chips"></div>${input('r', label)}</div>${btn(save, `onclick="localStorage.${key}=document.getElementById('chips').textContent"`)}
  <script>const c=document.getElementById('chips');c.textContent=localStorage.${key}||'';document.getElementById('r').addEventListener('keydown',e=>{if(e.key==='Enter'){c.textContent+=' '+e.target.value;e.target.value=''}})</script>`
const secretBox = (label, value) => `<div>${'<div>'.repeat(10)}${input('x', label, 'value="••••••••" disabled')}${'</div>'.repeat(10)}${btn('Show', `onclick="document.getElementById('x').value='${value}'"`)}</div>`

const pages = {
  '/apps': () => `<p id="n"></p>${btn('Create App', `onclick="localStorage.created=1; location.href='/apps/creation/'"`)}<div id="l"></div><script>
    const mine = JSON.parse(localStorage.apps || '[]')
    document.getElementById('n').textContent = 'All Apps (' + mine.length + ')'
    document.getElementById('l').innerHTML = mine.map((name, i) => '<a href="/apps/' + (i + 1) + '/dashboard/"><div role="heading">' + name + '</div></a>').join('')
  </script>`,
  '/apps/creation': () => `<div id="s"></div><script>
    const s=document.getElementById('s'), on = new Set()
    const next=(off,to)=>'<div role="button" id="n" aria-disabled="'+off+'" onclick="if(this.getAttribute(\\'aria-disabled\\')!==\\'true\\')'+to+'()">Next</div>'
    window.s1=()=>s.innerHTML='<label for="a">App name</label><input id="a">'+next(false,'s2')
    window.s2=()=>s.innerHTML='<h2>Add use cases</h2><input type="radio" id="r" onclick="cards()"><label for="r">Content management (5)</label><div id="c"></div><p id="count"></p>'+next(true,'s3')
    window.cards=()=>document.getElementById('c').innerHTML=['Access the Threads API','Manage everything on your Page'].map((t,i)=>'<span id="t'+i+'">'+t+'</span><div role="button" aria-labelledby="t'+i+'" onclick="tick('+i+')">card '+t+'</div>').join('')
    window.tick=(i)=>{on.has(i)?on.delete(i):on.add(i); document.getElementById('count').textContent=on.size?on.size+' use cases added':''; document.getElementById('n').setAttribute('aria-disabled', String(!on.size))}
    window.s3=()=>{localStorage.cases=[...on].sort().join(); s.innerHTML='<h2>Publishing requirements</h2>'+next(false,'s4')}
    window.s4=()=>s.innerHTML='<p>By proceeding, you agree</p><a href="/apps/1/dashboard">Create app</a>'
    s1()
  </script>`,
  '/apps/1/dashboard': () => '<a href="/apps/1/use_cases/customize/?use_case_enum=PAGES_API"><span>Customize the Manage everything on your Page use case</span></a>',
  '/apps/1/use_cases': () => `${btn('Add use cases', 'onclick="open_()"')}<div id="list"></div><div id="d"></div><script>
    const list=()=>document.getElementById('list').innerHTML = localStorage.threads ? '<div><span>Access the Threads API</span></div>' : ''
    list()
    window.open_=()=>document.getElementById('d').innerHTML='<div role="dialog"><h2>Add more use cases</h2><span id="t">Access the Threads API</span><div role="button" aria-labelledby="t" onclick="document.getElementById(\\'s\\').setAttribute(\\'aria-disabled\\',\\'false\\')">card</div><div role="button" id="s" aria-disabled="true" onclick="localStorage.threads=1; document.getElementById(\\'d\\').innerHTML=\\'\\'; list()">Save</div></div>'
  </script>`,
  '/apps/1/use_cases/customize': (q) => (q.use_case_enum === 'THREADS_API' ? rows(['threads_basic', ...threadsPerms], ['threads_basic']) : rows(pagePerms)),
  '/apps/1/business-login/settings': () => chips('fbcb', 'Valid OAuth Redirect URIs', 'Save Changes'),
  '/apps/1/use_cases/customize/settings': () => `<div>${input('i', 'Threads app ID', 'value="1176000000000001" readonly')}</div>${secretBox('Threads app secret', TH_SECRET)}${chips('thcb', 'Redirect Callback URLs', 'Save')}`,
  '/apps/1/roles/roles': () => `${btn('Add People', 'onclick="open_()"')}<div id="list"></div><div id="d"></div><script>
    const list=()=>document.getElementById('list').innerHTML = localStorage.tester ? '<div><span>Threads Tester</span></div>' : ''
    list()
    window.open_=()=>document.getElementById('d').innerHTML='<div role="dialog"><h2>Add people to your app</h2><input type="radio" id="tt" aria-labelledby="ttl" onclick="name_()"><span id="ttl">Threads Tester</span><div id="nm"></div><div role="button" id="add" aria-disabled="true" onclick="if(this.getAttribute(\\'aria-disabled\\')===\\'false\\'){localStorage.tester=1; document.getElementById(\\'d\\').innerHTML=\\'\\'; list()}">Add</div></div>'
    window.name_=()=>document.getElementById('nm').innerHTML='<input type="text" id="u" oninput="document.getElementById(\\'add\\').setAttribute(\\'aria-disabled\\',\\'false\\')">'
  </script>`,
  '/apps/1/settings/basic': () => `<div>${input('i', 'App ID', 'value="123456" disabled')}</div>${secretBox('App secret', FB_SECRET)}<div>${input('p', 'Privacy policy URL', 'value="https://nanybot.com/privacy"')}</div>`
}

;(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(out + '/profile-'), {
    executablePath: exe, headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  await ctx.route('https://developers.facebook.com/**', (r) => {
    const url = new URL(r.request().url())
    const page = pages[url.pathname.replace(/\/$/, '')]
    r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><body style="min-height:900px">' + (page ? page(Object.fromEntries(url.searchParams)) : 'x') })
  })
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const page = await ctx.newPage()
  await page.goto('https://developers.facebook.com/blank')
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
  const expect = async (name, text, timeout = 90000) => {
    try { await panel.getByText(text).first().waitFor({ timeout }); check(true, name) }
    catch { check(false, name, (await panel.innerText('body')).replace(/\n+/g, ' | ') + ' @ ' + page.url()) }
  }
  const stored = (key) => page.evaluate((k) => localStorage.getItem(k), key)
  const saved = (id) => panel.evaluate(async (k) => { const v = (await chrome.storage.local.get(k))[k]; return v && JSON.parse(atob(v.data)) }, `keys:${id}`)

  const order = await panel.locator('main button').allInnerTexts()
  check(order[2]?.startsWith('Threads'), 'Threads is third on the first screen', order.slice(0, 3).join(' / '))
  await panel.getByRole('button', { name: /^Threads/ }).click()
  await expect('Threads first: asks to connect Facebook', 'Connect Facebook first', 10000)

  // A new user: one Facebook run, both pairs of keys.
  await page.goto('https://developers.facebook.com/apps/')
  await panel.getByRole('button', { name: 'Connect Facebook' }).click()
  await panel.getByLabel("I accept Meta's terms, create the app for me").check()
  await expect('guide reaches the tester invitation', 'Your Threads username', 150000)
  check((await stored('cases')) === '0,1', 'both use cases ticked at creation', await stored('cases'))
  await page.locator('#u').fill('someone')
  await expect('invitation sent: asks to accept it', 'Your turn: accept the invitation')
  await panel.getByRole('button', { name: 'I accepted the invitation' }).click()
  await expect('ends on the Facebook final screen', 'Facebook is done', 90000)
  const fb = await saved('facebook')
  const th = await saved('threads')
  check(fb?.secret === FB_SECRET && fb?.appId === '123456', 'Facebook keys saved', JSON.stringify(fb))
  check(th?.secret === TH_SECRET && th?.appId === '1176000000000001', 'Threads keys saved separately', JSON.stringify(th))
  check((await panel.innerText('body')).includes('Threads connected too'), 'final screen says Threads is connected')
  check((await stored('thcb')).includes('/integrations/social/threads'), 'Threads address saved')

  // The Threads tile shows its own keys.
  await panel.getByRole('button', { name: 'All platforms' }).click()
  check((await panel.getByRole('button', { name: /^Threads/ }).innerText()).includes('Keys saved'), 'Threads tile is ticked')

  // Facebook done without Threads: the tile adds it to the same app.
  await page.goto('https://developers.facebook.com/blank')
  await panel.evaluate(() => chrome.storage.local.remove('keys:threads'))
  await panel.evaluate(() => chrome.storage.local.set({ 'keys:facebook': { savedAt: Date.now(), data: btoa(JSON.stringify({ appId: '1', secret: 'a'.repeat(32) })) } }))
  await page.evaluate((s) => { localStorage.clear(); sessionStorage.clear() })
  await page.goto('https://developers.facebook.com/apps/1/use_cases/?nany=threads')
  await panel.reload()
  await panel.getByRole('button', { name: /^Threads/ }).click()
  await expect('Threads alone: adds the use case and reaches the tester', 'Your Threads username', 90000)
  await page.locator('#u').fill('someone')
  await expect('asks to accept', 'Your turn: accept the invitation')
  await panel.getByRole('button', { name: 'I accepted the invitation' }).click()
  await expect('Threads alone: finishes', 'Threads is done', 60000)

  // No Threads account: unticked, nothing of Threads is touched.
  await page.goto('https://developers.facebook.com/blank')
  await panel.evaluate(() => chrome.storage.local.clear())
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.apps = JSON.stringify(['Nany Social auto publishing']) })
  await panel.reload()
  await panel.getByRole('button', { name: /Facebook/ }).click()
  await panel.getByLabel(/Also set up Threads/).uncheck()
  await page.goto('https://developers.facebook.com/apps/')
  await expect('existing app: offered instead of a new one', 'Use the app you already have', 10000)
  await expect('unticked: Facebook finishes', 'Facebook is done', 120000)
  check(!(await stored('created')) && !(await stored('threads')) && !(await stored('thcb')) && !(await saved('threads')), 'no new app, Threads untouched')

  // Several apps of ours: the user picks, or asks for a new one.
  await page.goto('https://developers.facebook.com/blank')
  await panel.evaluate(() => chrome.storage.local.clear())
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.apps = JSON.stringify(['Nany Social auto publishing', 'Nany Social auto publishing']) })
  await panel.reload()
  await panel.getByRole('button', { name: /Facebook/ }).click()
  await page.goto('https://developers.facebook.com/apps/')
  await expect('several apps: asks which one', 'choose your app', 10000)
  await page.waitForTimeout(5000)
  check(!(await stored('created')) && page.url().endsWith('/apps/'), 'nothing is picked or created by itself')
  await panel.getByRole('button', { name: 'Make a new app instead' }).click()
  await page.waitForURL('**/apps/creation/', { timeout: 20000 }).catch(() => {})
  check(page.url().includes('/creation'), 'new app on request', page.url())

  console.log('errors:', errors, 'failed:', failed, 'screenshots:', out)
  if (failed || errors.length) process.exitCode = 1
  await ctx.close()
})().catch((e) => { console.error(e.message); process.exit(1) })
