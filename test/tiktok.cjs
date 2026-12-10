// Walks the TikTok guide on stand-in pages built from the structure of the real developer portal (2026-12-10).
const { chromium } = require('playwright-core')
const fs = require('fs')
const { extension: ext, chromium: exe, out } = require('./env.cjs')

const CALLBACK = 'https://social.nanybot.com/integrations/social/tiktok'
const SCOPES = ['user.info.basic', 'user.info.profile', 'user.info.stats', 'video.list', 'video.publish', 'video.upload']
const PROD = { key: 'awprodkey123456789', secret: 'PRODsecret0123456789abcdefABCDEF' }
const BOX = { key: 'sbawboxkeyabcdefgh', secret: 'SandSecret0123456789abcdefABCDEF' }

// Present on every page of the real site: a chat window that calls itself a dialog, and a footer naming the products.
const around = `<div role="dialog" aria-label="Chat support window"><h4>AI Assistant</h4><button aria-label="Close">x</button></div>
  <footer><a>Products</a><a>Login Kit</a><a>Content Posting API</a></footer>`

const credentials = (c) => ['Client key', 'Client secret'].map((name, i) => `<div><div><span>${name}</span></div><div><span>•••••••••••••••••</span></div>
  <div><div onclick="const v = this.parentElement.previousElementSibling.firstElementChild; v.textContent = v.textContent.startsWith('•') ? '${i ? c.secret : c.key}' : '•••••••••••••••••'">eye</div></div></div>`).join('')

const login = `<h1>Log in</h1><label for="e">Email address</label><input id="e" type="email"><label for="p">Password</label><input id="p" type="password"><button>Log in</button>`
const signup = `<h1>Verify your email</h1><label for="e">Email address</label><input id="e" type="email"><p>By continuing, you agree to the terms</p><button onclick="sessionStorage.sent = 1">Send code</button>`

const list = `<h1>Manage apps</h1><button onclick="owner()">Connect an app</button><div id="apps"></div>
  <script>
    apps.innerHTML = sessionStorage.app ? '<table data-testid="apps-table"><tr><th>App name</th></tr><tr onclick="location.href=\\'/app/1\\'"><td><span>' + sessionStorage.app + '</span></td></tr></table>' : '<p>You do not have any apps yet. Connect an app to get started.</p>'
    let pop
    function owner() {
      pop = document.createElement('div'); pop.className = 'semi-tt4d-modal-content'; pop.setAttribute('role', 'dialog')
      pop.innerHTML = '<h5>Create app</h5><div>Ownership</div><label><input type="radio" name="o" onchange="ok.disabled = false"><span>Individual</span></label><label><input type="radio" name="o"><span>Organization</span><div>Create your first organization to manage your apps.</div></label><button>Cancel</button><button id="ok" aria-label="confirm" disabled onclick="second()">Confirm</button>'
      document.body.append(pop)
    }
    function second() {
      pop.innerHTML = '<h5>Create app</h5><label for="appName">App name</label><input id="appName" placeholder="Enter name" oninput="make.disabled = !this.value"><label><input type="radio" checked>Other</label><button>Back</button><button id="make" disabled onclick="sessionStorage.app = appName.value; location.reload()">Create app</button>'
    }
  </script>`

const switcher = (sandbox) => `<div role="group"><button role="radio" aria-checked="${!sandbox}" onclick="location.href='/app/1/pending'">Production</button><button role="radio" aria-checked="${sandbox}" onclick="location.href='/app/1/sandbox'">Sandbox</button></div>`

const production = switcher(false) + `<h2>Credentials</h2>${credentials(PROD)}<button>Submit for review</button>`

const noSandbox = switcher(true) + `<h3>Welcome to Sandbox mode</h3><button onclick="ask()">Create Sandbox</button>
  <script>function ask() { document.body.insertAdjacentHTML('beforeend', '<div class="TUXModal" role="dialog"><div>Create a Sandbox</div><label>Sandbox name *</label><input placeholder="Enter name" oninput="ok.disabled = !this.value"><label><input type="checkbox">Clone from Production or an existing Sandbox</label><button>Cancel</button><button id="ok" disabled onclick="sessionStorage.sandbox = this.parentElement.querySelector(\\'input\\').value; location.href=\\'/app/1/sandbox/2\\'">Confirm</button></div>') }</script>`

const field = (id, label, tag = 'input') => `<div><label for="${id}"><span>${label} <span>*</span></span></label><span>About this</span><${tag} id="${id}"></${tag}></div>`

const sandbox = switcher(true) + `<button id="applyB" onclick="sessionStorage.applied = 1; dirty.textContent = ''">Apply changes</button><div id="dirty"></div>
  <span id="app-details">App details</span><h4>Credentials</h4>${credentials(BOX)}
  <div><span>App icon *</span><div class="ant-upload"><span><input data-testid="app-icon-upload" type="file" accept="image/png" style="display:none"><div id="preview">+</div></span></div></div>
  <div><label for="name">App name *</label><input id="name" value="Nany Social auto publishing app"></div>
  <div><div id="r1_label"><span>Category <span>*</span></span></div><button id="r1_button" aria-haspopup="listbox" onclick="options.style.display = 'block'" style="width:200px;height:30px"></button>
    <ul id="options" role="listbox" style="display:none">${['Books', 'Social Networking', 'Others'].map((c) => `<li role="option" onclick="r1_button.textContent = '${c}'; options.style.display = 'none'">${c}</li>`).join('')}</ul></div>
  ${field('desc', 'Description', 'textarea')}${field('tos', 'Terms of Service URL')}${field('privacy', 'Privacy Policy URL')}
  <label>Platforms *</label><div id="platform-configuration"><input type="checkbox" id="web" onchange="web_()"><label for="web">Web</label><input type="checkbox" id="desk"><label for="desk">Desktop</label></div><div id="site"></div>
  <div><span id="products">Products</span><div id="added"></div><button onclick="productsPop()">Add products</button></div>
  <div><div><span id="scopes">Scopes</span></div><fieldset><button onclick="scopesPop()">Add scopes</button><div id="have"></div></fieldset></div>
  <div><h3>Target Users</h3><p>Try out your Sandbox with an authorized target account</p><button data-testid="add-target-user" onclick="sessionStorage.account = 1">Add account</button></div>
  <script>
    const changed = () => { dirty.textContent = 'This form has unsaved changes' }
    document.addEventListener('input', changed)
    const mine = []
    const showScopes = () => { have.innerHTML = mine.map((s) => '<div><img alt="' + s + '" width="16" height="16"><span>' + s + '</span></div>').join('') }
    const uri = () => web.checked ? '<div id="loginKitConfig.redirectUris.0.value"><input onchange="sessionStorage.redirect = this.value"></div><button>Add a URI</button>' : '<span>Turn on Configure for Web to add your redirect URIs</span>'
    function web_() {
      site.innerHTML = web.checked ? '<div><label for="url">Web/Desktop URL *</label><input id="url"></div>' : ''
      const login = document.getElementById('login'); if (login) login.querySelector('.uris').innerHTML = uri()
      changed()
    }
    function modal(html) { const d = document.createElement('div'); d.className = 'TUXModal'; d.setAttribute('role', 'dialog'); d.innerHTML = html; document.body.append(d); return d }
    function productsPop() {
      const names = ['Login Kit', 'Share Kit', 'Content Posting API']
      const d = modal('<div>Add products</div>' + names.map((p) => '<div data-testid="add-product-modal-card-item"><div><span>' + p + '</span></div><p>About</p>' + (p === 'Content Posting API' ? '<p>Requires Login Kit</p>' : '') + '<div><button ' + (p === 'Content Posting API' ? 'disabled' : '') + '><div>Add</div></button></div></div>').join('') + '<button class="done"><div>Done</div></button>')
      d.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return
        if (b.classList.contains('done')) return d.remove()
        const card = b.closest('[data-testid]'), name = card.querySelector('span').textContent
        sessionStorage.products = (sessionStorage.products || '') + name + ';'
        b.disabled = true; b.innerHTML = '<div>Added</div>'
        changed()
        if (name === 'Login Kit') {
          added.insertAdjacentHTML('beforeend', '<div id="login"><span>Login Kit</span><label>Redirect URI</label><div class="uris">' + uri() + '</div></div>')
          mine.push('user.info.basic'); d.querySelectorAll('[data-testid] button')[2].disabled = false
        }
        if (name === 'Content Posting API') {
          added.insertAdjacentHTML('beforeend', '<div id="content_posting_api"><span>Direct Post</span><div><input id="dp" type="checkbox" role="switch" data-testid="direct-post-switch" style="opacity:0"><label for="dp" style="display:inline-block;width:40px;height:20px"></label></div></div>')
          dp.onchange = () => { sessionStorage.direct = dp.checked; if (dp.checked) mine.push('video.publish'); showScopes(); changed() }
          mine.push('video.upload')
        }
        showScopes()
      })
    }
    function scopesPop() {
      // Permissions already on the app are not listed. The button sits three levels above the picture, as on the real page.
      const offered = ${JSON.stringify(SCOPES)}.concat('video.manage').filter((s) => !mine.includes(s))
      const d = modal('<button aria-label="close" style="width:16px;height:16px"></button><span>Add scopes</span><input placeholder="Search">' + offered.map((s) => '<div class="row"><div><div><img alt="' + s + '" width="16" height="16"><span>' + s + '</span></div></div><button><div>Add</div></button></div>').join(''))
      d.querySelector('[aria-label=close]').onclick = () => d.remove()
      d.querySelectorAll('.row button').forEach((b) => b.onclick = () => { b.disabled = true; mine.push(b.parentElement.querySelector('img').alt); sessionStorage.scopes = mine.join(','); showScopes(); changed() })
    }
    document.querySelector('[data-testid=app-icon-upload]').addEventListener('change', async (e) => {
      const file = e.target.files[0]
      const picture = await createImageBitmap(file)
      sessionStorage.icon = file.type + ' ' + picture.width + 'x' + picture.height
      preview.innerHTML = '<img width="40" height="40" src="' + URL.createObjectURL(file) + '">'
      e.target.value = ''
      changed()
    })
    r1_button.addEventListener('click', changed)
  </script>`

const pages = { '/portal/login': login, '/portal/signup': signup, '/portal/apps': list, '/app/1': production, '/app/1/pending': production, '/app/1/sandbox': noSandbox, '/app/1/sandbox/2': sandbox }

;(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(out + '/profile-'), {
    executablePath: exe, headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  await ctx.route('https://developers.tiktok.com/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/\/$/, '')
    r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><meta charset="utf-8"><title>TikTok for Developers</title><body style="min-height:1400px">${pages[path] || '<p>Docs</p>'}${around}` })
  })
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  const page = await ctx.newPage()
  await page.goto('https://developers.tiktok.com/portal/login')
  const panel = await ctx.newPage()
  const errors = []
  for (const p of [page, panel]) p.on('pageerror', (e) => errors.push(e.message))
  await panel.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs)
    const update = chrome.tabs.update.bind(chrome.tabs)
    const target = async () => (await query({})).filter((t) => t.url?.startsWith('https://developers.tiktok.com'))
    chrome.tabs.query = target
    chrome.tabs.update = async (props) => update((await target())[0].id, props)
  })
  await panel.goto(`chrome-extension://${new URL(sw.url()).host}/sidepanel.html`)
  let failed = 0
  const check = (ok, name, extra = '') => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, extra) }
  const body = async () => (await panel.innerText('body')).replace(/\n+/g, ' | ') + ' @ ' + page.url()
  const expect = async (name, text, timeout = 60000) => {
    try { await panel.getByText(text).first().waitFor({ timeout }); check(true, name) }
    catch { check(false, name, await body()) }
  }
  const until = async (name, fn) => {
    try { await page.waitForFunction(fn, null, { timeout: 90000 }); check(true, name) }
    catch { check(false, name, await body()) }
  }
  const stored = (key) => page.evaluate((k) => sessionStorage[k], key)

  await panel.getByRole('button', { name: 'TikTok' }).click()
  await expect('signed out: logging in is the user\'s turn', 'Your turn: log in')
  check((await panel.getByText('I accept').count()) === 0, 'no terms box: the guide accepts nothing on TikTok')
  await panel.getByRole('button', { name: 'I have no developer account: sign up' }).click()
  await expect('no account yet: signing up is the user\'s turn', 'Your turn: create your developer account')
  await page.waitForTimeout(2500)
  check(!(await stored('sent')), '"Send code" is never pressed for the user')

  // Signed in, no apps: everything up to the account is done without the user.
  await page.goto('https://developers.tiktok.com/portal/apps')
  await page.waitForURL('**/app/1/sandbox/2', { timeout: 90000 })
  check((await stored('app')) === 'Nany Social auto publishing app', 'app created from the two-part pop-up')
  check((await stored('sandbox')) === 'Nany Social', 'switched to Sandbox, named it and confirmed')

  await until('Apply changes pressed', () => sessionStorage.applied)
  const value = (id) => page.locator('#' + id).inputValue()
  check((await page.locator('#r1_button').innerText()) === 'Social Networking', 'category chosen from the list')
  check((await value('desc')).startsWith('Nany Social publishes'), 'description typed into a multi-line box')
  check((await value('tos')) === 'https://nanybot.com/terms' && (await value('privacy')) === 'https://nanybot.com/privacy', 'terms and privacy typed')
  check((await value('url')) === 'https://nanybot.com', 'Web ticked, website typed')
  check((await stored('icon')) === 'image/png 1024x1024', 'the extension uploaded its own 1024 x 1024 icon', await stored('icon'))
  check((await stored('products')) === 'Login Kit;Content Posting API;', 'only the two products added', await stored('products'))
  check((await stored('redirect')) === CALLBACK, 'redirect address entered')
  check((await stored('direct')) === 'true', 'Direct Post switched on')
  const scopes = ((await stored('scopes')) || '').split(',').sort()
  check(JSON.stringify(scopes) === JSON.stringify([...SCOPES].sort()), 'exactly the six permissions', scopes.join(','))

  await expect('then the account is the user\'s turn', 'Add your TikTok account')
  await page.waitForTimeout(3000)
  check(!(await stored('account')), '"Add account" is never pressed for the user')
  check((await panel.getByText('TikTok is done').count()) === 0, 'keys not read before the account step')
  await panel.getByRole('button', { name: 'My account is added: next' }).click()
  await expect('keys revealed with the eye and read', 'TikTok is done')
  const done = await panel.locator('body').innerText()
  check(done.includes(BOX.key) && done.includes(BOX.secret), 'the Sandbox keys are the ones saved')
  check(!done.includes(PROD.key), 'Production keys were never read')
  check(done.includes('Before your first post'), 'says posts are private')

  console.log('errors:', errors, 'failed:', failed, 'screenshots:', out)
  if (failed || errors.length) process.exitCode = 1
  await ctx.close()
})().catch((e) => { console.error(e.message); process.exit(1) })
