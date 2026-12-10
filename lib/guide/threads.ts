// Threads: a second set of keys inside the same Meta app. The Facebook guide runs these steps on the way
// to its own keys; the Threads tile runs them alone for an app made without Threads. See docs/threads-flow.md.
import { callbackUrl, config } from '@/lib/config'
import { all, button, enabled, field, labelled, labelledStart, nearby, norm, textElement, unambiguous } from './dom'
import { advance, click, waiting, wizard } from './helpers'
import { appUrl, ORIGIN, passwordStep, revealKeysStep } from './meta'
import type { PageContext, PlatformGuide, Step } from './types'

export const THREADS_CARD = 'Access the Threads API'
const CALLBACK_URL = callbackUrl('threads')
const KEY_LABELS = { id: 'Threads App ID', secret: 'Threads App Secret' }
// In the page's own order. `threads_basic` is usually there already.
const PERMISSIONS = ['threads_basic', 'threads_content_publish', 'threads_manage_insights', 'threads_manage_replies']
const TESTER = 'threads-tester'
// Assumed address: Threads' account settings, under "Website permissions".
const INVITES = 'https://www.threads.com/settings/account'

/** The use case list; the marker tells the Facebook guide that this visit is for Threads. */
export const threadsStart = (id: string) => appUrl(id, 'use_cases/?nany=threads')
const permissionsUrl = (id: string) => appUrl(id, 'use_cases/customize/?use_case_enum=THREADS_API')
const settingsUrl = (id: string) => appUrl(id, 'use_cases/customize/settings/?use_case_enum=THREADS_API')

export interface ThreadsFlow {
  /** Which parts of the journey the set-up and the keys belong to. */
  add: number
  keys: number
  /** Where the surrounding guide goes after the Threads keys. */
  next?: { label: string; url: string }
}

export const isThreadsPage = (rest: string, url: URL) =>
  url.searchParams.get('use_case_enum') === 'THREADS_API' ||
  rest.startsWith('/roles') ||
  (rest === '/use_cases' && url.searchParams.get('nany') === 'threads')

const dialogWith = (title: string) => all('[role="dialog"]').find((el) => norm(el.innerText).includes(norm(title)))

function useCaseStep(id: string, flow: ThreadsFlow): Step {
  const dialog = dialogWith('Add more use cases')
  if (dialog) {
    const save = button('Save', dialog)
    // A card shows no ticked state; "Save" waking up is the sign.
    if (save && enabled(save)) {
      return click('threads-card-save', flow.add, 'Save it', 'Click "Save".', save, {
        note: `Only "${THREADS_CARD}" should be ticked.`,
        autoRule: wizard('threads-card')
      })
    }
    const card = labelled('[role="button"]', THREADS_CARD)
    if (card) return click('threads-card', flow.add, 'Add Threads', `Click "${THREADS_CARD}".`, card, { autoRule: wizard() })
    return {
      id: 'threads-no-card',
      part: flow.add,
      kind: 'manual',
      title: 'Your turn: find Threads',
      instruction: `Tick "${THREADS_CARD}" in this list, then click "Save".`,
      note: 'If it is not in the list, this app cannot have Threads. Close the list.'
    }
  }
  if (textElement(THREADS_CARD)) {
    return advance('threads-added', flow.add, 'Threads is in your app', 'Next: allow it to post.', 'Next: Threads permissions', permissionsUrl(id))
  }
  const add = button('Add use cases')
  if (!add) return waiting(flow.add)
  return click('threads-add', flow.add, 'Add Threads', 'Click "Add use cases".', add, { autoRule: wizard() })
}

function permissionStep(id: string, flow: ThreadsFlow): Step {
  const rows = PERMISSIONS.map((name) => ({ name, row: textElement(name)?.closest('tr') }))
  if (rows.every(({ row }) => !row)) return waiting(flow.add)
  for (const { name, row } of rows) {
    const add = row && button('Add', row)
    if (add) {
      return click(`add-${name}`, flow.add, 'Allow Threads posting', `Click "Add" next to ${name}.`, add, { autoRule: wizard() })
    }
  }
  const missing = rows.filter(({ row }) => !row).map(({ name }) => name)
  if (missing.length) {
    return {
      id: 'threads-permissions-missing',
      part: flow.add,
      kind: 'info',
      title: 'Some permissions were not found',
      instruction: `Look for these on the page and click "Add": ${missing.join(', ')}.`,
      links: [{ label: 'Done? Next: Threads settings', url: settingsUrl(id) }]
    }
  }
  return advance('threads-permissions-done', flow.add, 'Threads may post', 'All permissions are added.', 'Next: Threads settings', settingsUrl(id))
}

function settingsStep(id: string, page: PageContext, flow: ThreadsFlow): Step {
  const label = 'Redirect Callback URLs'
  const redirect = field(label)
  const idInput = field('Threads app ID')
  const secretInput = field('Threads app secret')
  if (!redirect || !idInput || !secretInput) return waiting(flow.add)

  const listed = nearby(redirect, (root) => (norm((root as HTMLElement).innerText).includes(norm(CALLBACK_URL)) ? true : undefined), 3)
  if (!listed) {
    return {
      id: 'threads-callback',
      part: flow.add,
      kind: 'type',
      title: `Add the ${config.appName} Threads address`,
      instruction: 'Copy this address, paste it in the highlighted box and press Enter.',
      target: redirect,
      field: redirect,
      fill: { label, value: CALLBACK_URL, pressEnter: true },
      copyFirst: [`${id}:threads-callback`],
      autoRule: wizard()
    }
  }
  if (page.unsaved(label)) {
    const save = button('Save')
    return click('threads-callback-save', flow.add, 'Save it', 'Click "Save".', save, {
      autoRule: save && unambiguous('Save') ? wizard('threads-callback') : undefined
    })
  }
  if (!page.skipped(TESTER)) {
    return advance('threads-open-roles', flow.add, 'Add your Threads account', 'Next: let your own Threads account use the app.', 'Open app roles', appUrl(id, 'roles/roles/'))
  }

  const found = {
    appId: idInput.value,
    secret: /^[0-9a-z]{32}$/i.test(secretInput.value) ? secretInput.value : undefined,
    // On the real page the button shares only the 11th container up with the box.
    show: nearby(secretInput, (root) => button('Show', root), 14),
    target: secretInput,
    masked: /^[•●*\s]*$/.test(secretInput.value)
  }
  const step = revealKeysStep(page, flow.keys, found, KEY_LABELS, 'Meta')
  const keys = { ...step, id: `threads-${step.id}`, keysFor: 'threads', keyLabels: KEY_LABELS }
  if (!flow.next) return keys
  if (found.secret) {
    return { ...keys, title: 'Threads keys saved', instruction: 'Next: the last keys.', links: [flow.next], autoRule: { link: flow.next.url } }
  }
  // A pasted secret moves on to this address.
  return step.askSecret ? { ...keys, links: [flow.next] } : keys
}

function rolesStep(id: string, page: PageContext, flow: ThreadsFlow): Step {
  const dialog = dialogWith('Add people to your app')
  if (dialog) {
    const role = labelledStart('input[type="radio"]', 'Threads Tester') as HTMLInputElement | undefined
    if (role && !role.checked) {
      return click('threads-tester-role', flow.add, 'Choose the role', 'Click "Threads Tester".', role, { autoRule: wizard() })
    }
    const add = button('Add', dialog)
    if (add && enabled(add)) {
      return click('threads-tester-add', flow.add, 'Send the invitation', 'Click "Add".', add, { autoRule: wizard('threads-tester-role') })
    }
    const name = all('input[type="text"]', dialog)[0]
    return {
      id: 'threads-tester-name',
      part: flow.add,
      kind: 'type',
      title: 'Your Threads username',
      instruction: 'Type the username of your Threads account, then pick it from the list.',
      target: name
    }
  }
  if (page.skipped(TESTER)) {
    return advance('threads-tested', flow.add, 'Your Threads account is added', 'Next: your Threads keys.', 'Next: Threads keys', settingsUrl(id))
  }
  const skip = { key: TESTER, label: 'I accepted the invitation' }
  if (textElement('Threads Tester')) {
    return {
      id: 'threads-accept',
      part: flow.add,
      kind: 'manual',
      title: 'Your turn: accept the invitation',
      instruction: 'Open Threads, go to Settings → Account → Website permissions → Invites, and press "Accept". Then come back to this tab.',
      links: [{ label: 'Open Threads settings', url: INVITES, newTab: true }],
      skip
    }
  }
  const add = button('Add People')
  if (!add) return waiting(flow.add)
  return click('threads-add-people', flow.add, 'Add your Threads account', 'Click "Add People".', add, {
    skip,
    autoRule: wizard()
  })
}

/** The step for a Threads page of an app; call only where `isThreadsPage` is true or for the use case list. */
export function threadsStep(id: string, rest: string, page: PageContext, flow: ThreadsFlow): Step {
  if (rest.startsWith('/roles')) return rolesStep(id, page, flow)
  if (rest.startsWith('/use_cases/customize/settings')) return settingsStep(id, page, flow)
  if (rest.startsWith('/use_cases/customize')) return permissionStep(id, flow)
  return useCaseStep(id, flow)
}

export const threadsSidePage = (url: URL) =>
  /(^|\.)threads\.(com|net)$/.test(url.hostname)
    ? {
        title: 'Your turn: accept the invitation',
        text: 'Go to Settings → Account → Website permissions → Invites and press "Accept". Then return to the Meta developer tab.'
      }
    : undefined

const PART = { add: 1, keys: 2 }

function resolve(page: PageContext): Step {
  const password = passwordStep(PART.add)
  if (password) return password
  const path = page.url.pathname.replace(/\/+$/, '')
  const [, id = '', rest = ''] = path.match(/^\/apps\/(\d+)(\/.*)?$/) ?? []
  if (!id) {
    const login = button('Login')
    if (login) return click('login', PART.add, 'Your turn: log in', 'Click "Login" and sign in yourself.', login, { kind: 'manual' })
    return {
      id: 'threads-pick-app',
      part: PART.add,
      kind: 'manual',
      title: 'Your turn: open your Facebook app',
      instruction: 'On "My Apps", click the app you used for Facebook.',
      links: [{ label: 'Open My Apps', url: `${ORIGIN}/apps/` }]
    }
  }
  if (rest === '/use_cases' || isThreadsPage(rest, page.url)) return threadsStep(id, rest, page, PART)
  return advance('threads-open', PART.add, 'Add Threads to your app', 'Open "Use cases".', 'Open use cases', threadsStart(id))
}

export const threads: PlatformGuide = {
  id: 'threads',
  name: 'Threads',
  startUrl: `${ORIGIN}/apps/`,
  appPage: ({ appId }) => threadsStart(appId),
  isLoginPage: (url) => url.hostname === 'www.facebook.com' && url.pathname.startsWith('/login'),
  sidePage: threadsSidePage,
  keyLabels: KEY_LABELS,
  parts: ['Add Threads to your app', 'Get your keys'],
  finishedNote: { title: 'Before your first post', text: 'The Threads account you invited must have accepted the invitation. A public profile stays connected longest.' },
  resolve
}
