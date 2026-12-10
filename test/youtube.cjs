// Walks the YouTube guide on stand-in Google Cloud pages: new project, sign-in
// screen set-up, publishing, the OAuth client and the secret pop-up.
const { chromium } = require('playwright-core')
const fs = require('fs')
const { extension: ext, chromium: exe, out } = require('./env.cjs')

const NAME = 'Nany Social auto publishing'
const SECRET = 'GOCSP' + 'X-abcdefghijklmnopqrstuvwxyz12'
const CLIENT = '111111111111-abcdefghijklmnop.apps.google' + 'usercontent.com'
const btn = (t, extra = '') => `<button ${extra}>${t}</button>`
const input = (id, label, extra = '') => `<label for="${id}">${label}</label><input id="${id}" ${extra}>`
const nav = '<nav>Overview Branding Audience Clients</nav>'
const go = (to) => `onclick="location.href='${to}'"`

const pages = {
  '/welcome': () => '<p>Welcome</p>',
  '/projectcreate': () => '<p>Project ID: p1. It cannot be changed later.</p>' + input('n', 'Project name', 'value="My Project 30022"') + btn('Create', go('/home/dashboard?project=old')),
  // Google keeps showing the previous project after Create.
  '/home/dashboard': () => '<p>Dashboard</p>',
  '/apis/library/youtube.googleapis.com': () => '<h1>YouTube Data API v3</h1>' + btn('Enable', go('/apis/api/youtube.googleapis.com/metrics?project=p1')),
  '/apis/api/youtube.googleapis.com/metrics': () => '<h1>API Enabled</h1>',
  '/auth/overview': (q) => nav + (q.done ? '<p>Overview</p>' : btn('Get started', go('/auth/overview/create?project=p1'))),
  '/auth/overview/create': () => nav + `<div id="s"></div><script>
    const s = document.getElementById('s')
    const next = (off, to) => '<button id="x" aria-disabled="' + off + '" onclick="if (this.getAttribute(\\'aria-disabled\\') !== \\'true\\') ' + to + '()">Next</button>'
    const on = () => document.getElementById('x').setAttribute('aria-disabled', 'false')
    window.s1 = () => s.innerHTML = '<label for="a">App name</label><input id="a"><cfc-select id="sel" onclick="this.textContent = \\'someone@example.com\\'" style="display:block">User support email</cfc-select>' + next(false, 's2')
    window.s2 = () => s.innerHTML = '<input type="radio" id="e" onclick="on()"><label for="e">External</label>' + next(true, 's3')
    window.s3 = () => s.innerHTML = '<span id="chips"></span><label for="c">Email addresses</label><input id="c" onkeydown="if (event.key === \\'Enter\\') chips.textContent = this.value">' + next(false, 's4')
    window.s4 = () => s.innerHTML = '<input type="checkbox" id="g"><label for="g">I agree to the Google API Services: User Data Policy</label><button onclick="sessionStorage.agreed = document.getElementById(\\'g\\').checked ? 1 : 0; location.href = \\'/auth/overview?project=p1&done=1\\'">Create</button>'
    s1()
  </script>`,
  '/auth/branding': () => nav + `${input('a', 'App name', 'value="Nany Social"')}${input('h', 'Application home page')}
    ${input('p', 'Application privacy policy link')}<div id="d"></div>${btn('Add domain', `onclick="d.innerHTML='<label for=d1>Authorized domain 1</label><input id=d1>'"`)}
    ${btn('Save', 'onclick="sessionStorage.saved = JSON.stringify({h: h.value, p: p.value, d: document.getElementById(\'d1\')?.value})"')}`,
  '/auth/audience': () => nav + `<div id="st"><p>Publishing status Testing</p><button onclick="pub()">Publish app</button></div><script>
    window.pub = () => st.innerHTML = '<p>Push to production?</p><button onclick="fin()">Confirm</button>'
    window.fin = () => st.innerHTML = '<p>Publishing status In production</p><button>Back to testing</button>'
  </script>`,
  '/auth/clients/create': () => nav + `<cfc-select id="t" style="display:block" onclick="opts.innerHTML='<span role=option onclick=pick()>Web application</span>'">Application type</cfc-select><div id="opts"></div><div id="f"></div>
    <script>window.pick = () => { opts.innerHTML = ''; t.textContent = ''; f.innerHTML =
      '<h3>Authorized JavaScript origins</h3><button id="o" onclick="sessionStorage.origins = 1">Add URI</button>' +
      '<h3>Authorized redirect URIs</h3><button id="r" onclick="u.innerHTML = \\'<label for=u1>URIs 1</label><input id=u1>\\'">Add URI</button><div id="u"></div>' +
      '<button onclick="sessionStorage.createdWith = document.getElementById(\\'u1\\').value; location.href = \\'/auth/clients?project=p1\\'">Create</button>' }</script>`,
  // A key's own page, as seen on the real site: the new secret is only in the label of its Copy button.
  [`/auth/clients/${CLIENT}`]: (q) => nav + `<p>Client ID ${CLIENT}</p><p>Client secret ****abcd</p><div id="new"></div>
    <button ${q.full ? 'disabled' : ''} onclick="this.disabled = true; document.getElementById('new').innerHTML = '<p>Client secret ****</p><button aria-label=\\'Copy to clipboard: ${SECRET}\\'>c</button>'">Add secret</button>`,
  '/auth/clients': (q) => nav + `<ul><li>${'111111111111-zzzzzzzzzzzz.apps.google' + 'usercontent.com'}</li></ul>
    <div role="dialog"><h2>OAuth client created</h2><p>Client ID ${CLIENT}</p><p>Client secret ${q.odd ? '••••••••' : SECRET}</p><button>OK</button></div>`
}

;(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(out + '/profile-'), {
    executablePath: exe, headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  await ctx.route('https://console.cloud.google.com/**', (r) => {
    const url = new URL(r.request().url())
    const path = url.pathname.replace(/\/$/, '') || '/welcome'
    const q = Object.fromEntries(url.searchParams)
    const body = (pages[path] || (() => 'x'))(q)
    const full = `${path.split('/').pop()} – ${q.project ? (q.project === 'old' ? 'Old project' : 'Nany Social auto pu…') + ' – ' : ''}Google Cloud console`
    r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><meta charset="utf-8"><title>${full}</title><body style="min-height:1200px">${body}` })
  })
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const page = await ctx.newPage()
  await page.goto('https://console.cloud.google.com/welcome')
  const panel = await ctx.newPage()
  const errors = []
  for (const p of [page, panel]) p.on('pageerror', (e) => errors.push(e.message))
  await panel.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs)
    const update = chrome.tabs.update.bind(chrome.tabs)
    const target = async () => (await query({})).filter((t) => t.url?.startsWith('https://console.cloud.google.com'))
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

  const visits = []
  page.on('framenavigated', (f) => f === page.mainFrame() && visits.push(f.url()))
  await panel.getByRole('button', { name: 'YouTube' }).click()
  check(await panel.getByLabel("I accept Google's terms, agree for me").isChecked(), 'terms box is ticked by default')
  await panel.getByLabel("I accept Google's terms, agree for me").uncheck()
  await expect('no project yet: offers to create one, with Stop', 'Stop')
  await page.waitForURL('**/projectcreate**', { timeout: 20000 })
  await expect('project name page: guide asks the user to check and click Create', 'Check the name, then click "Create".')
  check((await page.locator('#n').inputValue()) === NAME, 'project name filled in', await page.locator('#n').inputValue())
  await page.waitForTimeout(2500)
  check(page.url().includes('projectcreate') && (await panel.getByRole('button', { name: 'Stop' }).count()) === 1, 'time to stop before Create')
  await page.waitForURL('**/home/dashboard**', { timeout: 20000 })
  check(true, 'suggested name kept: guide clicks Create')

  await expect('guide turns YouTube on and starts the sign-in screen', 'User support email')
  check(visits.filter((u) => u.includes('projectcreate')).length === 1, 'no second project created after Google shows the old project', visits.join(' '))
  check(visits.some((u) => u.includes('home/dashboard?project=p1')), 'switched to the new project')
  check(page.url().includes('overview/create'), 'API enabled, wizard reached', page.url())
  check((await page.locator('#a').inputValue()) === 'Nany Social', 'app name typed')
  await expect('asks for the support email before Next', 'choose your email address')
  await page.waitForTimeout(3500)
  check((await page.locator('#a').count()) === 1, 'Next is not clicked while the support email is empty')
  await page.locator('#sel').click()
  await expect('after the email is chosen, guide goes on and asks for the contact email', 'Your contact email')
  await page.waitForTimeout(3500)
  check((await page.locator('#c').count()) === 1, 'Next is not clicked while the contact email is empty')
  check(await page.locator('#e').count() === 0, 'External was chosen on the way')
  await page.locator('#c').fill('someone@example.com')
  await page.locator('#c').press('Enter')
  await expect('policy: waits for the user\'s tick', 'I agree to the Google API Services')
  await page.waitForTimeout(4000)
  check(page.url().includes('overview/create'), 'policy not ticked without the terms box')
  await panel.getByLabel("I accept Google's terms, agree for me").check()
  await page.waitForURL('**/auth/branding**', { timeout: 60000 })
  check(await page.evaluate(() => sessionStorage.agreed === '1'), 'policy ticked and Create clicked once terms were accepted')
  await page.waitForURL('**/auth/audience**', { timeout: 60000 })
  const saved = JSON.parse(await page.evaluate(() => sessionStorage.saved))
  check(saved.h === 'https://nanybot.com' && saved.p === 'https://nanybot.com/privacy' && saved.d === 'nanybot.com', 'branding filled and saved', JSON.stringify(saved))
  await page.waitForURL('**/auth/clients/create**', { timeout: 60000 })
  await page.waitForURL('**/auth/clients?**', { timeout: 60000 }).catch(async () => {
    console.log('STUCK:', (await panel.innerText('body')).replace(/\n+/g, ' | '), '@', page.url(), await page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ')))
  })
  check((await page.evaluate(() => sessionStorage.createdWith)) === 'https://social.nanybot.com/integrations/social/youtube', 'callback address entered')
  check(!(await page.evaluate(() => sessionStorage.origins)), 'JavaScript origins left alone')
  await expect('keys read from the pop-up', 'YouTube is done')
  const copies = await panel.locator('body').innerText()
  check(copies.includes('Client ID') && copies.includes('Client Secret'), 'final screen uses Client ID / Client Secret')
  check(copies.includes(CLIENT) && copies.includes(SECRET), 'both values shown')

  // The pop-up shows the ID but the secret cannot be read: the user pastes it.
  // Leave the page showing the old keys first, or the guide would read them again.
  await page.goto('https://console.cloud.google.com/welcome')
  await panel.getByRole('button', { name: 'Delete from this computer' }).click()
  await panel.getByRole('button', { name: 'Yes, delete' }).click()
  await panel.getByRole('button', { name: 'YouTube' }).click()
  await page.goto('https://console.cloud.google.com/auth/clients?project=p1&odd=1')
  await expect('secret unreadable: asks to copy it', 'Copy the Client secret from the pop-up')
  await panel.getByLabel('Client Secret').fill(CLIENT)
  await panel.getByRole('button', { name: 'Save' }).click()
  await expect('pasting the ID as the secret is refused', 'That is not the Client Secret')
  await panel.getByLabel('Client Secret').fill(SECRET)
  await panel.getByRole('button', { name: 'Save' }).click()
  await expect('pasted secret finishes', 'YouTube is done')

  const again = async (query) => {
    await page.goto('https://console.cloud.google.com/welcome')
    await panel.getByRole('button', { name: 'Delete from this computer' }).click()
    await panel.getByRole('button', { name: 'Yes, delete' }).click()
    await panel.getByRole('button', { name: 'YouTube' }).click()
    await page.goto(`https://console.cloud.google.com/auth/clients/${CLIENT}?project=p1${query}`)
  }
  await again('')
  await expect('existing key: adds a secret and reads it from the Copy button', 'YouTube is done')
  const final = await panel.locator('body').innerText()
  check(final.includes(CLIENT) && final.includes(SECRET), 'both values shown from the key page')
  await again('&full=1')
  await expect('two secrets already: says how to make room', 'Google allows two secrets')

  console.log('errors:', errors, 'failed:', failed, 'screenshots:', out)
  if (failed || errors.length) process.exitCode = 1
  await ctx.close()
})().catch((e) => { console.error(e.message); process.exit(1) })
