// Walks the X guide on stand-in console pages built from the real ones: developer account, new app,
// sign-in settings, the one-time secret pop-up, and a returning app that needs a new secret.
const { chromium } = require('playwright-core')
const fs = require('fs')
const { extension: ext, chromium: exe, out } = require('./env.cjs')

const NAME = 'Nany Social auto publishing app'
const CALLBACK = 'https://social.nanybot.com/integrations/social/x'
const CLIENT = 'Q2xpZW50SWRfc3RhbmRfaW46MTpjaQ'
const SECRET = 'first_Secret-abcdefghijklmnopqrstuvwxyz0123456789'

// The stand-in keeps its own state in the page's storage.
const script = `
  const S = sessionStorage
  const $ = (id) => document.getElementById(id)
  const go = (to) => (location.href = to)
  const pop = (html) => ($('pop').innerHTML = '<div role="dialog">' + html + '</div>')
  const shut = () => ($('pop').innerHTML = '')
  const secretPop = (id, secret) =>
    pop('<h2>Did you save your OAuth 2.0 Client Secret?</h2>' + (id ? '<p>Client ID</p><p>' + id + '</p>' : '') + '<p>Client Secret</p><p>' + secret + '</p><button onclick="shut()">Close</button>')
`
const nav = '<nav><a href="/accounts/1">Dashboard</a> <a href="/accounts/1/apps">Apps</a></nav>'
const choice = (title, on) => `<button type="button" aria-pressed="${on}" onclick="pick(this)"><div>${title}</div><div>description</div></button>`

const pages = {
  '/accounts/1': () => `<div id="body"></div><script>
    if (S.dev) $('body').innerHTML = '${nav}<h1>Hello</h1>'
    else $('body').innerHTML = '<h1>Build with the X API</h1><button onclick="plan()">Start Building</button>'
    window.plan = () => pop('<h2>Start a plan</h2><label for="d">Description</label><input type="text" id="d" oninput="ready()"><select id="u" onchange="ready()"><option value="">Select a use case</option><option value="Making a bot">Making a bot</option></select><button id="s" disabled onclick="S.dev = 1; S.plan = $(\\'d\\').value + \\'|\\' + $(\\'u\\').value; go(\\'/accounts/1\\')">Start plan</button>')
    window.ready = () => ($('s').disabled = !($('d').value && $('u').value))
  </script>`,
  '/accounts/1/apps': (q) => `${nav}<p>An app is a set of keys.</p><button onclick="create()">Create app</button><div id="rows"></div><script>
    const rows = () => ($('rows').innerHTML = S.app ? '<a href="/accounts/1/apps/9"><div>' + S.app + '</div><div>This app was created to use the X API.</div></a>' : '')
    rows()
    window.create = () => pop('<h2>Create app</h2><label for="app-name">App name</label><input id="app-name"><p id="err"></p><button onclick="made()">Create</button>')
    window.made = () => {
      const name = $('app-name').value
      if (${q.taken ? 'true' : 'false'} && name === '${NAME}') return ($('err').textContent = 'This name is already taken')
      S.app = name
      pop('<h2>App created successfully</h2><p>Consumer Key</p><p>consumerKeyNotNeeded1234567</p><button onclick="shut(); rows()">Close</button>')
      window.rows = rows
    }
  </script>`,
  '/accounts/1/apps/9': (q) => `${nav}<main><h1>${q.other ? 'My other app' : NAME}</h1><button onclick="go('/accounts/1/apps/settings?appId=9${q.other ? '&other=1' : ''}')">Settings</button>
    <p>Keys &amp; Tokens</p><span>Bearer Token</span> <button onclick="S.bearer = 1">Rotate</button><div id="oauth"></div></main><script>
    if (S.setup && !${q.other ? 'true' : 'false'}) $('oauth').innerHTML = '<div><span>Client ID</span><span>${CLIENT}</span></div><div><span>Client Secret</span><span>••••••••abc123</span><button>Rotate</button></div>'
    else $('oauth').innerHTML = '<span>User authentication settings</span><button onclick="S.setupPressed = 1; go(\\'/accounts/1/apps/settings?appId=9\\')">Set up</button>'
  </script>`,
  '/accounts/1/apps/settings': (q) => `${nav}<main>
    ${choice('Read', true)}${choice('Read and write', false)}${choice('Native app', true)}${choice('Web app, automated app or bot', false)}
    <div id="urls"><input id="callback-url-0" value="${q.cb || ''}"></div><button onclick="more()">Add another</button>
    <label for="website-url">Website URL</label><input id="website-url"><button onclick="save()">Save changes</button></main><script>
    const saved = JSON.parse(S.setup || 'null')
    const press = (name) => [...document.querySelectorAll('[aria-pressed]')].find((b) => b.firstChild.textContent === name)
    window.pick = (b) => {
      const group = b.firstChild.textContent.startsWith('Read') ? 'Read' : ''
      document.querySelectorAll('[aria-pressed]').forEach((o) => { if (o.firstChild.textContent.startsWith('Read') === !!group) o.setAttribute('aria-pressed', o === b) })
    }
    if (saved) { pick(press('Read and write')); pick(press('Web app, automated app or bot')); $('callback-url-0').value = saved.cbs[0]; $('website-url').value = saved.site }
    window.more = () => $('urls').insertAdjacentHTML('beforeend', '<input id="callback-url-' + $('urls').children.length + '">')
    window.save = () => {
      const first = !S.setup
      S.setup = JSON.stringify({ cbs: [...$('urls').children].map((i) => i.value), site: $('website-url').value, pressed: [...document.querySelectorAll('[aria-pressed=true]')].map((b) => b.firstChild.textContent) })
      if (first) secretPop('${CLIENT}', '${SECRET}')
    }
  </script>`
}

;(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(out + '/profile-'), {
    executablePath: exe, headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  await ctx.route('https://console.x.com/**', (r) => {
    const url = new URL(r.request().url())
    const path = url.pathname.replace(/\/$/, '') || '/accounts/1'
    const q = Object.fromEntries(url.searchParams)
    const body = (pages[path] || (() => 'x'))(q)
    r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><meta charset="utf-8"><title>Developer Console</title><body style="min-height:900px"><div id="pop"></div><script>${script}</script>${body}` })
  })
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const page = await ctx.newPage()
  await page.goto('https://console.x.com/accounts/1')
  const panel = await ctx.newPage()
  const errors = []
  for (const p of [page, panel]) p.on('pageerror', (e) => errors.push(e.message))
  await panel.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs)
    const update = chrome.tabs.update.bind(chrome.tabs)
    const target = async () => (await query({})).filter((t) => t.url?.startsWith('https://console.x.com'))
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
  const stored = (key) => page.evaluate((k) => sessionStorage.getItem(k), key)

  // A first-time user: everything by itself, from "Start Building" to the saved keys.
  await panel.getByRole('button', { name: 'X', exact: true }).click()
  await expect('first visit to the end by itself', 'X is done', 90000)
  const final = await panel.locator('body').innerText()
  check(final.includes(CLIENT) && final.includes(SECRET), 'the pop-up keys are saved')
  check(final.includes('$0.015'), 'the cost is told on the final screen')
  check((await stored('plan')).endsWith('|Making a bot') && (await stored('plan')).startsWith('Nany Social publishes'), 'plan filled in', await stored('plan'))
  check((await stored('app')) === NAME, 'app made under the suggested name', await stored('app'))
  const setup = JSON.parse(await stored('setup'))
  check(setup.cbs[0] === CALLBACK && setup.site === 'https://nanybot.com', 'addresses saved', JSON.stringify(setup))
  check(setup.pressed.includes('Read and write') && setup.pressed.includes('Web app, automated app or bot'), 'posting and web app chosen')

  const restart = async (url, seed = {}) => {
    await page.goto('https://console.x.com/accounts/1/blank')
    await panel.getByRole('button', { name: 'Delete from this computer' }).click().then(() => panel.getByRole('button', { name: 'Yes, delete' }).click()).catch(() => {})
    await page.evaluate((s) => { sessionStorage.clear(); Object.assign(sessionStorage, s) }, seed)
    await panel.reload()
    await page.goto(`https://console.x.com${url}`)
    await panel.getByRole('button', { name: 'X', exact: true }).click()
  }
  const done = JSON.stringify({ cbs: [CALLBACK], site: 'https://nanybot.com' })

  // A set-up app: its secret cannot be read, nothing is rotated, the user may paste a saved one.
  await restart('/accounts/1/apps/9', { dev: '1', app: NAME, setup: done })
  await expect('set-up app: says the secret cannot be copied', 'cannot be copied now')
  await page.waitForTimeout(4000)
  check((await page.locator('[role=dialog]').count()) === 0 && !(await stored('bearer')), 'nothing rotated')
  await panel.getByLabel('Client Secret').fill(SECRET)
  await panel.getByRole('button', { name: 'Save' }).click()
  await expect('pasted secret finishes', 'X is done')

  // Someone else's app: pointed at, never changed by itself.
  await restart('/accounts/1/apps/9?other=1', { dev: '1' })
  await expect('other app: asks the user', 'click "Set up"')
  await page.waitForTimeout(4000)
  check(!(await stored('setupPressed')), 'other app is not touched')

  // The same connection under a wrong domain is replaced; an unrelated address is kept.
  await restart('/accounts/1/apps/settings?appId=9&cb=https://nanybot.com/integrations/social/x', { dev: '1' })
  await expect('wrong domain: finishes', 'X is done', 60000)
  check(JSON.parse(await stored('setup')).cbs.join() === CALLBACK, 'wrong address replaced', await stored('setup'))
  await restart('/accounts/1/apps/settings?appId=9&cb=https://example.com/mine', { dev: '1' })
  await expect('other address: finishes', 'X is done', 60000)
  check(JSON.parse(await stored('setup')).cbs.join() === `https://example.com/mine,${CALLBACK}`, 'address added beside it', await stored('setup'))

  // X refuses the suggested name.
  await restart('/accounts/1/apps?taken=1', { dev: '1' })
  await page.waitForFunction(() => /^Nany Social auto publishing \d{4}$/.test(sessionStorage.app || ''), null, { timeout: 60000 }).catch(() => {})
  check(/^Nany Social auto publishing \d{4}$/.test((await stored('app')) || ''), 'taken name: a numbered one is used', await stored('app'))

  console.log('errors:', errors, 'failed:', failed, 'screenshots:', out)
  if (failed || errors.length) process.exitCode = 1
  await ctx.close()
})().catch((e) => { console.error(e.message); process.exit(1) })
