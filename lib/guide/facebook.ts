// Facebook steps. Selectors are hard-coded on purpose until the flow is
// confirmed to work; see docs/facebook-flow.md for what was observed.
import { callbackUrl, config } from '@/lib/config'
import { button, enabled, field, labelled, labelledStart, nearby, norm, pageHas, textElement, unambiguous } from './dom'
import { click, nextRule, waiting, wizard } from './helpers'
import { appUrl, ORIGIN, passwordStep, startStep, type MetaFlow } from './meta'
import type { PageContext, PlatformGuide, Step } from './types'

const CALLBACK_URL = callbackUrl('facebook')
const PRIVACY_URL = config.privacyUrl
// Listed in the page's own order, so the highlight only moves downwards.
const PERMISSIONS = [
  'business_management',
  'pages_manage_engagement',
  'pages_manage_posts',
  'pages_read_engagement',
  'pages_show_list',
  'read_insights'
]

const CREATE = 1
const ALLOW = 2
const CONNECT = 3
const KEYS = 4

const FLOW: MetaFlow = { part: CREATE, useCase: { card: 'Manage everything on your Page', filter: 'Content management' } }

// Steps with nothing to decide. Login, passwords, the app name and copying keys
// are left to the user; accepting Meta's terms needs their tick in the panel.

function permissionStep(id: string): Step {
  const done = button('Take tour') && button('Done')
  if (done) return click('tour', ALLOW, 'Close the pop-up', 'Click "Done".', done, { autoRule: wizard() })

  const rows = PERMISSIONS.map((name) => ({ name, row: textElement(name)?.closest('tr') }))
  if (rows.every(({ row }) => !row)) return waiting(ALLOW)

  for (const { name, row } of rows) {
    const add = row && button('Add', row)
    if (add) {
      const left = rows.filter((r) => r.row && button('Add', r.row)).length
      return click(`add-${name}`, ALLOW, 'Allow posting', `Click "Add" next to ${name}.`, add, {
        note: `${left} left to add.`,
        autoRule: wizard()
      })
    }
  }

  const connect = appUrl(id, 'business-login/settings/')
  const missing = rows.filter(({ row }) => !row).map(({ name }) => name)
  if (missing.length) {
    return {
      id: 'permissions-missing',
      part: ALLOW,
      kind: 'info',
      title: 'Some permissions were not found',
      instruction: `Look for these on the page and click "Add": ${missing.join(', ')}.`,
      links: [{ label: `Done? Connect to ${config.appName}`, url: connect }]
    }
  }
  return {
    id: 'permissions-done',
    part: ALLOW,
    kind: 'info',
    title: 'Posting is allowed',
    instruction: 'All permissions are added.',
    links: [{ label: `Next: connect to ${config.appName}`, url: connect }],
    autoRule: { link: connect }
  }
}

function callbackStep(id: string, page: PageContext): Step {
  const label = 'Valid OAuth Redirect URIs'
  const input = field(label)
  if (!input) return waiting(CONNECT)
  const added = nearby(input, (root) => (norm((root as HTMLElement).innerText).includes(norm(CALLBACK_URL)) ? true : undefined), 3)
  const skip = { label: 'Already saved? Go to your keys', url: appUrl(id, 'settings/basic/') }

  if (!added) {
    return {
      id: 'callback',
      part: CONNECT,
      kind: 'type',
      title: `Add the ${config.appName} address`,
      instruction: 'Copy this address, paste it in the highlighted box and press Enter.',
      target: input,
      field: input,
      fill: { label, value: CALLBACK_URL, pressEnter: true },
      copyFirst: [`${id}:callback`],
      autoRule: wizard()
    }
  }
  if (page.unsaved(label)) {
    return click('callback-save', CONNECT, 'Save it', 'Click "Save Changes".', button('Save Changes'), {
      links: [skip],
      autoRule: unambiguous('Save Changes') ? wizard('callback') : undefined
    })
  }
  return {
    id: 'callback-done',
    part: CONNECT,
    kind: 'info',
    title: `Connected to ${config.appName}`,
    instruction: 'The address is saved.',
    links: [{ label: 'Next: get your keys', url: skip.url }],
    autoRule: { link: skip.url }
  }
}

function keysStep(id: string, page: PageContext): Step {
  const label = 'Privacy policy URL'
  const privacy = field(label)
  const idInput = field('App ID')
  const secretInput = field('App secret')
  if (!privacy || !idInput || !secretInput) return waiting(KEYS)

  if (!privacy.value.trim()) {
    return {
      id: 'privacy',
      part: KEYS,
      kind: 'type',
      title: 'Add the privacy policy link',
      instruction: 'Copy this link and paste it in the highlighted box.',
      target: privacy,
      field: privacy,
      fill: { label, value: PRIVACY_URL },
      copyFirst: [`${id}:privacy`],
      autoRule: wizard()
    }
  }
  if (page.unsaved(label)) {
    return click('privacy-save', KEYS, 'Save it', 'Click "Save changes" at the bottom.', button('Save changes'), {
      autoRule: unambiguous('Save changes') ? wizard('privacy') : undefined
    })
  }

  const appId = idInput.value
  const secret = /^[0-9a-f]{32}$/i.test(secretInput.value) ? secretInput.value : undefined
  if (secret) {
    return {
      id: 'done',
      part: KEYS,
      kind: 'info',
      title: 'All done',
      instruction: 'Saving your keys…',
      keys: { appId, secret }
    }
  }

  const show = nearby(secretInput, (root) => button('Show', root))
  const masked = /^[•●*\s]*$/.test(secretInput.value)
  const press = page.pressed('Show')
  // Revealed in a form we cannot read, or pressing "Show" gets nowhere.
  if (press && press.ago > 2500 && (!masked || !show || press.count >= 2)) {
    return {
      id: 'paste-secret',
      part: KEYS,
      kind: 'manual',
      title: 'Your turn: copy the App Secret',
      instruction: 'Copy the App Secret on the page, then paste it in the box below.',
      target: press.copiedSince ? undefined : secretInput,
      tag: 'Your turn: copy this',
      askSecret: { spot: press.copiedSince },
      keys: { appId }
    }
  }
  // The user presses "Show" themselves: it is the moment their keys appear.
  return click('show-secret', KEYS, 'Get your keys', 'Copy your App ID below, then click "Show" next to App secret.', show, {
    copyFirst: [`${appId}:appId`],
    note: 'Facebook may ask for your password.',
    keys: { appId }
  })
}

function resolve(page: PageContext): Step {
  const password = passwordStep(CREATE)
  if (password) return password

  const path = page.url.pathname.replace(/\/+$/, '')
  const start = startStep(path, FLOW)
  if (start) return start

  const [, id = '', rest = ''] = path.match(/^\/apps\/(\d+)(\/.*)?$/) ?? []

  const permissionsUrl = appUrl(id, 'use_cases/customize/?use_case_enum=PAGES_API')

  if (rest.startsWith('/use_cases/customize') && page.url.searchParams.get('use_case_enum') === 'PAGES_API') {
    return permissionStep(id)
  }
  if (rest.startsWith('/business-login/settings')) return callbackStep(id, page)
  if (rest.startsWith('/settings/basic')) return keysStep(id, page)

  const text = textElement('Customize the Manage everything on your Page use case')
  return click(
    'open-permissions',
    ALLOW,
    'Allow your app to post',
    'Click "Customize the Manage everything on your Page use case".',
    text?.closest<HTMLElement>('[role="button"], a') ?? text,
    { links: [{ label: 'Take me there', url: permissionsUrl }], autoRule: {} }
  )
}

export const facebook: PlatformGuide = {
  id: 'facebook',
  name: 'Facebook',
  startUrl: `${ORIGIN}/`,
  isLoginPage: (url) => url.hostname === 'www.facebook.com' && url.pathname.startsWith('/login'),
  keyLabels: { id: 'App ID', secret: 'App Secret' },
  parts: ['Create the app', 'Allow posting', `Connect to ${config.appName}`, 'Get your keys'],
  terms: {
    label: "I accept Meta's terms, create the app for me",
    links: [
      { label: 'Platform Terms', url: `${ORIGIN}/terms` },
      { label: 'Developer Policies', url: `${ORIGIN}/devpolicy` }
    ]
  },
  resolve
}
