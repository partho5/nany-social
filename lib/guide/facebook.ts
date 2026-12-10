// Facebook steps. Selectors are hard-coded on purpose until the flow is
// confirmed to work; see docs/facebook-flow.md for what was observed.
import { callbackUrl, config } from '@/lib/config'
import { button, enabled, field, labelled, labelledStart, nearby, norm, pageHas, textElement, unambiguous } from './dom'
import { advance, click, waiting, wizard } from './helpers'
import { appUrl, ORIGIN, passwordStep, revealKeysStep, startStep, type MetaFlow } from './meta'
import { isThreadsPage, THREADS_CARD, threadsSidePage, threadsStart, threadsStep } from './threads'
import type { PageContext, PlatformGuide, Step } from './types'

const CALLBACK_URL = callbackUrl('facebook')
// Postiz's Instagram connection (through Facebook) comes back to its own address, so the same app lists both.
const INSTAGRAM_URL = callbackUrl('instagram')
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
const THREADS = 4
const KEYS = 5

const FLOW: MetaFlow = { part: CREATE, useCase: { card: 'Manage everything on your Page', filter: 'Content management' }, extra: THREADS_CARD }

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
  const listed = (url: string) =>
    !!nearby(input, (root) => (norm((root as HTMLElement).innerText).includes(norm(url)) ? true : undefined), 3)
  const skip = { label: 'Already saved? Go to your keys', url: appUrl(id, 'settings/basic/') }

  // Facebook's address first, then Instagram's: one at a time, since the box takes one address.
  const missing = [
    { step: 'callback', url: CALLBACK_URL, title: `Add the ${config.appName} address` },
    { step: 'callback-instagram', url: INSTAGRAM_URL, title: `Add the ${config.appName} Instagram address` }
  ].find(({ url }) => !listed(url))
  if (missing) {
    return {
      id: missing.step,
      part: CONNECT,
      kind: 'type',
      title: missing.title,
      instruction: 'Copy this address, paste it in the highlighted box and press Enter.',
      target: input,
      field: input,
      fill: { label, value: missing.url, pressEnter: true },
      copyFirst: [`${id}:${missing.step}`],
      autoRule: wizard()
    }
  }
  if (page.unsaved(label)) {
    return click('callback-save', CONNECT, 'Save it', 'Click "Save Changes".', button('Save Changes'), {
      links: [skip],
      autoRule: unambiguous('Save Changes') ? wizard('callback-instagram') : undefined
    })
  }
  const next = page.option ? { label: 'Next: Threads', url: threadsStart(id) } : { label: 'Next: get your keys', url: skip.url }
  return {
    id: 'callback-done',
    part: CONNECT,
    kind: 'info',
    title: `Connected to ${config.appName}`,
    instruction: 'The address is saved.',
    links: [next],
    autoRule: { link: next.url }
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

  const secret = /^[0-9a-f]{32}$/i.test(secretInput.value) ? secretInput.value : undefined
  const found = {
    appId: idInput.value,
    secret,
    // On the real page the button shares only the 10th container up with the box.
    show: nearby(secretInput, (root) => button('Show', root), 14),
    target: secretInput,
    masked: /^[•●*\s]*$/.test(secretInput.value)
  }
  return revealKeysStep(page, KEYS, found, { id: 'App ID', secret: 'App Secret' }, 'Facebook')
}

function resolve(page: PageContext): Step {
  const password = passwordStep(CREATE)
  if (password) return password

  const path = page.url.pathname.replace(/\/+$/, '')
  const start = startStep(path, FLOW, page)
  if (start) return start

  const [, id = '', rest = ''] = path.match(/^\/apps\/(\d+)(\/.*)?$/) ?? []

  const permissionsUrl = appUrl(id, 'use_cases/customize/?use_case_enum=PAGES_API')

  if (rest.startsWith('/use_cases/customize') && page.url.searchParams.get('use_case_enum') === 'PAGES_API') {
    return permissionStep(id)
  }
  if (rest.startsWith('/business-login/settings')) return callbackStep(id, page)
  if (rest.startsWith('/settings/basic')) return keysStep(id, page)
  if (isThreadsPage(rest, page.url)) {
    const keys = appUrl(id, 'settings/basic/')
    if (!page.option) return advance('threads-off', KEYS, 'Threads is left out', 'Next: your keys.', 'Next: get your keys', keys)
    return threadsStep(id, rest, page, { add: THREADS, keys: THREADS, next: { label: 'Next: get your keys', url: keys } })
  }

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
  parts: ['Create the app', 'Allow posting', `Connect to ${config.appName}`, 'Add Threads', 'Get your keys'],
  option: { label: 'Also set up Threads', hint: 'Untick if you have no Threads account.' },
  alsoSaves: { id: 'threads', name: 'Threads' },
  appPage: ({ appId }) => appUrl(appId, 'dashboard/'),
  sidePage: threadsSidePage,
  terms: {
    label: "I accept Meta's terms, create the app for me",
    links: [
      { label: 'Platform Terms', url: `${ORIGIN}/terms` },
      { label: 'Developer Policies', url: `${ORIGIN}/devpolicy` }
    ]
  },
  resolve
}
