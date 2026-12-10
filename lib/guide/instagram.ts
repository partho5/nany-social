// Instagram steps ("Instagram (Standalone)" in Postiz: Instagram login for a professional account).
// Shares Meta's create-app screens with Facebook (meta.ts). See docs/instagram-flow.md for what was
// seen on the real site and what was assumed.
import { callbackUrl, config } from '@/lib/config'
import { all, button, field, labelledStart, labelsOf, nearby, norm, textElement, unambiguous } from './dom'
import { advance, click, waiting, wizard } from './helpers'
import { appUrl, ORIGIN, passwordStep, revealKeysStep, startStep, type MetaFlow } from './meta'
import type { PageContext, PlatformGuide, Step } from './types'

const CALLBACK_URL = callbackUrl('instagram-standalone')
const CREATE = 1
const TESTER = 2
const CONNECT = 3
const KEYS = 4

const USE_CASE = 'Manage messaging & content on Instagram'
// The Instagram card is not among the "Featured" ones, so the guide shows "All" first.
const FLOW: MetaFlow = { part: CREATE, useCase: { card: USE_CASE, filter: 'All' } }

const SETUP_MENU = 'API setup with Instagram login'
const LOGIN_SETTINGS = 'Business login settings'
const INSTAGRAM_INVITES = 'https://www.instagram.com/accounts/manage_access/'

/** After "Create app" Meta opens the dashboard. The marker says the testers step was done. */
const dashboard = (id: string, done: boolean) => appUrl(id, `dashboard/${done ? '?nany=customize' : ''}`)

function dashboardStep(id: string, page: PageContext): Step {
  if (page.url.searchParams.get('nany') !== 'customize') {
    return advance(
      'open-roles',
      TESTER,
      'Add your Instagram account',
      'Your app is made. Next: let your own Instagram account use it.',
      'Open app roles',
      appUrl(id, 'roles/roles/')
    )
  }
  const text = textElement(`Customize the ${USE_CASE} use case`)
  return click('open-setup', CONNECT, 'Open the Instagram set-up', `Click "Customize the ${USE_CASE} use case".`, text?.closest<HTMLElement>('[role="button"], a') ?? text, {
    links: [{ label: 'Open the dashboard', url: dashboard(id, true) }],
    autoRule: text ? {} : undefined
  })
}

/** The "Add people to your app" dialog: choose the role, type the username, add. */
function addPeopleStep(dialog: HTMLElement): Step | undefined {
  const radio = labelledStart('input[type="radio"]', 'Instagram Tester')
  if (radio && !(radio as HTMLInputElement).checked) {
    return click('tester-role', TESTER, 'Choose the role', 'Click "Instagram Tester".', radio, { autoRule: wizard() })
  }
  const name = all('input[type="text"], input:not([type])', dialog).find((el) => (el as HTMLInputElement).type !== 'radio') as HTMLInputElement | undefined
  if (name && !name.value.trim()) {
    return {
      id: 'tester-name',
      part: TESTER,
      kind: 'type',
      title: 'Your Instagram username',
      instruction: 'Type the username of the Instagram account you want to post to, without the @ sign.',
      note: 'This is the name under your photo on your Instagram profile, not your Facebook name. It must be a Business or Creator account.',
      target: name
    }
  }
  const add = button('Add', dialog)
  if (!add) return undefined
  return click('tester-add', TESTER, 'Send the invitation', 'Click "Add".', add, {
    note: 'Then accept the invitation in Instagram.',
    autoRule: unambiguous('Add') ? wizard() : undefined
  })
}

function rolesStep(id: string): Step {
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]')
  const inDialog = dialog && norm(dialog.innerText).includes('add people to your app') ? addPeopleStep(dialog) : undefined
  if (inDialog) return inDialog
  return {
    id: 'testers',
    part: TESTER,
    kind: 'click',
    title: 'Add your Instagram account',
    instruction: 'Click "Add People", choose "Instagram Tester", type the username of the Instagram account you want to post to (without @), then click "Add".',
    note: 'Use the Instagram username, not your Facebook name. It must be a Business or Creator account. Then accept the invitation in Instagram and come back here.',
    target: button('Add People'),
    links: [
      { label: 'Accept the invitation in Instagram', url: INSTAGRAM_INVITES },
      { label: 'Done: continue', url: dashboard(id, true) }
    ]
  }
}

function connectStep(id: string, page: PageContext, input: HTMLInputElement): Step {
  const label = labelsOf(input)[0] ?? 'oauth redirect uris'
  const added =
    norm(input.value).includes(norm(CALLBACK_URL)) ||
    nearby(input, (root) => (norm((root as HTMLElement).innerText).includes(norm(CALLBACK_URL)) ? true : undefined), 3)

  if (!added) {
    return {
      id: 'callback',
      part: CONNECT,
      kind: 'type',
      title: `Add the ${config.appName} address`,
      instruction: 'Copy this address and paste it in the highlighted box.',
      note: 'If an "Add" button appears next to the box, click it.',
      target: input,
      field: input,
      fill: { label: 'Redirect address', value: CALLBACK_URL },
      copyFirst: [`${id}:callback`],
      autoRule: wizard()
    }
  }
  if (page.unsaved(label)) {
    const save = button('Save changes') ?? button('Save')
    return click('callback-save', CONNECT, 'Save it', 'Click "Save".', save, {
      autoRule: save && unambiguous(save.innerText) ? wizard('callback') : undefined
    })
  }
  return keysStep(page)
}

/** The Instagram app ID and secret sit with the login settings; read as boxes, or as plain text. */
function keysStep(page: PageContext): Step {
  const idInput = field('Instagram app ID')
  const secretInput = field('Instagram app secret')
  const idLabel = textElement('Instagram app ID')
  const secretLabel = textElement('Instagram app secret')
  if (!idInput && !idLabel) return pasteKeys()

  const appId = idInput?.value || (idLabel && nearby(idLabel, (root) => (root as HTMLElement).innerText.match(/\b\d{10,20}\b/)?.[0], 4)) || ''
  const hex = (text: string | undefined) => text?.match(/\b[0-9a-f]{32}\b/i)?.[0]
  const secret = hex(secretInput?.value) ?? (secretLabel && nearby(secretLabel, (root) => hex((root as HTMLElement).innerText), 4))
  const anchor = secretInput ?? secretLabel
  const found = {
    appId,
    secret: secret || undefined,
    show: anchor ? nearby(anchor, (root) => button('Show', root), 4) : undefined,
    target: (secretInput ?? secretLabel) || undefined,
    masked: !secret
  }
  return revealKeysStep(page, KEYS, found, { id: 'Instagram App ID', secret: 'Instagram App Secret' }, 'Instagram')
}

function pasteKeys(): Step {
  return {
    id: 'paste-secret',
    part: KEYS,
    kind: 'manual',
    title: 'Your turn: copy your keys',
    instruction: 'Find "Instagram app ID" and "Instagram app secret" on this page. Copy each one and paste it in the boxes below.',
    note: 'Click "Show" next to the secret first.',
    askSecret: { spot: false },
    keys: { appId: '' }
  }
}

function appPageStep(id: string, page: PageContext): Step {
  const redirect = field('OAuth redirect URIs') ?? field('Valid OAuth redirect URIs')
  if (redirect) return connectStep(id, page, redirect)

  const login = button(LOGIN_SETTINGS)
  if (login) {
    return click('login-settings', CONNECT, 'Open the login settings', `Click "${LOGIN_SETTINGS}".`, login, {
      autoRule: unambiguous(LOGIN_SETTINGS) ? wizard() : undefined
    })
  }
  const setup = button(SETUP_MENU)
  if (setup) {
    return click('api-setup', CONNECT, 'Open the Instagram set-up', `Click "${SETUP_MENU}".`, setup, {
      autoRule: unambiguous(SETUP_MENU) ? wizard() : undefined
    })
  }
  const text = textElement(`Customize the ${USE_CASE} use case`)
  if (text) {
    return click('open-setup', CONNECT, 'Open the Instagram set-up', `Click "Customize the ${USE_CASE} use case".`, text.closest<HTMLElement>('[role="button"], a') ?? text, {
      autoRule: {}
    })
  }
  return {
    id: 'find-setup',
    part: CONNECT,
    kind: 'info',
    title: 'Open the Instagram set-up',
    instruction: `In the menu on the left, open Use cases, then "${SETUP_MENU}".`,
    links: [{ label: 'Open the dashboard', url: dashboard(id, true) }]
  }
}

function resolve(page: PageContext): Step {
  const password = passwordStep(CREATE)
  if (password) return password

  const path = page.url.pathname.replace(/\/+$/, '')
  const start = startStep(path, FLOW, page)
  if (start) return start

  const [, id = '', rest = ''] = path.match(/^\/apps\/(\d+)(\/.*)?$/) ?? []
  if (rest === '/dashboard' || rest === '') return dashboardStep(id, page)
  if (rest.startsWith('/roles')) return rolesStep(id)
  if (!document.body.innerText.trim()) return waiting(CONNECT)
  return appPageStep(id, page)
}

export const instagram: PlatformGuide = {
  id: 'instagram',
  name: 'Instagram',
  startUrl: `${ORIGIN}/`,
  isLoginPage: (url) => url.hostname === 'www.facebook.com' && url.pathname.startsWith('/login'),
  keyLabels: { id: 'Instagram App ID', secret: 'Instagram App Secret' },
  parts: ['Create the app', 'Add your Instagram account', `Connect to ${config.appName}`, 'Get your keys'],
  terms: {
    // The owner's choice for Instagram: nearly everyone accepts, and the app cannot be made otherwise.
    acceptedByDefault: true,
    label: "I accept Meta's terms, create the app for me",
    links: [
      { label: 'Platform Terms', url: `${ORIGIN}/terms` },
      { label: 'Developer Policies', url: `${ORIGIN}/devpolicy` }
    ]
  },
  resolve
}
