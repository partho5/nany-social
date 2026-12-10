// X steps: console.x.com, ending with the OAuth 2.0 Client ID and Client Secret.
// Built from the real console; see docs/x-flow.md.
import { callbackUrl, config, homeUrl, suggestedAppName } from '@/lib/config'
import { all, button, enabled, norm, pageHas, unambiguous, visible } from './dom'
import { advance, click, waiting, wizard } from './helpers'
import type { PageContext, PlatformGuide, Step } from './types'

const ORIGIN = 'https://console.x.com'
const CALLBACK_URL = callbackUrl('x')

const ACCOUNT = 1
const APP = 2
const ALLOW = 3
const KEYS = 4

const NAME_LIMIT = 32
const USE_CASE = 'Making a bot'
const DESCRIPTION = `${config.appName} publishes my own posts, with images and video, to my X account at the times I choose.`
/** The Client ID and Client Secret as X writes them. */
const KEY = /^[A-Za-z0-9_\-=]{20,}$/

const appName = () => suggestedAppName(NAME_LIMIT)
const appUrl = (account: string, app: string) => `${ORIGIN}/accounts/${account}/apps/${app}`

// "This app's sign-in settings still need saving" and "they are right", per app, for this tab.
const flag = (name: string, app: string) => `nany:x:${name}:${app}`
const has = (name: string, app: string) => sessionStorage.getItem(flag(name, app)) !== null
const set = (name: string, app: string) => sessionStorage.setItem(flag(name, app), '1')
const unset = (name: string, app: string) => sessionStorage.removeItem(flag(name, app))

const dialog = () => all('[role="dialog"], [role="alertdialog"]').at(-1)

/** Elements that hold text and nothing else, in page order. */
const leaves = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>('*')].filter((el) => !el.children.length && el.textContent?.trim() && visible(el))

const leaf = (root: ParentNode, text: string) => leaves(root).find((el) => norm(el.textContent) === norm(text))

/** The key written right after its name ("Client ID", then the value). */
function valueAfter(root: ParentNode, name: string) {
  const list = leaves(root)
  const at = list.findIndex((el) => norm(el.textContent) === norm(name))
  const value = at < 0 ? '' : (list[at + 1]?.textContent?.trim() ?? '')
  return KEY.test(value) ? value : ''
}

const manual = (id: string, part: number, title: string, instruction: string, more?: Partial<Step>): Step => ({
  id,
  part,
  kind: 'manual',
  title: `Your turn: ${title}`,
  instruction,
  ...more
})

/** The one-time pop-up with the keys, after the first save (or the user's own "Rotate"). */
function secretPopup(pop: HTMLElement): Step {
  // After "Rotate" only the secret is in the pop-up; the ID stays on the page behind it.
  const appId = valueAfter(pop, 'Client ID') || valueAfter(document.querySelector('main') ?? document.body, 'Client ID')
  const secret = valueAfter(pop, 'Client Secret')
  if (appId && secret) {
    return { id: 'done', part: KEYS, kind: 'info', title: 'All done', instruction: 'Saving your keys…', keys: { appId, secret } }
  }
  return manual('paste-secret', KEYS, 'copy your keys', 'Copy the keys from the pop-up, then paste them in the boxes below.', {
    note: 'X shows the Client Secret only now. Do not close the pop-up before you have pasted it.',
    askSecret: { spot: false },
    keys: { appId }
  })
}

function planPopup(pop: HTMLElement): Step {
  const description = pop.querySelector<HTMLInputElement>('input[type="text"], textarea')
  const use = pop.querySelector('select')
  if (!description || !use) return waiting(ACCOUNT)
  if (!description.value.trim()) {
    return {
      id: 'plan-description',
      part: ACCOUNT,
      kind: 'type',
      title: 'Say what you will use X for',
      instruction: 'Write a short sentence in the highlighted box.',
      note: `For example: ${DESCRIPTION}`,
      target: description,
      field: description,
      autoFill: DESCRIPTION
    }
  }
  if (!use.value) {
    return {
      id: 'plan-use',
      part: ACCOUNT,
      kind: 'click',
      title: 'Choose a use case',
      instruction: `Pick "${USE_CASE}" in the highlighted list.`,
      target: use,
      field: use,
      autoFill: USE_CASE
    }
  }
  const start = button('Start plan', pop)
  return click('plan-start', ACCOUNT, 'Start your developer account', 'Click "Start plan".', start, {
    note: 'This costs nothing by itself. X charges later, for each post.',
    autoRule: start && enabled(start) ? { repeatable: true, delay: 5000 } : undefined
  })
}

/** X refuses a name that is taken; offer one with a number, the same for the whole tab. */
function otherName() {
  let number = sessionStorage.getItem('nany:x:number')
  if (!number) sessionStorage.setItem('nany:x:number', (number = String(Math.floor(1000 + Math.random() * 9000))))
  return `${suggestedAppName(NAME_LIMIT - 5)} ${number}`
}

function createPopup(pop: HTMLElement, name: HTMLInputElement, page: PageContext): Step {
  const press = page.pressed('Create')
  const taken = !!press && press.ago > 2000 && /already|taken|in use|unique|exists|not available/i.test(pop.innerText)
  const typed = name.value.trim()
  if (!typed || (taken && typed === appName())) {
    return {
      id: taken ? 'app-name-taken' : 'app-name',
      part: APP,
      kind: 'type',
      title: taken ? 'That name is taken' : 'Name your app',
      instruction: 'Type a name for your app in the highlighted box.',
      note: `For example: ${taken ? otherName() : appName()}`,
      target: name,
      field: name,
      ...(taken ? { fill: { label: 'App name', value: otherName() }, autoRule: wizard() } : { autoFill: appName() })
    }
  }
  const create = button('Create', pop)
  const ours = typed === appName() || typed === otherName()
  // A second id for the numbered name, so it is pressed by itself after the first one was refused.
  return click(typed === appName() ? 'app-create' : 'app-create-numbered', APP, 'Create the app', 'Click "Create".', create, {
    note: 'Leave "Pay Per Use" ticked.',
    autoRule: ours && create && enabled(create) ? { repeatable: true, delay: 3000 } : undefined
  })
}

function popupStep(pop: HTMLElement, page: PageContext): Step {
  const text = norm(pop.innerText)
  if (text.includes('did you save your oauth 2.0 client secret')) return secretPopup(pop)
  if (text.includes('start a plan')) return planPopup(pop)
  if (text.includes('app created successfully')) {
    const close = button('Close', pop)
    return click('created-close', APP, 'Your app is made', 'Click "Close".', close, {
      note: 'The keys in this pop-up are not the ones needed here.',
      autoRule: close ? wizard() : undefined
    })
  }
  const name = pop.querySelector<HTMLInputElement>('#app-name, input[name="app-name"]')
  if (name) return createPopup(pop, name, page)
  return manual('popup', APP, 'finish this pop-up', 'Answer what X asks in the pop-up, or close it.')
}

function listStep(): Step {
  const ours = all('a[href*="/apps/"]').find((el) => norm(el.innerText).startsWith(norm(suggestedAppName(NAME_LIMIT - 5))))
  if (ours) return click('app-open', APP, 'Open your app', `Click "${ours.innerText.split('\n')[0]}".`, ours, { autoRule: {} })
  const create = button('Create app')
  if (!create) return waiting(APP)
  return click('start', APP, 'Create an app', 'Click "Create app".', create, {
    note: 'Already have one you want to use? Click it in the list instead.',
    autoRule: unambiguous('Create app') ? { delay: 3000 } : undefined
  })
}

function appStep(account: string, app: string): Step {
  const main = document.querySelector('main') ?? document.body
  if (!pageHas('Keys & Tokens')) return waiting(ALLOW)
  // Only the app the guide made is changed by itself; someone else's app may be in use elsewhere.
  const ours = pageHas(suggestedAppName(NAME_LIMIT - 5))
  const setUp = button('Set up')
  if (setUp) {
    set('dirty', app)
    return click('auth-setup', ALLOW, 'Allow your app to post', 'Next to "User authentication settings", click "Set up".', setUp, {
      autoRule: ours && unambiguous('Set up') ? wizard() : undefined
    })
  }
  if (!leaf(main, 'Client ID')) return waiting(ALLOW)
  if (!has('ok', app)) {
    const settings = button('Settings')
    return click('auth-check', ALLOW, 'Check the sign-in settings', 'Click "Settings" at the top.', settings, {
      autoRule: ours && unambiguous('Settings') ? wizard() : undefined
    })
  }
  // X shows a secret only once ("Show" reveals just its end), and replacing a live one is the user's business.
  return manual('old-secret', KEYS, 'get the secret', "X shows a secret only once, so this app's secret cannot be copied now.", {
    note: 'Paste it below if you saved it. Otherwise make a new app with "Create app" on the Apps page: its keys are copied for you.',
    askSecret: { spot: false },
    keys: { appId: valueAfter(main, 'Client ID') },
    links: [{ label: 'Open my apps', url: `${ORIGIN}/accounts/${account}/apps` }]
  })
}

const choice = (name: string) => all('button[aria-pressed]').find((el) => norm(el.innerText.split('\n')[0]) === norm(name))

function settingsStep(account: string, app: string, page: PageContext): Step {
  const first = document.getElementById('callback-url-0') as HTMLInputElement | null
  const website = document.getElementById('website-url') as HTMLInputElement | null
  const write = choice('Read and write')
  const web = choice('Web app, automated app or bot')
  if (!first || !website || !write || !web) return waiting(ALLOW)

  for (const [id, option, title] of [
    ['auth-write', write, 'Read and write'],
    ['auth-web', web, 'Web app, automated app or bot']
  ] as const) {
    if (option.getAttribute('aria-pressed') !== 'true') {
      set('dirty', app)
      return click(id, ALLOW, 'Allow your app to post', `Choose "${title}".`, option, { autoRule: wizard() })
    }
  }

  const boxes = [...document.querySelectorAll<HTMLInputElement>('input[id^="callback-url-"]')]
  if (!boxes.some((el) => el.value.trim() === CALLBACK_URL)) {
    set('dirty', app)
    // The same connection under a wrong domain is replaced; anyone else's address is left alone.
    const path = new URL(CALLBACK_URL).pathname
    const free = boxes.find((el) => el.value.trim().endsWith(path)) ?? boxes.find((el) => !el.value.trim())
    if (!free) {
      const add = button('Add another')
      return click('callback-add', ALLOW, `Connect to ${config.appName}`, 'Click "Add another".', add, {
        autoRule: add ? wizard() : undefined
      })
    }
    return {
      id: 'callback',
      part: ALLOW,
      kind: 'type',
      title: `Connect to ${config.appName}`,
      instruction: 'Copy this address and paste it in the highlighted box.',
      note: 'This is the address X sends people back to after they connect.',
      target: free,
      field: free,
      fill: { label: 'Callback URL', value: CALLBACK_URL },
      copyFirst: ['x:callback'],
      autoRule: wizard()
    }
  }
  if (!website.value.trim()) {
    set('dirty', app)
    return {
      id: 'website',
      part: ALLOW,
      kind: 'type',
      title: 'Add your website',
      instruction: 'Copy this link and paste it in the highlighted box.',
      target: website,
      field: website,
      fill: { label: 'Website URL', value: homeUrl() },
      copyFirst: ['x:website'],
      autoRule: wizard()
    }
  }

  const press = page.pressed('Save changes')
  if (has('dirty', app) && !(press && press.ago > 4000)) {
    const save = button('Save changes')
    if (press) return waiting(ALLOW)
    return click('auth-save', ALLOW, 'Save it', 'Click "Save changes".', save, {
      autoRule: save && unambiguous('Save changes') ? wizard() : undefined
    })
  }
  unset('dirty', app)
  set('ok', app)
  return advance('auth-done', ALLOW, 'Sign-in settings are saved', 'Next: your keys.', 'Next: get your keys', appUrl(account, app))
}

function resolve(page: PageContext): Step {
  const pop = dialog()
  if (pop) return popupStep(pop, page)

  // Not seen on the real console, but an agreement is always the user's own to accept.
  if (pageHas('Developer Agreement') && document.querySelector('input[type="checkbox"], [role="checkbox"]')) {
    return manual('agreement', ACCOUNT, "accept X's agreement", 'Read it, tick the box and continue.')
  }
  const begin = button('Start Building')
  if (begin) {
    return click('begin', ACCOUNT, 'Open a developer account', 'Click "Start Building".', begin, { autoRule: wizard() })
  }

  const path = page.url.pathname.replace(/\/+$/, '')
  const [, account = '', rest = ''] = path.match(/^\/accounts\/(\d+)(\/.*)?$/) ?? []
  if (!account) {
    const login = button('Sign in') ?? button('Log in')
    if (login) return click('login', ACCOUNT, 'Your turn: log in', `Click "${login.innerText.trim()}" and sign in yourself.`, login, { kind: 'manual' })
    return waiting(ACCOUNT)
  }
  if (rest === '/apps/settings') return settingsStep(account, page.url.searchParams.get('appId') ?? '', page)
  const [, app] = rest.match(/^\/apps\/(\d+)$/) ?? []
  if (app) return appStep(account, app)
  if (rest === '/apps') return listStep()

  const apps = `${ORIGIN}/accounts/${account}/apps`
  const link = all('a[href$="/apps"]')[0]
  if (!link) return waiting(ACCOUNT)
  // Only the dashboard is left by itself.
  if (!rest) return advance('elsewhere', APP, 'Go to your apps', 'Open "Apps" to continue.', 'Open my apps', apps)
  return { id: 'elsewhere', part: APP, kind: 'info', title: 'Go to your apps', instruction: 'Open "Apps" to continue.', links: [{ label: 'Open my apps', url: apps }] }
}

const COST = 'X charges for every post: about $0.015, or $0.20 if the post has a link.'

export const x: PlatformGuide = {
  id: 'x',
  name: 'X',
  startUrl: `${ORIGIN}/`,
  isLoginPage: (url) => url.hostname === 'x.com' || url.hostname === 'twitter.com',
  keyLabels: { id: 'Client ID', secret: 'Client Secret' },
  parts: ['Developer account', 'Create the app', 'Allow posting', 'Get your keys'],
  startNote: `${COST} There is no free plan.`,
  finishedNote: { title: 'Before your first post', text: `${COST} Add credits under "Credits" in the X console first.` },
  resolve
}
