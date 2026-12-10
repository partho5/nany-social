// TikTok steps (personal profile): from signing up as a developer to the Client key and Client secret of an app's Sandbox.
// Selectors come from the real portal (2026-12-10): see docs/tiktok-flow.md for what was seen and what was not.
import { callbackUrl, config, homeUrl, suggestedAppName } from '@/lib/config'
import { all, button, buttons, enabled, labelsOf, nearby, norm, pageHas, visible } from './dom'
import { advance, click, waiting, wizard } from './helpers'
import { LOGO } from './logo'
import type { PageContext, PlatformGuide, Step } from './types'

const ORIGIN = 'https://developers.tiktok.com'
const APPS = `${ORIGIN}/portal/apps`
const SIGNUP = `${ORIGIN}/portal/signup`
const CALLBACK_URL = callbackUrl('tiktok')
const APP_NAME = suggestedAppName(50)
// TikTok allows 120 characters.
const DESCRIPTION = `${config.appName} publishes my own videos to my TikTok account.`
const CATEGORY = 'Social Networking'
/** Content Posting API can only be added after Login Kit. */
const PRODUCTS = ['Login Kit', 'Content Posting API']
/** The server refuses the connection when any of these is missing. */
const SCOPES = ['user.info.basic', 'user.info.profile', 'user.info.stats', 'video.list', 'video.publish', 'video.upload']

const ACCOUNT_PART = 1
const CREATE = 2
const SANDBOX = 3
const DETAILS = 4
const PERMISSIONS = 5
const USERS = 6
const KEYS = 7

/** Set while the user is away signing in the account to post to. */
const CONNECTING = 'nany:tiktok:connecting'
const NO_ACCOUNT = 'Try out your Sandbox with an authorized target account'

type Box = HTMLInputElement | HTMLTextAreaElement

/** The deepest visible element showing exactly this text. */
function innermost(text: string, root: ParentNode = document) {
  const found = all('label, span, div, p, a, button, li, td', root).filter((el) => norm(el.innerText) === norm(text))
  return found.find((el) => !found.some((other) => other !== el && el.contains(other)))
}

/** The flow's pop-ups. The page's chat window also calls itself a dialog, so only these two kinds count. */
const popup = () => all('.TUXModal[role="dialog"], .semi-tt4d-modal-content[role="dialog"]').pop()

/** A box by its label, without the "*" TikTok puts after it. */
const box = (name: string, root?: ParentNode) =>
  all('input, textarea', root).find((el) => labelsOf(el).some((l) => l.replace(/[\s*]+$/, '') === norm(name))) as Box | undefined

const typing = (id: string, part: number, title: string, target: Box, label: string, value: string): Step => ({
  id,
  part,
  kind: 'type',
  title,
  instruction: 'Copy this and paste it in the highlighted box.',
  target,
  field: target,
  fill: { label, value },
  copyFirst: [`tiktok:${id}`],
  autoRule: wizard()
})

const manual = (id: string, part: number, title: string, instruction: string, more?: Partial<Step>): Step => ({
  id,
  part,
  kind: 'manual',
  title: `Your turn: ${title}`,
  instruction,
  ...more
})

/** Signing up and logging in are the user's: they type an email, a code from it, and a password. */
function signInStep(path: string): Step {
  // The box being typed in stays highlighted: one letter does not finish it.
  const empty = all('input').find((el) => (el as HTMLInputElement).type !== 'checkbox' && (!(el as HTMLInputElement).value || el === document.activeElement))
  if (path.endsWith('signup')) {
    return manual('signup', ACCOUNT_PART, 'create your developer account', 'Type your email, click "Send code", then follow what TikTok asks: the code from your email, and a password.', {
      note: 'By signing up you accept TikTok’s developer terms. This is a separate account from your TikTok app login.',
      target: empty ?? button('Send code') ?? button('Send code to email'),
      tag: 'Your turn'
    })
  }
  return manual('login', ACCOUNT_PART, 'log in', 'Log in with your TikTok developer account.', {
    note: 'This is not your TikTok app login. If you have never made a developer account, sign up first.',
    target: empty ?? button('Log in'),
    tag: 'Your turn',
    links: path.endsWith('login') ? [{ label: 'I have no developer account: sign up', url: SIGNUP }] : undefined
  })
}

function listStep(): Step {
  const table = document.querySelector<HTMLElement>('[data-testid="apps-table"]')
  const ours = table ? innermost(APP_NAME, table) : undefined
  if (ours) return click('open-app', CREATE, 'Open your app', `Click "${APP_NAME}".`, ours, { autoRule: {} })
  const connect = button('Connect an app')
  const empty = pageHas('You do not have any apps yet')
  if (!connect || (!empty && !table)) return waiting(CREATE)
  return click('start', CREATE, 'Start a new app', 'Click "Connect an app".', connect, {
    note: empty ? undefined : 'If you already made an app for this, click it in the list instead.',
    // With apps in the list it is the user's choice which to use.
    autoRule: empty ? {} : undefined
  })
}

/** The "Create app" pop-up: first who owns it, then its name. */
function createPopup(pop: HTMLElement): Step {
  const name = pop.querySelector<HTMLInputElement>('#appName')
  if (name) {
    if (!name.value.trim()) return { ...typing('app-name', CREATE, 'Name your app', name, 'App name', APP_NAME), autoFill: APP_NAME }
    const create = button('Create app', pop)
    return click('create', CREATE, 'Create your app', 'Click "Create app".', create, {
      autoRule: create && enabled(create) ? { repeatable: true, delay: 3000 } : undefined
    })
  }
  const confirm = pop.querySelector<HTMLElement>('button[aria-label="confirm"]') ?? button('Confirm', pop)
  if (!pop.querySelector('input[type="radio"]:checked')) {
    // Without an organization, "Individual" is the only choice that works.
    const only = pageHas('Create your first organization')
    return click('owner', CREATE, 'Who owns the app', 'Choose "Individual".', innermost('Individual', pop), { autoRule: only ? wizard() : undefined })
  }
  return click('owner-confirm', CREATE, 'Confirm', 'Click "Confirm".', confirm ?? undefined, { autoRule: confirm ? wizard() : undefined })
}

function sandboxPopup(pop: HTMLElement): Step {
  const name = pop.querySelector<HTMLInputElement>('input:not([type="checkbox"])')
  if (name && !name.value.trim()) {
    return { ...typing('sandbox-name', SANDBOX, 'Name your Sandbox', name, 'Sandbox name', config.appName), autoFill: config.appName }
  }
  const confirm = button('Confirm', pop)
  return click('sandbox-confirm', SANDBOX, 'Create the Sandbox', 'Click "Confirm".', confirm, {
    autoRule: confirm && enabled(confirm) ? wizard() : undefined
  })
}

function productsPopup(pop: HTMLElement): Step {
  const cards = [...pop.querySelectorAll<HTMLElement>('[data-testid="add-product-modal-card-item"]')]
  for (const [index, product] of PRODUCTS.entries()) {
    const card = cards.find((el) => innermost(product, el))
    const add = card?.querySelector('button')
    if (add && enabled(add) && norm(add.innerText) === 'add') {
      return click(`product-${index}`, PERMISSIONS, `Add "${product}"`, `Click "Add" under "${product}".`, add, { autoRule: wizard() })
    }
  }
  if (!cards.length) return waiting(PERMISSIONS)
  const done = button('Done', pop)
  return click('products-done', PERMISSIONS, 'Close this pop-up', 'Click "Done".', done, { autoRule: done ? wizard() : undefined })
}

/** The row of a permission: its small picture is named after it. */
const scopeImage = (scope: string, root: ParentNode) => root.querySelector<HTMLImageElement>(`img[alt="${scope}"]`)

function scopesPopup(pop: HTMLElement): Step {
  // Permissions already on the app are not listed, and an added one has its "Add" greyed out.
  const rows = SCOPES.map((scope) => {
    const image = scopeImage(scope, pop)
    return { scope, image, add: image ? nearby(image, (root) => root.querySelector('button') ?? undefined, 4) : undefined }
  })
  const next = rows.findIndex((row) => row.add && enabled(row.add))
  if (next >= 0) {
    const { scope, add } = rows[next]!
    return click(`scope-${next}`, PERMISSIONS, 'Add the permissions', `Click "Add" next to "${scope}".`, add, { autoRule: wizard() })
  }
  if (!pop.querySelector('img[alt]')) return waiting(PERMISSIONS)
  // Closed for the user only when nothing listed here is left to choose.
  const sure = rows.every((row) => !row.image || row.add)
  const close = pop.querySelector<HTMLElement>('button[aria-label="close"]') ?? undefined
  return click('scopes-close', PERMISSIONS, 'Close this pop-up', 'Close the pop-up with the cross at the top.', close, { autoRule: close && sure ? wizard() : undefined })
}

function popupStep(pop: HTMLElement): Step {
  const text = norm(pop.innerText)
  if (text.startsWith('create app')) return createPopup(pop)
  if (text.startsWith('create a sandbox')) return sandboxPopup(pop)
  if (text.startsWith('add products')) return productsPopup(pop)
  if (text.startsWith('add scopes')) return scopesPopup(pop)
  if (text.startsWith('connect tiktok account')) {
    sessionStorage.setItem(CONNECTING, '1')
    return manual('connect', USERS, 'sign in to TikTok', 'Click "Continue", then sign in to the TikTok account you want to post to.', {
      target: button('Continue', pop)
    })
  }
  return manual('popup', PERMISSIONS, 'read this pop-up', 'Read the pop-up and answer it.', { target: pop })
}

/** The details form, in the order of the page. */
function detailsStep(): Step | undefined {
  const text = (id: string, title: string, label: string, value: string) => {
    const target = box(label)
    return target && !target.value.trim() ? typing(id, DETAILS, title, target, label, value) : undefined
  }
  const name = text('name', 'Name your app', 'App name', APP_NAME)
  if (name) return name

  // The category list is not a normal drop-down: open it, then pick.
  const label = all('[id$="_label"]').find((el) => norm(el.innerText).startsWith('category'))
  const list = label && document.getElementById(label.id.replace(/_label$/, '_button'))
  if (list && !norm(list.innerText)) {
    const option = all('[role="option"]').find((el) => norm(el.innerText) === norm(CATEGORY))
    return option
      ? click('category-pick', DETAILS, 'Choose the category', `Click "${CATEGORY}".`, option, { autoRule: wizard() })
      : click('category', DETAILS, 'Choose the category', 'Open the "Category" list.', list, { autoRule: wizard() })
  }

  const links =
    text('description', 'Describe your app', 'Description', DESCRIPTION) ??
    text('terms-url', 'Add the terms link', 'Terms of Service URL', config.termsUrl) ??
    text('privacy-url', 'Add the privacy policy link', 'Privacy Policy URL', config.privacyUrl)
  if (links) return links

  const platforms = document.getElementById('platform-configuration')
  const web = platforms ? box('Web', platforms) as HTMLInputElement | undefined : undefined
  if (web && !web.checked) {
    return click('web', DETAILS, 'Choose "Web"', 'Tick "Web" under "Platforms".', [...(web.labels ?? [])].find(visible) ?? web, { autoRule: wizard() })
  }
  return text('website', 'Add the website', 'Web/Desktop URL', homeUrl())
}

function productsStep(): Step | undefined {
  if (document.getElementById('login') && document.getElementById('content_posting_api')) return undefined
  // Once one product is added the page has this button twice; both open the same pop-up.
  const add = buttons('Add products')[0]
  return click('products', PERMISSIONS, 'Add the two products', 'Click "Add products".', add, { autoRule: add ? wizard() : undefined })
}

function redirectStep(): Step | undefined {
  const section = document.getElementById('login')!
  const inputs = [...document.querySelectorAll<HTMLInputElement>('[id^="loginKitConfig.redirectUris"] input')].filter(visible)
  if (inputs.some((el) => el.value.trim() === CALLBACK_URL)) return undefined
  if (!inputs.length) {
    // Another platform's tab is open under "Redirect URI".
    const tab = all('button', section).find((el) => norm(el.innerText).replace('*', '') === 'web')
    return click('redirect-tab', PERMISSIONS, `Connect to ${config.appName}`, 'Under "Redirect URI", click "Web".', tab, { autoRule: tab ? wizard() : undefined })
  }
  // A wrong address for this same connection is replaced; any other saved address is left alone.
  const target = inputs.find((el) => el.value.trim().endsWith(new URL(CALLBACK_URL).pathname)) ?? inputs.find((el) => !el.value.trim())
  if (target) {
    return { ...typing('redirect', PERMISSIONS, `Connect to ${config.appName}`, target, 'Redirect URI', CALLBACK_URL), note: 'This is the address TikTok sends you back to after you connect.' }
  }
  const more = button('Add a URI', section)
  return click('redirect-more', PERMISSIONS, `Connect to ${config.appName}`, 'Click "Add a URI".', more, { autoRule: more ? wizard() : undefined })
}

function directPostStep(): Step | undefined {
  const sw = document.querySelector<HTMLInputElement>('[data-testid="direct-post-switch"]')
  if (!sw || sw.checked) return undefined
  const target = [...(sw.labels ?? [])].find(visible) ?? sw.parentElement ?? undefined
  return click('direct-post', PERMISSIONS, 'Turn on "Direct Post"', 'Switch on "Direct Post".', target, { autoRule: wizard() })
}

function scopesStep(): Step | undefined {
  const section = document.getElementById('scopes')?.parentElement?.parentElement
  if (!section) return waiting(PERMISSIONS)
  const missing = SCOPES.filter((scope) => !scopeImage(scope, section))
  if (!missing.length) return undefined
  const add = button('Add scopes', section)
  return click('scopes', PERMISSIONS, 'Add the permissions', 'Click "Add scopes".', add, {
    note: `Needed: ${missing.join(', ')}.`,
    autoRule: add ? wizard() : undefined
  })
}

/** TikTok wants an exact 1024 x 1024 picture, so the extension brings one. */
function iconStep(): Step | undefined {
  const input = document.querySelector<HTMLInputElement>('[data-testid="app-icon-upload"]')
  if (!input) return undefined
  const area = input.closest<HTMLElement>('.ant-upload') ?? input.parentElement!
  if (area.querySelector('img')) return undefined
  return click('icon', DETAILS, 'Add the app icon', 'Click the "+" box under "App icon" and choose a square picture, 1024 x 1024.', area, {
    note: `With "Click for me" on, the extension adds the ${config.appName} icon.`,
    upload: { input, ...LOGO },
    autoRule: wizard()
  })
}

function applyStep(): Step | undefined {
  // The page itself says when something is not saved yet.
  if (!pageHas('This form has unsaved changes')) return undefined
  const apply = button('Apply changes')
  return click('apply', PERMISSIONS, 'Save the Sandbox', 'Click "Apply changes".', apply, {
    note: 'If the page shows a red message, fix what it says and click "Apply changes" again.',
    autoRule: apply ? { repeatable: true, delay: 3000 } : undefined
  })
}

/** True once the user came back from signing in and the page no longer says there is no account, for a few seconds. */
function accountAdded() {
  const gone = `${CONNECTING}:gone`
  if (!sessionStorage.getItem(CONNECTING) || !innermost('Target Users') || pageHas(NO_ACCOUNT)) {
    sessionStorage.removeItem(gone)
    return false
  }
  // The list may fill in a moment after the page, so one look is not enough.
  if (!sessionStorage.getItem(gone)) sessionStorage.setItem(gone, String(Date.now()))
  return Date.now() - Number(sessionStorage.getItem(gone)) > 4000
}

function accountStep(page: PageContext): Step | undefined {
  if (page.skipped('account') || accountAdded()) return undefined
  const add = document.querySelector<HTMLElement>('[data-testid="add-target-user"]') ?? button('Add account')
  return click('account', USERS, 'Add your TikTok account', 'Click "Add account" and sign in to the TikTok account you want to post to.', add, {
    kind: 'manual',
    note: 'TikTok asks you to accept its developer terms. Your account can take up to an hour to show in the list.',
    skip: { key: 'account', label: 'My account is added: next' }
  })
}

/** "Client key" and "Client secret": hidden behind dots until the eye next to them is clicked. */
function credential(name: string) {
  const row = innermost(name)?.parentElement?.parentElement ?? undefined
  const value = (row?.children[1] as HTMLElement | undefined)?.innerText.trim() ?? ''
  return {
    row,
    value: /^[a-z0-9]{10,64}$/i.test(value) ? value : '',
    hidden: /^[•●*]+$/.test(value),
    eye: (row?.children[2]?.firstElementChild as HTMLElement | null) ?? undefined
  }
}

function keysStep(): Step {
  const id = credential('Client key')
  const secret = credential('Client secret')
  if (!id.row || !secret.row) return waiting(KEYS)
  if (id.value && secret.value) {
    return {
      id: 'done',
      part: KEYS,
      kind: 'info',
      title: 'All done',
      instruction: 'Saving your keys…',
      keys: { appId: id.value, secret: secret.value },
      target: secret.row,
      tag: 'Reading your keys…'
    }
  }
  for (const [stepId, label, item] of [['reveal-key', 'Client key', id], ['reveal-secret', 'Client secret', secret]] as const) {
    if (item.hidden && item.eye) {
      return click(stepId, KEYS, `Show your ${label}`, `Click the eye next to "${label}".`, item.eye, { autoRule: wizard() })
    }
  }
  return manual('paste-secret', KEYS, 'copy your keys', 'Copy the "Client key" and the "Client secret" on the page, then paste them in the boxes below.', {
    target: secret.row,
    tag: 'Your turn: copy this',
    askSecret: { spot: false },
    keys: { appId: id.value }
  })
}

/** One long page: details, products, permissions, target users. */
function sandboxPage(page: PageContext): Step {
  if (!document.getElementById('products') || !button('Apply changes')) return waiting(DETAILS)
  return (
    detailsStep() ??
    iconStep() ??
    productsStep() ??
    redirectStep() ??
    directPostStep() ??
    scopesStep() ??
    applyStep() ??
    accountStep(page) ??
    keysStep()
  )
}

function appStep(page: PageContext, path: string): Step {
  const tab = (name: string) => all('button[role="radio"]').find((el) => norm(el.innerText) === name)
  const sandbox = tab('sandbox')
  if (!sandbox) return waiting(SANDBOX)
  // The Production side has its own keys, which do not work without TikTok's review.
  if (sandbox.getAttribute('aria-checked') !== 'true') {
    return click('sandbox-switch', SANDBOX, 'Switch to Sandbox', 'Next to your app name, click "Sandbox".', sandbox, {
      note: 'A Sandbox works right away, without waiting for TikTok to review anything.',
      // Once only, so a user who switches back is not fought.
      autoRule: {}
    })
  }
  if (/^\/app\/\d+\/sandbox\/\d+/.test(path)) return sandboxPage(page)
  const create = button('Create Sandbox')
  if (!create) return waiting(SANDBOX)
  return click('sandbox-create', SANDBOX, 'Create a Sandbox', 'Click "Create Sandbox".', create, { autoRule: {} })
}

function resolve(page: PageContext): Step {
  const path = page.url.pathname.replace(/\/+$/, '')
  if (/^\/(portal\/)?(login|signup|forget-password)$/.test(path)) return signInStep(path)
  const pop = popup()
  if (pop) return popupStep(pop)
  if (path === '/portal/apps') return listStep()
  if (path.startsWith('/app/')) return appStep(page, path)
  // Only the developer home page is left by itself.
  if (path === '') return advance('elsewhere', ACCOUNT_PART, 'Go to your apps', 'Open "Manage apps" to continue.', 'Open my apps', APPS)
  return {
    id: 'elsewhere',
    part: ACCOUNT_PART,
    kind: 'info',
    title: 'Go to your apps',
    instruction: 'Open "Manage apps" to continue.',
    links: [{ label: 'Open my apps', url: APPS }]
  }
}

export const tiktok: PlatformGuide = {
  id: 'tiktok',
  name: 'TikTok',
  startUrl: APPS,
  // Only the sign-in for the account being added; the developer sign-in pages are guided on the page.
  isLoginPage: (url) => url.hostname === 'www.tiktok.com',
  keyLabels: { id: 'Client key', secret: 'Client secret' },
  parts: ['Developer account', 'Create the app', 'Open a Sandbox', 'App details', 'Products and permissions', 'Add your account', 'Get your keys'],
  finishedNote: {
    title: 'Before your first post',
    text: 'TikTok keeps posts from a new app private, and your TikTok account must be set to private to post this way. Post videos: photo posts do not work with this app.'
  },
  resolve
}
